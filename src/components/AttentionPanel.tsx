import React from 'react';
import { Bell } from 'lucide-react';
import { ATTENTION_GROUP_LABELS, attentionGroups } from '../services/attentionService';
import type { AppView } from './Sidebar';
import type { DiscoveryProject } from '../types/discovery';

interface AttentionPanelProps {
  project: DiscoveryProject;
  onNavigateToView: (view: AppView) => void;
}

/**
 * "O que precisa da sua atenção" no Hub: o que o PO ainda tem pendente — hipótese sem validação, história
 * contestada, pergunta sem resposta de reunião antiga e decisão em revisão. Tudo derivado do projeto pelo
 * attentionService; sem dados, diz que está tudo em dia e nunca inventa itens.
 */
export const AttentionPanel: React.FC<AttentionPanelProps> = ({ project, onNavigateToView }) => {
  const groups = attentionGroups(project).filter(group => group.items.length > 0);
  const total = groups.reduce((acc, group) => acc + group.items.length, 0);

  return (
    <section
      aria-label="O que precisa da sua atenção"
      className="glass-card"
      style={{ padding: '18px', borderLeft: '4px solid var(--accent-amber, #f59e0b)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: total === 0 ? 0 : '12px' }}>
        <Bell size={16} color="#fbbf24" />
        <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
          O que precisa da sua atenção
        </h3>
        {total > 0 && (
          <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.18)', color: '#fcd34d' }}>
            {total} {total === 1 ? 'item' : 'itens'}
          </span>
        )}
      </div>

      {total === 0 ? (
        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
          Nada precisando da sua atenção no momento.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {groups.map(group => (
            <div key={group.group} role="group" aria-label={ATTENTION_GROUP_LABELS[group.group]}>
              <h4 style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#fcd34d', margin: '0 0 6px 0' }}>
                {ATTENTION_GROUP_LABELS[group.group]} ({group.items.length})
              </h4>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {group.items.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigateToView(item.destination.view)}
                      style={{
                        width: '100%', textAlign: 'left', cursor: 'pointer',
                        padding: '8px 12px', borderRadius: '8px',
                        background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.25)',
                        color: 'var(--text-main)'
                      }}
                    >
                      <span style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700 }}>
                        {item.title}
                      </span>
                      <span style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {item.detail}
                      </span>
                      <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '2px' }}>
                        Origem: {item.origin.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
