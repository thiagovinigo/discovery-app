import React from 'react';
import {
  Plus,
  Trash2,
} from 'lucide-react';
import {
  addDiscoverySystem,
  removeDiscoverySystem,
  updateDiscoverySystem,
} from '../../services/automationDiscoveryService';
import type {
  AutomationDiscoveryData,
  SystemCategory,
} from '../../types/discovery';
interface SistemasTabProps {
  data: AutomationDiscoveryData;
  newSystemName: string;
  setNewSystemName: React.Dispatch<React.SetStateAction<string>>;
  newSystemType: SystemCategory;
  setNewSystemType: React.Dispatch<React.SetStateAction<SystemCategory>>;
  commit: (next: AutomationDiscoveryData) => void;
}

export const SistemasTab: React.FC<SistemasTabProps> = ({ data, newSystemName, setNewSystemName, newSystemType, setNewSystemType, commit }) => {
  return (
    <div className="space-y-6">
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Mapa de Sistemas, Integrações e LGPD</h2>
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Nome do sistema (ex.: ERP Consinco, SAP, WMS, Planilha de Metas, WhatsApp)"
            value={newSystemName}
            onChange={e => setNewSystemName(e.target.value)}
            className="flex-1 min-w-[240px] bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
          />
          <select
            value={newSystemType}
            onChange={e => setNewSystemType(e.target.value as SystemCategory)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white"
          >
            <option value="ERP">ERP</option>
            <option value="WMS">WMS</option>
            <option value="PDV">PDV</option>
            <option value="CRM">CRM</option>
            <option value="BI">BI</option>
            <option value="Planilha">Planilha</option>
            <option value="Portal externo">Portal externo</option>
            <option value="Comunicação">Comunicação</option>
            <option value="RH">RH</option>
            <option value="Outro">Outro</option>
          </select>
          <button
            type="button"
            onClick={() => {
              if (!newSystemName.trim()) return;
              commit(addDiscoverySystem(data, { name: newSystemName, type: newSystemType }));
              setNewSystemName('');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            <Plus size={15} />
            Adicionar Sistema
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {data.systems.map(sys => (
          <div
            key={sys.id}
            className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-center"
          >
            <div>
              <label className="block text-[10px] text-slate-400">Sistema ({sys.type})</label>
              <input
                type="text"
                value={sys.name}
                onChange={e =>
                  commit(updateDiscoverySystem(data, sys.id, { name: e.target.value }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-semibold"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400">Áreas que usam</label>
              <input
                type="text"
                value={sys.areasUsing}
                onChange={e =>
                  commit(updateDiscoverySystem(data, sys.id, { areasUsing: e.target.value }))
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400">Tem API / Integração?</label>
              <select
                value={sys.hasApi}
                onChange={e =>
                  commit(
                    updateDiscoverySystem(data, sys.id, {
                      hasApi: e.target.value as 'Sim' | 'Não' | 'Não sei'
                    })
                  )
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Sim">Sim</option>
                <option value="Não">Não</option>
                <option value="Não sei">Não sei</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400">Qualidade dos dados (1–5)</label>
              <select
                value={sys.dataQuality}
                onChange={e =>
                  commit(
                    updateDiscoverySystem(data, sys.id, {
                      dataQuality: Number(e.target.value) as 1 | 2 | 3 | 4 | 5
                    })
                  )
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                {[1, 2, 3, 4, 5].map(n => (
                  <option key={n} value={n}>
                    Nota {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400">Dados pessoais (LGPD)?</label>
              <select
                value={sys.hasPersonalDataLgpd}
                onChange={e =>
                  commit(
                    updateDiscoverySystem(data, sys.id, {
                      hasPersonalDataLgpd: e.target.value as 'Sim' | 'Não'
                    })
                  )
                }
                className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Não">Não</option>
                <option value="Sim">Sim (Requer cautela LGPD)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="block text-[10px] text-slate-400">Dono técnico / TI</label>
                <input
                  type="text"
                  value={sys.technicalOwner}
                  onChange={e =>
                    commit(
                      updateDiscoverySystem(data, sys.id, { technicalOwner: e.target.value })
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => commit(removeDiscoverySystem(data, sys.id))}
                className="text-slate-400 hover:text-rose-400 p-1.5 mt-4"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

