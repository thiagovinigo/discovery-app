import React, { useState } from 'react';
import { CheckCircle, GitBranch, HelpCircle } from 'lucide-react';
import type { LiveQuestionSuggestion, MeetingSession, MindMapNode } from '../types/discovery';
import { NODE_COLORS } from '../services/mindMapService';
import { questionAgeLabel, sortQuestionsByRecency } from '../services/interviewQuestionService';

const TYPE_LABEL: Record<MindMapNode['type'], string> = {
  root: 'Raiz',
  topic: 'Assunto',
  pain: 'Dor',
  jtbd: 'Job',
  opportunity: 'Oportunidade',
  solution: 'Solução',
  metric: 'Métrica'
};

/** Quantos nós recentes o fluxo mostra; o mapa completo fica na aba Mapa mental. */
const MAX_RECENT_NODES = 6;

interface LiveCopilotStripProps {
  session: MeetingSession;
  onMarkQuestionAsked: (questionId: string) => void;
  /** Leva à aba Tópicos & Perguntas, com a lista completa. */
  onOpenQuestions: () => void;
  /** Leva à aba Mapa mental, com o mapa completo. */
  onOpenMindMap: () => void;
}

/**
 * O copiloto no fluxo principal da sala (Fase 2): a próxima pergunta que nasceu da conversa e os nós mais
 * recentes do mapa mental, sem precisar abrir abas. O mapa e as perguntas já crescem a cada N falas
 * (`recordIncomingSegment`); aqui eles ficam visíveis enquanto a entrevista acontece. Nós que chegam depois
 * da abertura da sala ganham o selo "novo" até o PO abrir o mapa completo.
 */
export const LiveCopilotStrip: React.FC<LiveCopilotStripProps> = ({
  session,
  onMarkQuestionAsked,
  onOpenQuestions,
  onOpenMindMap
}) => {
  /** Nós já vistos no mapa completo: os que chegam depois ganham o selo "novo". */
  const [seenNodeIds, setSeenNodeIds] = useState<Set<string>>(() => new Set(session.mindMapNodes.map(n => n.id)));

  const nextQuestion: LiveQuestionSuggestion | undefined = sortQuestionsByRecency(
    session.liveQuestions.filter(q => !q.asked)
  )[0];

  const recentNodes = session.mindMapNodes
    .filter(n => n.type !== 'root')
    .slice(-MAX_RECENT_NODES)
    .reverse();

  const openMindMap = () => {
    setSeenNodeIds(new Set(session.mindMapNodes.map(n => n.id)));
    onOpenMindMap();
  };

  return (
    <section
      aria-label="Copiloto ao vivo"
      className="glass-panel"
      style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', padding: '10px 14px', marginBottom: '10px' }}
    >
      <div style={{ flex: '1 1 320px', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
          <HelpCircle size={14} color="var(--primary)" />
          <strong style={{ fontSize: '0.8rem' }}>Copiloto — próxima pergunta</strong>
          {nextQuestion && (
            <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{questionAgeLabel(nextQuestion.timestamp)}</span>
          )}
        </div>
        {nextQuestion ? (
          <>
            <p style={{ margin: '0 0 4px', fontSize: '0.86rem', fontWeight: 600, lineHeight: 1.4 }}>“{nextQuestion.question}”</p>
            {nextQuestion.sourceText && (
              <p style={{ margin: '0 0 8px', fontSize: '0.74rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <span style={{ fontWeight: 600, color: '#a5b4fc' }}>Disse: </span>“{nextQuestion.sourceText}”
              </p>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem', gap: '5px' }} onClick={() => onMarkQuestionAsked(nextQuestion.id)}>
                <CheckCircle size={13} color="var(--accent-emerald)" /> Feita!
              </button>
              <button type="button" className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={onOpenQuestions}>
                Ver perguntas
              </button>
            </div>
          </>
        ) : (
          <>
            <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Nenhuma pergunta pendente no momento. Novas perguntas nascem a cada análise da conversa.
            </p>
            <button type="button" className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={onOpenQuestions}>
              Ver perguntas
            </button>
          </>
        )}
      </div>

      <div style={{ flex: '1 1 320px', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
          <GitBranch size={14} color="var(--primary)" />
          <strong style={{ fontSize: '0.8rem' }}>Mapa mental ao vivo</strong>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
            {session.mindMapNodes.filter(n => n.type !== 'root').length} nós
          </span>
        </div>
        {recentNodes.length === 0 ? (
          <p style={{ margin: '0 0 8px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            O mapa mental cresce a cada análise — nenhum nó ainda.
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
            {recentNodes.map(node => (
              <span
                key={node.id}
                title={`${TYPE_LABEL[node.type]}: ${node.label}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '0.74rem',
                  padding: '3px 8px',
                  borderRadius: '999px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid var(--border-subtle)',
                  maxWidth: '220px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}
              >
                <span
                  aria-hidden="true"
                  style={{ width: '8px', height: '8px', borderRadius: '50%', background: NODE_COLORS[node.type], flexShrink: 0 }}
                />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{node.label}</span>
                <span style={{ color: 'var(--text-dim)', flexShrink: 0 }}>{TYPE_LABEL[node.type]}</span>
                {!seenNodeIds.has(node.id) && (
                  <span style={{ color: '#fcd34d', fontWeight: 700, flexShrink: 0 }}>novo</span>
                )}
              </span>
            ))}
          </div>
        )}
        <button type="button" className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={openMindMap}>
          Abrir mapa mental
        </button>
      </div>
    </section>
  );
};
