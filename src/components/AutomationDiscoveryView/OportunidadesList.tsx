import React from 'react';
import {
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  removeAutomationOpportunity,
  updateAutomationOpportunity,
  type ComputedOpportunityRow,
} from '../../services/automationDiscoveryService';
import { brl } from './shared';
import type { JevOpportunityVerdict } from '../../services/jevDecisionService';
import type {
  AutomationDiscoveryData,
  OpportunityStatus,
  RoadmapWave,
} from '../../types/discovery';
interface OportunidadesListProps {
  data: AutomationDiscoveryData;
  opportunityRows: ComputedOpportunityRow[];
  jevBusyId: string | null;
  jevVerdicts: Record<string, JevOpportunityVerdict>;
  handleRunJevOnOpportunity: (oppId: string) => Promise<void>;
  commit: (next: AutomationDiscoveryData) => void;
}

export const OportunidadesList: React.FC<OportunidadesListProps> = ({ data, opportunityRows, jevBusyId, jevVerdicts, handleRunJevOnOpportunity, commit }) => {
  return (
    <div className="space-y-4">
      {opportunityRows.map(row => {
        const opp = row.opportunity;
        return (
          <div
            key={opp.id}
            className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-xs font-bold">
                  {opp.id}
                </span>
                {row.ranking !== null && (
                  <span className="px-2.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-xs font-bold">
                    Ranking #{row.ranking} · Score {row.score?.toFixed(2)}
                  </span>
                )}
                {row.quadrant && (
                  <span className="px-2.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-xs font-semibold">
                    {row.quadrant}
                  </span>
                )}
                <span className="text-xs text-slate-400">
                  Processo: <strong>{opp.processId}</strong> ({row.processName || 'Sem vínculo'})
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-emerald-400">
                  Libera {row.releasedHoursPerMonth.toFixed(1)} h/mês ·{' '}
                  {brl(row.estimatedAnnualGain)}/ano
                </span>
                <button
                  type="button"
                  disabled={jevBusyId === opp.id}
                  onClick={() => handleRunJevOnOpportunity(opp.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-200 text-[11px] font-semibold transition"
                  title="Jev (System One): decide tipo de solução (Choice), 4 notas de 1 a 5 (Score), Onda e Veredito GO/NO-GO (Noul) com grau de confiança"
                >
                  <Sparkles size={12} />
                  {jevBusyId === opp.id ? 'Jev decidindo...' : 'Jev: Decidir Notas & Onda'}
                </button>
                <button
                  type="button"
                  onClick={() => commit(removeAutomationOpportunity(data, opp.id))}
                  className="text-slate-400 hover:text-rose-400 p-1"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>

            {jevVerdicts[opp.id] && (
              <div className="p-3 rounded-xl bg-indigo-950/40 border border-indigo-500/30 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-indigo-500/30 text-indigo-200 font-bold text-[10px]">
                    JEV SYSTEM-ONE ({jevVerdicts[opp.id].source === 'ai' ? 'IA' : 'LOCAL'})
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      jevVerdicts[opp.id].goVerdict.answer === 'yes'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : jevVerdicts[opp.id].goVerdict.answer === 'null'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    NOUL: {jevVerdicts[opp.id].goVerdict.answer.toUpperCase()} (
                    {Math.round(jevVerdicts[opp.id].overallConfidence * 100)}% conf.)
                  </span>
                  <span className="text-slate-300">
                    {jevVerdicts[opp.id].goVerdict.rationale}
                  </span>
                </div>
                <span className="text-[11px] text-indigo-300">
                  Choice: <strong>{jevVerdicts[opp.id].solutionChoice.choice}</strong> →{' '}
                  <strong>{jevVerdicts[opp.id].waveChoice.choice}</strong>
                </span>
              </div>
            )}

            {row.exceeds80PercentWarning && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                Atenção: % automatizável acima de 80% ({Math.round(opp.automatizableFraction * 100)}%). O Guia do Consultor recomenda usar no máximo 80% para manter números defensáveis perante a diretoria.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Oportunidade (o que faz + processo + controle humano)
                </label>
                <input
                  type="text"
                  value={opp.title}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, { title: e.target.value })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  % Automatizável (0 a 1, ex.: 0.70 = 70%)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={1}
                  value={opp.automatizableFraction}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        automatizableFraction: Number(e.target.value) || 0
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            {/* As 4 notas de 1 a 5 + Onda + Status */}
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Impacto (1–5)</label>
                <select
                  aria-label={`Impacto ${opp.id}`}
                  value={opp.impact ?? ''}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        impact:
                          e.target.value === ''
                            ? undefined
                            : (Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map(n => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Esforço (1–5)</label>
                <select
                  aria-label={`Esforço ${opp.id}`}
                  value={opp.effort ?? ''}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        effort:
                          e.target.value === ''
                            ? undefined
                            : (Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map(n => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Risco (1–5)</label>
                <select
                  aria-label={`Risco ${opp.id}`}
                  value={opp.risk ?? ''}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        risk:
                          e.target.value === ''
                            ? undefined
                            : (Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map(n => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Dados prontos (1–5)
                </label>
                <select
                  aria-label={`Dados prontos ${opp.id}`}
                  value={opp.dataReadiness ?? ''}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        dataReadiness:
                          e.target.value === ''
                            ? undefined
                            : (Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map(n => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Onda Roadmap</label>
                <select
                  value={opp.roadmapWave}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        roadmapWave: e.target.value as RoadmapWave
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="0–30 dias">0–30 dias</option>
                  <option value="31–60 dias">31–60 dias</option>
                  <option value="61–90 dias">61–90 dias</option>
                  <option value="Backlog">Backlog</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Status</label>
                <select
                  value={opp.status}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        status: e.target.value as OpportunityStatus
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="Mapeada">Mapeada</option>
                  <option value="Validada com a área">Validada com a área</option>
                  <option value="Aprovada">Aprovada</option>
                  <option value="Descartada">Descartada</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Dono / Sponsor</label>
                <input
                  type="text"
                  value={opp.ownerSponsor}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, {
                        ownerSponsor: e.target.value
                      })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Próximo passo</label>
                <input
                  type="text"
                  value={opp.nextStep}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, { nextStep: e.target.value })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Outros ganhos</label>
                <input
                  type="text"
                  value={opp.otherGains}
                  onChange={e =>
                    commit(
                      updateAutomationOpportunity(data, opp.id, { otherGains: e.target.value })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

