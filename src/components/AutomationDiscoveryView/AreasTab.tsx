import React from 'react';
import {
  Plus,
  Trash2,
} from 'lucide-react';
import {
  addDiscoveryArea,
  removeDiscoveryArea,
  updateDiscoveryArea,
} from '../../services/automationDiscoveryService';
import type {
  AutomationDiscoveryData,
  DiscoveryAreaStatus,
} from '../../types/discovery';
interface AreasTabProps {
  data: AutomationDiscoveryData;
  setSelectedAreaId: React.Dispatch<React.SetStateAction<string>>;
  newAreaName: string;
  setNewAreaName: React.Dispatch<React.SetStateAction<string>>;
  newAreaManager: string;
  setNewAreaManager: React.Dispatch<React.SetStateAction<string>>;
  commit: (next: AutomationDiscoveryData) => void;
}

export const AreasTab: React.FC<AreasTabProps> = ({ data, setSelectedAreaId, newAreaName, setNewAreaName, newAreaManager, setNewAreaManager, commit }) => {
  return (
    <div className="space-y-6">
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Cadastrar Área no Escopo do Discovery</h2>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Nome da área (ex.: Comercial / Compras, Financeiro)"
            value={newAreaName}
            onChange={e => setNewAreaName(e.target.value)}
            className="flex-1 min-w-[220px] bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
          />
          <input
            type="text"
            placeholder="Gestor entrevistado"
            value={newAreaManager}
            onChange={e => setNewAreaManager(e.target.value)}
            className="w-64 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
          />
          <button
            type="button"
            onClick={() => {
              if (!newAreaName.trim()) return;
              const next = addDiscoveryArea(data, {
                name: newAreaName,
                managerName: newAreaManager
              });
              commit(next);
              setSelectedAreaId(next.areas[next.areas.length - 1].id);
              setNewAreaName('');
              setNewAreaManager('');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <Plus size={15} />
            Adicionar Área
          </button>
        </div>
      </div>

      {data.areas.length === 0 ? (
        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
          Nenhuma área cadastrada ainda. Adicione a primeira área acima para habilitar o Roteiro de 2h e as Fichas de Processo.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {data.areas.map(area => (
            <div
              key={area.id}
              className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-base font-bold text-white">{area.name}</h3>
                  <select
                    aria-label={`Status da área ${area.name}`}
                    value={area.status}
                    onChange={e =>
                      commit(
                        updateDiscoveryArea(data, area.id, {
                          status: e.target.value as DiscoveryAreaStatus
                        })
                      )
                    }
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-300"
                  >
                    <option value="A agendar">A agendar</option>
                    <option value="Agendada">Agendada</option>
                    <option value="Realizada">Realizada</option>
                    <option value="Consolidada">Consolidada</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => commit(removeDiscoveryArea(data, area.id))}
                  className="text-slate-400 hover:text-rose-400 p-1"
                  title="Remover área"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Gestor Entrevistado</label>
                  <input
                    type="text"
                    value={area.managerName}
                    onChange={e =>
                      commit(updateDiscoveryArea(data, area.id, { managerName: e.target.value }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Cargo</label>
                  <input
                    type="text"
                    value={area.role}
                    onChange={e =>
                      commit(updateDiscoveryArea(data, area.id, { role: e.target.value }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Sponsor Executivo</label>
                  <input
                    type="text"
                    value={area.executiveSponsor}
                    onChange={e =>
                      commit(
                        updateDiscoveryArea(data, area.id, { executiveSponsor: e.target.value })
                      )
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Tamanho do time (pessoas)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={area.headcount}
                    onChange={e =>
                      commit(
                        updateDiscoveryArea(data, area.id, {
                          headcount: Number(e.target.value) || 0
                        })
                      )
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Principais KPIs da área (3 a 5)
                  </label>
                  <input
                    type="text"
                    value={area.mainKpis}
                    onChange={e =>
                      commit(updateDiscoveryArea(data, area.id, { mainKpis: e.target.value }))
                    }
                    placeholder="Ex.: Margem bruta, ruptura, SLA de fechamento"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Principal dor declarada pelo gestor
                  </label>
                  <input
                    type="text"
                    value={area.declaredPain}
                    onChange={e =>
                      commit(updateDiscoveryArea(data, area.id, { declaredPain: e.target.value }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Observações / 3 hipóteses pré-entrevista
                  </label>
                  <input
                    type="text"
                    value={area.notes}
                    onChange={e =>
                      commit(updateDiscoveryArea(data, area.id, { notes: e.target.value }))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

