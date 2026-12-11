import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ListChecks,
  Target,
} from 'lucide-react';
import {
  DiscoverySummaryReport,
  ReadoutQualityCheckItem,
} from '../../services/automationDiscoveryService';
import { brl } from './shared';
interface ReadoutTabProps {
  summary: DiscoverySummaryReport;
  qualityChecklist: ReadoutQualityCheckItem[];
  handleSendOpportunitiesToBacklog: () => void;
}

export const ReadoutTab: React.FC<ReadoutTabProps> = ({ summary, qualityChecklist, handleSendOpportunitiesToBacklog }) => {
  return (
    <div className="space-y-6">
      {/* Matriz Impacto × Esforço (4 Quadrantes) */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              Matriz Impacto × Esforço e Roadmap de 90 Dias
            </h2>
            <p className="text-xs text-slate-400">
              Oportunidades marcadas como "Descartada" são excluídas automaticamente dos cálculos.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSendOpportunitiesToBacklog}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <Target size={15} />
            Enviar Roadmap para Revisão no Backlog
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {summary.quadrants.map(q => (
            <div
              key={q.quadrant}
              className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-1"
            >
              <div className="text-xs font-bold text-indigo-300">{q.quadrant}</div>
              <div className="text-xl font-bold text-white">
                {q.count} op. · <span className="text-emerald-400">{brl(q.annualGain)}</span>
              </div>
              <p className="text-[11px] text-slate-400">{q.meaning}</p>
            </div>
          ))}
        </div>

        {/* Resumo por Onda e por Tipo de Solução */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
            <h3 className="text-xs font-bold text-slate-300 uppercase mb-2">
              Roadmap de 90 Dias (Por Onda)
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-1.5 text-left">Onda</th>
                  <th className="py-1.5 text-right">Oportunidades</th>
                  <th className="py-1.5 text-right">Horas liberáveis/mês</th>
                  <th className="py-1.5 text-right">Ganho anual</th>
                </tr>
              </thead>
              <tbody>
                {summary.byWave.map(w => (
                  <tr key={w.wave} className="border-b border-slate-800/40">
                    <td className="py-1.5 font-semibold text-white">{w.wave}</td>
                    <td className="py-1.5 text-right">{w.opportunitiesCount}</td>
                    <td className="py-1.5 text-right text-emerald-400">
                      {Math.round(w.releasedHoursPerMonth)} h
                    </td>
                    <td className="py-1.5 text-right text-amber-300">
                      {brl(w.estimatedAnnualGain)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
            <h3 className="text-xs font-bold text-slate-300 uppercase mb-2">
              Por Tipo de Solução
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="py-1.5 text-left">Solução</th>
                  <th className="py-1.5 text-right">Oportunidades</th>
                  <th className="py-1.5 text-right">Horas liberáveis/mês</th>
                  <th className="py-1.5 text-right">Ganho anual</th>
                </tr>
              </thead>
              <tbody>
                {summary.bySolutionType.map(s => (
                  <tr key={s.solutionType} className="border-b border-slate-800/40">
                    <td className="py-1.5 font-semibold text-white">{s.solutionType}</td>
                    <td className="py-1.5 text-right">{s.opportunitiesCount}</td>
                    <td className="py-1.5 text-right text-emerald-400">
                      {Math.round(s.releasedHoursPerMonth)} h
                    </td>
                    <td className="py-1.5 text-right text-amber-300">
                      {brl(s.estimatedAnnualGain)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Checklist de Qualidade Pré-Readout (12 itens do Guia do Consultor) */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ListChecks size={18} className="text-indigo-400" />
              Checklist de Qualidade Antes do Readout Executivo (12 Verificações)
            </h2>
            <p className="text-xs text-slate-400">
              Garante que nenhum número possa ser desmontado na apresentação para a diretoria.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-slate-800 text-xs font-bold text-white">
            {qualityChecklist.filter(c => c.passed).length} / 12 aprovados
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {qualityChecklist.map(check => (
            <div
              key={check.number}
              className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                check.passed
                  ? 'bg-emerald-500/5 border-emerald-500/25 text-slate-200'
                  : 'bg-amber-500/5 border-amber-500/25 text-slate-200'
              }`}
            >
              {check.passed ? (
                <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold">
                  {check.number}. {check.label}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{check.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

