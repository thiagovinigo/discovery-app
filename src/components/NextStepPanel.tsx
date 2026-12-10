import React from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import type { AppView } from './Sidebar';
import { nextStep } from '../services/nextStepService';
import type { PendingReview } from '../state/pendingReviewStore';
import type { DiscoveryProject } from '../types/discovery';

interface NextStepPanelProps {
  project: DiscoveryProject;
  pendingReview?: PendingReview | null;
  onNavigateToView: (view: AppView) => void;
}

/**
 * O único próximo passo do PO, sempre visível no topo do Hub. Título, o porquê
 * em uma frase e o botão que leva direto para a tela do passo — tudo derivado
 * do estado real do projeto pelo `nextStepService`, sem inventar nada.
 */
export const NextStepPanel: React.FC<NextStepPanelProps> = ({
  project,
  pendingReview,
  onNavigateToView
}) => {
  const step = nextStep(project, pendingReview ?? null);

  return (
    <section
      aria-label="Próximo passo"
      style={{
        padding: '16px 18px',
        borderRadius: '14px',
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.14) 0%, rgba(15, 23, 42, 0.9) 100%)',
        border: '1px solid rgba(16, 185, 129, 0.4)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, #10b981, #06b6d4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 18px rgba(16, 185, 129, 0.4)',
          flexShrink: 0
        }}>
          <Compass size={22} color="#ffffff" />
        </div>
        <div style={{ flex: '1 1 260px', minWidth: 0 }}>
          <h3 style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#6ee7b7', margin: 0 }}>
            Próximo passo
          </h3>
          <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-main)', marginTop: '2px' }}>
            {step.title}
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '3px 0 0 0', lineHeight: 1.4 }}>
            {step.why}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateToView(step.view)}
          className="btn btn-primary"
          style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}
        >
          {step.cta}
          <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
};
