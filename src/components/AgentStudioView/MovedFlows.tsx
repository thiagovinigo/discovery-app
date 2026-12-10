import React from 'react';
import { Scissors, FileText, Share2, ArrowRight } from 'lucide-react';

// E6.2: SPIDR, Jira e SPEC.md saíram do Studio e vivem cada um numa só tela. Esta seção é o
// caminho único a partir daqui: nada some, só muda de lugar.
interface MovedFlowsProps {
  onNavigateToRefine?: () => void;
  onNavigateToBacklog?: () => void;
  onNavigateToDocumentation?: () => void;
}

export const MovedFlows: React.FC<MovedFlowsProps> = ({
  onNavigateToRefine,
  onNavigateToBacklog,
  onNavigateToDocumentation
}) => {
  const flows = [
    {
      icon: <Scissors size={15} color="#f472b6" />,
      title: 'Fatiar histórias (SPIDR)',
      description: 'O fatiamento SPIDR vive no Fatiar & Refinar, com as histórias do seu backlog.',
      button: 'Ir para o Fatiador',
      onNavigate: onNavigateToRefine,
    },
    {
      icon: <Share2 size={15} color="#93c5fd" />,
      title: 'Exportar para Jira',
      description: 'O payload Jira do backlog real vive no Backlog, em Push Delivery.',
      button: 'Ir para o Backlog',
      onNavigate: onNavigateToBacklog,
    },
    {
      icon: <FileText size={15} color="#fcd34d" />,
      title: 'Gerar SPEC.md e PRD',
      description: 'SPEC.md e PRD do projeto vivem na tela PRD Vivo & SPEC.md.',
      button: 'Ir para PRD & SPEC',
      onNavigate: onNavigateToDocumentation,
    },
  ];

  return (
    <div style={{
      background: 'rgba(15, 23, 42, 0.6)',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      borderRadius: '12px',
      padding: '14px',
      marginBottom: '16px'
    }}>
      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px' }}>
        ↪ Fatiamento, SPEC e Jira mudaram de lugar — cada um vive numa só tela
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
        {flows.map(flow => (
          <div
            key={flow.title}
            style={{
              textAlign: 'left',
              padding: '10px 12px',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              background: 'rgba(255, 255, 255, 0.03)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {flow.icon}
              <strong style={{ fontSize: '0.82rem', color: 'white' }}>{flow.title}</strong>
            </div>
            <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', margin: 0, lineHeight: 1.3 }}>
              {flow.description}
            </p>
            {flow.onNavigate && (
              <button
                onClick={flow.onNavigate}
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '6px 10px', gap: '5px', alignSelf: 'flex-start' }}
              >
                {flow.button}
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
