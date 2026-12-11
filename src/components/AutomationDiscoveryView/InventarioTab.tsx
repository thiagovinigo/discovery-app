import React from 'react';
import {
  ComputedProcessInventoryRow,
} from '../../services/automationDiscoveryService';
import { brl } from './shared';
import type {
  AutomationDiscoveryData,
} from '../../types/discovery';
interface InventarioTabProps {
  data: AutomationDiscoveryData;
  inventoryRows: ComputedProcessInventoryRow[];
  inventoryAreaFilter: string;
  setInventoryAreaFilter: React.Dispatch<React.SetStateAction<string>>;
  inventorySolutionFilter: string;
  setInventorySolutionFilter: React.Dispatch<React.SetStateAction<string>>;
}

export const InventarioTab: React.FC<InventarioTabProps> = ({ data, inventoryRows, inventoryAreaFilter, setInventoryAreaFilter, inventorySolutionFilter, setInventorySolutionFilter }) => {
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Inventário Consolidado de Processos (Calculado Automaticamente)
          </h2>
          <p className="text-xs text-slate-400">
            Fórmula conservadora: Horas/mês = (Volume mensal × Minutos no caso padrão) ÷ 60.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={inventoryAreaFilter}
            onChange={e => setInventoryAreaFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
          >
            <option value="Todas">Todas as áreas</option>
            {Array.from(new Set(data.processes.map(p => p.area).filter(Boolean))).map(a => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={inventorySolutionFilter}
            onChange={e => setInventorySolutionFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white"
          >
            <option value="Todas">Todas as soluções</option>
            <option value="Automação n8n">Automação n8n</option>
            <option value="Agente de IA">Agente de IA</option>
            <option value="Assistente Claude">Assistente Claude</option>
            <option value="Analytics / BI">Analytics / BI</option>
            <option value="Redesenho de processo">Redesenho de processo</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2.5 px-2">ID</th>
              <th className="py-2.5 px-2">Área</th>
              <th className="py-2.5 px-2">Processo</th>
              <th className="py-2.5 px-2">Vol/mês</th>
              <th className="py-2.5 px-2">Min</th>
              <th className="py-2.5 px-2">Pessoas</th>
              <th className="py-2.5 px-2">Horas/mês</th>
              <th className="py-2.5 px-2">Custo mensal</th>
              <th className="py-2.5 px-2">Solução candidata</th>
              <th className="py-2.5 px-2">Status 4 números</th>
            </tr>
          </thead>
          <tbody>
            {inventoryRows
              .filter(
                r =>
                  (inventoryAreaFilter === 'Todas' || r.process.area === inventoryAreaFilter) &&
                  (inventorySolutionFilter === 'Todas' ||
                    r.process.candidateSolution === inventorySolutionFilter)
              )
              .map(r => (
                <tr key={r.process.id} className="border-b border-slate-800/60 hover:bg-slate-950/60">
                  <td className="py-2.5 px-2 font-bold text-indigo-300">{r.process.id}</td>
                  <td className="py-2.5 px-2 text-slate-300">{r.process.area}</td>
                  <td className="py-2.5 px-2 font-medium text-white">{r.process.name}</td>
                  <td className="py-2.5 px-2">{r.process.monthlyVolume ?? '—'}</td>
                  <td className="py-2.5 px-2">{r.process.standardMinutes ?? '—'}</td>
                  <td className="py-2.5 px-2">{r.process.peopleInvolved ?? '—'}</td>
                  <td className="py-2.5 px-2 font-bold text-emerald-400">
                    {r.hoursPerMonth.toFixed(1)} h
                  </td>
                  <td className="py-2.5 px-2 font-semibold text-amber-300">
                    {brl(r.monthlyCost)}
                  </td>
                  <td className="py-2.5 px-2">{r.process.candidateSolution}</td>
                  <td className="py-2.5 px-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        r.hasFourGoldenNumbers
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {r.hasFourGoldenNumbers ? '4 números ok' : 'faltam números'}
                    </span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

