import React from 'react';
import {
  PROCESS_SHEET_22_QUESTIONS,
  updateProcessSheet,
} from '../../services/automationDiscoveryService';
import type {
  AutomationDiscoveryData,
  ProcessSheet,
  ProcessFrequency,
} from '../../types/discovery';
interface ProcessoQuestionsQ1Q11Props {
  data: AutomationDiscoveryData;
  proc: ProcessSheet;
  commit: (next: AutomationDiscoveryData) => void;
}

export const ProcessoQuestionsQ1Q11: React.FC<ProcessoQuestionsQ1Q11Props> = ({ data, proc, commit }) => {
  return (
    <>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          1. Área ({PROCESS_SHEET_22_QUESTIONS[0].tip})
        </label>
        <input
          type="text"
          value={proc.area}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { area: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          2. Nome do processo (verbo + objeto)
        </label>
        <input
          type="text"
          placeholder="Ex.: Conciliar notas fiscais de mercadoria"
          value={proc.name}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { name: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          3. O que dispara o processo? (gatilho)
        </label>
        <input
          type="text"
          value={proc.trigger}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { trigger: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          4. Quais são as etapas principais? (3 a 6 passos)
        </label>
        <input
          type="text"
          value={proc.mainSteps}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { mainSteps: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          5. Qual é a entrega final?
        </label>
        <input
          type="text"
          value={proc.finalDeliverable}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, { finalDeliverable: e.target.value })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          6. Quem é o dono do processo? (cargo, não nome)
        </label>
        <input
          type="text"
          value={proc.ownerRole}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { ownerRole: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          7. Qual é a frequência?
        </label>
        <select
          value={proc.frequency}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                frequency: e.target.value as ProcessFrequency
              })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        >
          <option value="Diária">Diária</option>
          <option value="Semanal">Semanal</option>
          <option value="Quinzenal">Quinzenal</option>
          <option value="Mensal">Mensal</option>
          <option value="Por evento">Por evento</option>
        </select>
      </div>

      {/* OS 4 NÚMEROS OBRIGATÓRIOS (Q8, Q9, Q10, Q11) */}
      <div>
        <label className="block text-xs text-amber-300 font-bold mb-1">
          8. [NÚMERO 1/4] Quantas vezes roda por mês? (volume mensal)
        </label>
        <input
          type="number"
          min={0}
          aria-label="Volume mensal"
          value={proc.monthlyVolume ?? ''}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                monthlyVolume:
                  e.target.value === '' ? undefined : Number(e.target.value)
              })
            )
          }
          className="w-full bg-slate-950 border border-amber-500/40 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-amber-300 font-bold mb-1">
          9. [NÚMERO 2/4] Quantos minutos leva uma execução no caso padrão?
        </label>
        <input
          type="number"
          min={0}
          aria-label="Minutos no caso padrão"
          value={proc.standardMinutes ?? ''}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                standardMinutes:
                  e.target.value === '' ? undefined : Number(e.target.value)
              })
            )
          }
          className="w-full bg-slate-950 border border-amber-500/40 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-amber-300 font-bold mb-1">
          10. [NÚMERO 3/4] Quantas pessoas executam esse processo?
        </label>
        <input
          type="number"
          min={0}
          aria-label="Pessoas envolvidas"
          value={proc.peopleInvolved ?? ''}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                peopleInvolved:
                  e.target.value === '' ? undefined : Number(e.target.value)
              })
            )
          }
          className="w-full bg-slate-950 border border-amber-500/40 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-amber-300 font-bold mb-1">
          11. [NÚMERO 4/4] Que % dos casos vira exceção? (fração 0 a 1, ex.: 0.2 = 20%)
        </label>
        <input
          type="number"
          step="0.05"
          min={0}
          max={1}
          aria-label="Taxa de exceção"
          value={proc.exceptionRate ?? ''}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                exceptionRate:
                  e.target.value === '' ? undefined : Number(e.target.value)
              })
            )
          }
          className="w-full bg-slate-950 border border-amber-500/40 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
    </>
  );
};

