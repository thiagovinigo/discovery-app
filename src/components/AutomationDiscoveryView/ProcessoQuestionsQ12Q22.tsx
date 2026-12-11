import React from 'react';
import {
  suggestSolutionTypeForProcess,
  updateProcessSheet,
} from '../../services/automationDiscoveryService';
import type {
  AutomationDiscoveryData,
  ProcessSheet,
  CandidateSolutionType,
  YesPartialNo,
} from '../../types/discovery';
interface ProcessoQuestionsQ12Q22Props {
  data: AutomationDiscoveryData;
  proc: ProcessSheet;
  commit: (next: AutomationDiscoveryData) => void;
}

export const ProcessoQuestionsQ12Q22: React.FC<ProcessoQuestionsQ12Q22Props> = ({ data, proc, commit }) => {
  return (
    <>

      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          12. Quantos minutos leva um caso com exceção?
        </label>
        <input
          type="number"
          min={0}
          value={proc.exceptionMinutes ?? ''}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                exceptionMinutes:
                  e.target.value === '' ? undefined : Number(e.target.value)
              })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          13. Quais sistemas o processo usa?
        </label>
        <input
          type="text"
          value={proc.systemsUsed}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { systemsUsed: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          14. De onde vêm os dados e em que formato?
        </label>
        <input
          type="text"
          value={proc.dataInputFormat}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, { dataInputFormat: e.target.value })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          15. Os dados já estão estruturados (campos fixos)?
        </label>
        <select
          value={proc.structuredData}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                structuredData: e.target.value as YesPartialNo
              })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        >
          <option value="Sim">Sim</option>
          <option value="Parcial">Parcial</option>
          <option value="Não">Não</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          16. As regras de decisão são claras e documentadas?
        </label>
        <select
          value={proc.documentedRules}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                documentedRules: e.target.value as YesPartialNo
              })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        >
          <option value="Sim">Sim</option>
          <option value="Parcial">Parcial</option>
          <option value="Não">Não</option>
        </select>
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          17. Onde o processo trava ou espera alguém? (gargalos)
        </label>
        <input
          type="text"
          value={proc.bottlenecks}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { bottlenecks: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          18. O que acontece quando dá erro? Qual é o impacto?
        </label>
        <input
          type="text"
          value={proc.errorImpact}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { errorImpact: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          19. Qual é a dor, nas palavras do time? (frase literal)
        </label>
        <input
          type="text"
          value={proc.literalPainQuote}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, { literalPainQuote: e.target.value })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          20. Tem pico ou sazonalidade?
        </label>
        <input
          type="text"
          value={proc.seasonality}
          onChange={e =>
            commit(updateProcessSheet(data, proc.id, { seasonality: e.target.value }))
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          21. Custo-hora diferente da Capa (R$)? (opcional)
        </label>
        <input
          type="number"
          min={0}
          placeholder={`Padrão da Capa: R$ ${data.premises.loadedHourlyCost}/h`}
          value={proc.customHourlyCost ?? ''}
          onChange={e =>
            commit(
              updateProcessSheet(data, proc.id, {
                customHourlyCost:
                  e.target.value === '' ? undefined : Number(e.target.value)
              })
            )
          }
          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-300 font-semibold mb-1">
          22. Qual tipo de solução parece mais adequado?
        </label>
        <div className="flex gap-2">
          <select
            value={proc.candidateSolution}
            onChange={e =>
              commit(
                updateProcessSheet(data, proc.id, {
                  candidateSolution: e.target.value as CandidateSolutionType
                })
              )
            }
            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
          >
            <option value="Automação n8n">Automação n8n</option>
            <option value="Agente de IA">Agente de IA</option>
            <option value="Assistente Claude">Assistente Claude</option>
            <option value="Analytics / BI">Analytics / BI</option>
            <option value="Redesenho de processo">Redesenho de processo</option>
            <option value="Não se aplica">Não se aplica</option>
          </select>
          <button
            type="button"
            onClick={() =>
              commit(
                updateProcessSheet(data, proc.id, {
                  candidateSolution: suggestSolutionTypeForProcess(proc)
                })
              )
            }
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-indigo-300"
          >
            Sugerir
          </button>
        </div>
      </div>
    </>
  );
};

