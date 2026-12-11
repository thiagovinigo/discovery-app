import React from 'react';
import {
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  addAutomationOpportunity,
  type ComputedOpportunityRow,
} from '../../services/automationDiscoveryService';
import { SCORE_SCALES_GUIDE } from './shared';
import { OportunidadesList } from './OportunidadesList';
import type { JevOpportunityVerdict } from '../../services/jevDecisionService';
import type {
  AutomationDiscoveryData,
} from '../../types/discovery';
interface OportunidadesTabProps {
  data: AutomationDiscoveryData;
  opportunityRows: ComputedOpportunityRow[];
  jevBusyId: string | null;
  jevVerdicts: Record<string, JevOpportunityVerdict>;
  newOppTitle: string;
  setNewOppTitle: React.Dispatch<React.SetStateAction<string>>;
  newOppProcessId: string;
  setNewOppProcessId: React.Dispatch<React.SetStateAction<string>>;
  onNotify?: (type: 'error' | 'info' | 'success', text: string) => void;
  handleRunJevOnOpportunity: (oppId: string) => Promise<void>;
  handleRunJevBatch: () => Promise<void>;
  commit: (next: AutomationDiscoveryData) => void;
}

export const OportunidadesTab: React.FC<OportunidadesTabProps> = ({ data, opportunityRows, jevBusyId, jevVerdicts, newOppTitle, setNewOppTitle, newOppProcessId, setNewOppProcessId, onNotify, handleRunJevOnOpportunity, handleRunJevBatch, commit }) => {
  return (
    <div className="space-y-6">
      {/* Régua de Calibração de Notas 1 a 5 do Guia do Consultor */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {SCORE_SCALES_GUIDE.map(scale => (
          <div
            key={scale.title}
            className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-1.5"
          >
            <div className="text-xs font-bold text-indigo-300">{scale.title}</div>
            <ul className="text-[11px] text-slate-400 space-y-0.5">
              {scale.items.map(line => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="Descreva a oportunidade: o que faz, sobre qual processo e onde fica o controle humano"
          value={newOppTitle}
          onChange={e => setNewOppTitle(e.target.value)}
          className="flex-1 min-w-[260px] bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
        <select
          aria-label="Vincular processo à oportunidade"
          value={newOppProcessId || data.processes[0]?.id || ''}
          onChange={e => setNewOppProcessId(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        >
          <option value="">Selecione o Processo (P-XX)</option>
          {data.processes.map(p => (
            <option key={p.id} value={p.id}>
              {p.id} — {p.name || '(Sem nome)'}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            const pid = newOppProcessId || data.processes[0]?.id;
            if (!newOppTitle.trim() || !pid) {
              onNotify?.('info', 'Informe o título da oportunidade e selecione um processo P-XX.');
              return;
            }
            commit(addAutomationOpportunity(data, { title: newOppTitle, processId: pid }));
            setNewOppTitle('');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
        >
          <Plus size={15} />
          Adicionar Oportunidade
        </button>
        {data.opportunities.length > 0 && (
          <button
            type="button"
            disabled={jevBusyId !== null}
            onClick={handleRunJevBatch}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/40 text-violet-200 text-xs font-semibold disabled:opacity-50"
          >
            <Sparkles size={14} />
            {jevBusyId === 'batch'
              ? 'Jev decidindo lote...'
              : 'Jev em Lote: Decidir Todas as Oportunidades'}
          </button>
        )}
      </div>

      <OportunidadesList data={data} opportunityRows={opportunityRows} jevBusyId={jevBusyId} jevVerdicts={jevVerdicts} handleRunJevOnOpportunity={handleRunJevOnOpportunity} commit={commit} />
    </div>
  );
};

