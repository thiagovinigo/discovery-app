import React from 'react';
import {
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import {
  addAutomationOpportunity,
  computeProcessInventoryRow,
  removeProcessSheet,
  suggestSolutionTypeForProcess,
} from '../../services/automationDiscoveryService';
import { brl } from './shared';
import { ProcessoQuestionsGrid } from './ProcessoQuestionsGrid';
import type {
  AutomationDiscoveryData,
  ProcessSheet,
} from '../../types/discovery';
interface ProcessoFormProps {
  data: AutomationDiscoveryData;
  proc: ProcessSheet;
  onNotify?: (type: 'error' | 'info' | 'success', text: string) => void;
  commit: (next: AutomationDiscoveryData) => void;
}

export const ProcessoForm: React.FC<ProcessoFormProps> = ({ data, proc, onNotify, commit }) => {
  const row = computeProcessInventoryRow(proc, data.premises);
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-xs font-bold">
              PROCESSO {proc.id}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                row.hasFourGoldenNumbers
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}
            >
              {row.headerBadge}
            </span>
          </div>
          <h3 className="text-lg font-bold text-white mt-1">
            {proc.name || 'Preencha o nome do processo (verbo + objeto)'}
          </h3>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-slate-400">Horas/mês · Custo mensal</div>
            <div className="text-sm font-bold text-emerald-400">
              {row.hoursPerMonth.toFixed(1)} h/mês · {brl(row.monthlyCost)}/mês
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const suggested = suggestSolutionTypeForProcess(proc);
              const next = addAutomationOpportunity(data, {
                title: `${suggested} para ${proc.name || proc.id} (com revisão humana nas exceções)`,
                processId: proc.id,
                solutionType: suggested,
                automatizableFraction: 0.65
              });
              commit(next);
              onNotify?.('success', `Oportunidade criada para o processo ${proc.id}.`);
            }}
            className="px-3 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
          >
            + Criar Oportunidade deste Processo
          </button>
          <button
            type="button"
            onClick={() => commit(removeProcessSheet(data, proc.id))}
            className="text-slate-400 hover:text-rose-400 p-2"
            title="Remover processo"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {row.exceedsMonthlyWorkdayLimit && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
          <AlertTriangle size={15} />
          <span>
            Alerta de sanidade de jornada: este processo consome{' '}
            <strong>{Math.round(row.hoursPerPersonPerMonth)} h/mês por pessoa</strong>{' '}
            (acima de 176h mensais). Confira o volume mensal (Q8), os minutos no caso padrão (Q9) ou a quantidade de pessoas (Q10).
          </span>
        </div>
      )}

      <ProcessoQuestionsGrid data={data} proc={proc} commit={commit} />
    </div>
  );
};

