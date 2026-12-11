import React from 'react';
import {
  updateDiscoveryPremises,
} from '../../services/automationDiscoveryService';
import type {
  AutomationDiscoveryData,
} from '../../types/discovery';
interface CapaTabProps {
  data: AutomationDiscoveryData;
  weightsValidation: { sum: number; isValid: boolean; message: string };
  commit: (next: AutomationDiscoveryData) => void;
}

export const CapaTab: React.FC<CapaTabProps> = ({ data, weightsValidation, commit }) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Dados e Premissas do Discovery</h2>
        <p className="text-xs text-slate-400">
          Estes parâmetros alimentam todas as fórmulas de custo mensal, ganho anual, score ponderado e quadrantes da matriz.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Empresa / Cliente</label>
            <input
              type="text"
              aria-label="Empresa / Cliente"
              value={data.premises.clientName}
              onChange={e => commit(updateDiscoveryPremises(data, { clientName: e.target.value }))}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
              placeholder="Ex.: Grupo Varejo S.A."
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Período do Discovery</label>
            <input
              type="text"
              aria-label="Período do Discovery"
              value={data.premises.discoveryPeriod}
              onChange={e => commit(updateDiscoveryPremises(data, { discoveryPeriod: e.target.value }))}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
              placeholder="Ex.: Nov/2026 (3 semanas)"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Consultor(es) Responsável(is)</label>
            <input
              type="text"
              aria-label="Consultor Responsável"
              value={data.premises.consultant}
              onChange={e => commit(updateDiscoveryPremises(data, { consultant: e.target.value }))}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
              placeholder="Nome do consultor ou equipe"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Custo-hora médio carregado (R$)
            </label>
            <input
              type="number"
              min={1}
              aria-label="Custo-hora médio carregado"
              value={data.premises.loadedHourlyCost}
              onChange={e =>
                commit(
                  updateDiscoveryPremises(data, {
                    loadedHourlyCost: Math.max(1, Number(e.target.value) || 0)
                  })
                )
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Fonte / observação do custo-hora (obrigatório antes do Readout)
          </label>
          <input
            type="text"
            aria-label="Fonte do custo-hora"
            value={data.premises.hourlyCostSource}
            onChange={e => commit(updateDiscoveryPremises(data, { hourlyCostSource: e.target.value }))}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            placeholder="Ex.: Informado pelo RH (salário médio + encargos ÷ 176h)"
          />
        </div>
      </div>

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">Pesos do Score e Cortes da Matriz</h2>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
              weightsValidation.isValid
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
            }`}
          >
            {weightsValidation.message}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Peso — Impacto no negócio (padrão 0.40)
            </label>
            <input
              type="number"
              step="0.05"
              min={0}
              max={1}
              value={data.premises.weightImpact}
              onChange={e =>
                commit(updateDiscoveryPremises(data, { weightImpact: Number(e.target.value) || 0 }))
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Peso — Dados prontos (padrão 0.20)
            </label>
            <input
              type="number"
              step="0.05"
              min={0}
              max={1}
              value={data.premises.weightDataReadiness}
              onChange={e =>
                commit(
                  updateDiscoveryPremises(data, { weightDataReadiness: Number(e.target.value) || 0 })
                )
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Peso — Facilidade / 6 - Esforço (padrão 0.25)
            </label>
            <input
              type="number"
              step="0.05"
              min={0}
              max={1}
              value={data.premises.weightEffort}
              onChange={e =>
                commit(updateDiscoveryPremises(data, { weightEffort: Number(e.target.value) || 0 }))
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Peso — Segurança / 6 - Risco (padrão 0.15)
            </label>
            <input
              type="number"
              step="0.05"
              min={0}
              max={1}
              value={data.premises.weightRisk}
              onChange={e =>
                commit(updateDiscoveryPremises(data, { weightRisk: Number(e.target.value) || 0 }))
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Corte de Alto Impacto (nota &gt;= X, padrão 4)
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={data.premises.highImpactCutoff}
              onChange={e =>
                commit(
                  updateDiscoveryPremises(data, {
                    highImpactCutoff: Math.min(5, Math.max(1, Number(e.target.value) || 4))
                  })
                )
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Corte de Baixo Esforço (nota &lt;= X, padrão 2)
            </label>
            <input
              type="number"
              min={1}
              max={5}
              value={data.premises.lowEffortCutoff}
              onChange={e =>
                commit(
                  updateDiscoveryPremises(data, {
                    lowEffortCutoff: Math.min(5, Math.max(1, Number(e.target.value) || 2))
                  })
                )
              }
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

