import React from 'react';
import { Quote, ExternalLink, Radio } from 'lucide-react';
import type { UserStory } from '../../types/discovery';

interface StoryEvidenceProps {
  story: UserStory;
  onNavigateToLiveRoom?: () => void;
}

export const StoryEvidence: React.FC<StoryEvidenceProps> = ({
  story,
  onNavigateToLiveRoom
}) => {
  if (!story.evidenceQuote) return null;

  return (
      <div
        style={{
          padding: '12px 14px',
          borderRadius: '8px',
          background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.12), rgba(99, 102, 241, 0.12))',
          border: '1px solid rgba(6, 182, 212, 0.35)',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Quote size={13} /> EVIDÊNCIA DE DISCOVERY (POR QUE ESTA HISTÓRIA EXISTE)
          </span>
          {onNavigateToLiveRoom && (
            <button
              type="button"
              onClick={onNavigateToLiveRoom}
              className="btn btn-ghost"
              style={{ padding: '2px 8px', fontSize: '0.68rem', gap: '4px', color: 'var(--accent-cyan)' }}
            >
              <Radio size={11} /> Ouvir/Ver na Sala ao Vivo <ExternalLink size={10} />
            </button>
          )}
        </div>
        <p style={{ fontSize: '0.82rem', fontStyle: 'italic', color: '#e2e8f0', margin: 0, lineHeight: 1.45 }}>
          "{story.evidenceQuote.text}"
        </p>
        <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', display: 'flex', gap: '12px' }}>
          <span><strong>Autor:</strong> {story.evidenceQuote.speaker}</span>
          {story.evidenceQuote.sessionTitle && <span><strong>Sessão:</strong> {story.evidenceQuote.sessionTitle}</span>}
          {story.evidenceQuote.timestamp && <span><strong>Minuto:</strong> {story.evidenceQuote.timestamp}</span>}
        </div>
      </div>
  );
};
