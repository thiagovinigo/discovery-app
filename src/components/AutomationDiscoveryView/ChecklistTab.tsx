import React from 'react';
import {
  DEFAULT_INTERVIEW_CHECKLIST,
  updateChecklistItem,
} from '../../services/automationDiscoveryService';
import type {
  AutomationDiscoveryData,
  ChecklistItemStatus,
  ChecklistPhase,
} from '../../types/discovery';
interface ChecklistTabProps {
  data: AutomationDiscoveryData;
  checklistPhaseFilter: 'Todas' | ChecklistPhase;
  setChecklistPhaseFilter: React.Dispatch<React.SetStateAction<'Todas' | ChecklistPhase>>;
  commit: (next: AutomationDiscoveryData) => void;
}

export const ChecklistTab: React.FC<ChecklistTabProps> = ({ data, checklistPhaseFilter, setChecklistPhaseFilter, commit }) => {
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Checklist da Entrevista — Antes (1–7), Durante (8–12) e Depois (13–17)
          </h2>
          <p className="text-xs text-slate-400">
            Concluídos: {data.checklist.filter(i => i.status === 'Feito').length} de {DEFAULT_INTERVIEW_CHECKLIST.length} itens
          </p>
        </div>
        <div className="flex gap-1.5">
          {(['Todas', 'Antes', 'Durante', 'Depois'] as const).map(phase => (
            <button
              key={phase}
              type="button"
              onClick={() => setChecklistPhaseFilter(phase)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                checklistPhaseFilter === phase
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {phase}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {data.checklist
          .filter(item => checklistPhaseFilter === 'Todas' || item.phase === checklistPhaseFilter)
          .map(item => (
            <div
              key={item.number}
              className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-indigo-300">
                    #{item.number} · {item.phase}
                  </span>
                  <span className="text-sm font-semibold text-white">{item.item}</span>
                </div>
                <p className="text-xs text-slate-400">{item.why}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Responsável"
                  value={item.owner}
                  onChange={e =>
                    commit(updateChecklistItem(data, item.number, { owner: e.target.value }))
                  }
                  className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white w-32"
                />
                <select
                  aria-label={`Status do item ${item.number}`}
                  value={item.status}
                  onChange={e =>
                    commit(
                      updateChecklistItem(data, item.number, {
                        status: e.target.value as ChecklistItemStatus
                      })
                    )
                  }
                  className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="Pendente">Pendente</option>
                  <option value="Em andamento">Em andamento</option>
                  <option value="Feito">Feito</option>
                  <option value="N/A">N/A</option>
                </select>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
};

