import React from 'react';
import {
  INTERVIEW_SCRIPT_40_QUESTIONS,
  saveAreaScriptAnswer,
} from '../../services/automationDiscoveryService';
import type {
  AutomationDiscoveryData,
} from '../../types/discovery';
interface RoteiroTabProps {
  data: AutomationDiscoveryData;
  effectiveSelectedAreaId: string;
  setSelectedAreaId: React.Dispatch<React.SetStateAction<string>>;
  commit: (next: AutomationDiscoveryData) => void;
}

export const RoteiroTab: React.FC<RoteiroTabProps> = ({ data, effectiveSelectedAreaId, setSelectedAreaId, commit }) => {
  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Roteiro de Entrevista de 2 Horas por Área (8 Blocos · 40 Perguntas)
          </h2>
          <p className="text-xs text-slate-400">
            Selecione a área abaixo para registrar ou consultar as anotações de cada pergunta.
          </p>
        </div>
        {data.areas.length > 0 && (
          <select
            aria-label="Selecionar área do roteiro"
            value={effectiveSelectedAreaId}
            onChange={e => setSelectedAreaId(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold text-white"
          >
            {data.areas.map(a => (
              <option key={a.id} value={a.id}>
                Área: {a.name} ({a.status})
              </option>
            ))}
          </select>
        )}
      </div>

      {!effectiveSelectedAreaId ? (
        <div className="p-6 text-center text-slate-400 text-sm">
          Cadastre ao menos uma área na aba "3. Ficha da Área" para anotar as respostas do roteiro de 2 horas.
        </div>
      ) : (
        <div className="space-y-4">
          {INTERVIEW_SCRIPT_40_QUESTIONS.map(q => {
            const answer = data.scriptAnswersByArea[effectiveSelectedAreaId]?.[q.number] ?? '';
            return (
              <div
                key={q.number}
                className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-indigo-300">
                    {q.blockTitle} ({q.blockMinutes} min) · Pergunta {q.number}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 text-slate-300">
                    Alimenta: {q.feedsTab}
                  </span>
                </div>
                <p className="text-sm font-semibold text-white">{q.question}</p>
                <div className="text-xs text-slate-400">
                  <strong>O que buscar:</strong> {q.whatToLookFor} · <strong>Sondagem:</strong>{' '}
                  <em>{q.probing}</em>
                </div>
                <textarea
                  rows={2}
                  placeholder="Anotações da entrevista..."
                  value={answer}
                  onChange={e =>
                    commit(
                      saveAreaScriptAnswer(
                        data,
                        effectiveSelectedAreaId,
                        q.number,
                        e.target.value
                      )
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

