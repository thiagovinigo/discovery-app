import React from 'react';
import {
  Plus,
} from 'lucide-react';
import {
  addProcessSheet,
  computeProcessInventoryRow,
} from '../../services/automationDiscoveryService';
import { ProcessoForm } from './ProcessoForm';
import type {
  AutomationDiscoveryData,
  ProcessSheet,
} from '../../types/discovery';
interface ProcessosTabProps {
  data: AutomationDiscoveryData;
  effectiveSelectedProcess: ProcessSheet | null;
  setSelectedProcessId: React.Dispatch<React.SetStateAction<string>>;
  onNotify?: (type: 'error' | 'info' | 'success', text: string) => void;
  commit: (next: AutomationDiscoveryData) => void;
}

export const ProcessosTab: React.FC<ProcessosTabProps> = ({ data, effectiveSelectedProcess, setSelectedProcessId, onNotify, commit }) => {
  return (
    <div className="space-y-6">
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {data.processes.map(proc => {
            const row = computeProcessInventoryRow(proc, data.premises);
            return (
              <button
                key={proc.id}
                type="button"
                onClick={() => setSelectedProcessId(proc.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                  effectiveSelectedProcess?.id === proc.id
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {proc.id}: {proc.name || '(Sem nome)'}{' '}
                <span className="ml-1 text-[10px] opacity-80">
                  ({row.hasFourGoldenNumbers ? '4 números ok' : 'faltam números'})
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            const next = addProcessSheet(data, {
              area: data.areas[0]?.name ?? ''
            });
            commit(next);
            setSelectedProcessId(next.processes[next.processes.length - 1].id);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
        >
          <Plus size={15} />
          Nova Ficha de Processo ({`P-${String(data.processes.length + 1).padStart(2, '0')}`})
        </button>
      </div>

      {!effectiveSelectedProcess ? (
        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
          Nenhuma ficha de processo aberta. Clique em "Nova Ficha de Processo" acima ou extraia direto da transcrição da Sala ao Vivo.
        </div>
      ) : (
        <ProcessoForm data={data} proc={effectiveSelectedProcess} onNotify={onNotify} commit={commit} />
      )}
    </div>
  );
};

