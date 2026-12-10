import React from 'react';
import type { UserStory } from '../../types/discovery';

interface StoryAcceptanceCriteriaProps {
  story: UserStory;
}

export const StoryAcceptanceCriteria: React.FC<StoryAcceptanceCriteriaProps> = ({
  story
}) => {
  return (
    <div>
      <h5 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
        Critérios de Aceite (Gherkin Dado / Quando / Então)
      </h5>
      {story.acceptanceCriteria.map((ac) => (
        <div key={ac.id} style={{ padding: '8px 12px', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)', fontSize: '0.75rem', fontFamily: 'JetBrains Mono', marginBottom: '6px' }}>
          <div style={{ color: '#67e8f9', fontWeight: 600 }}>Cenário: {ac.scenario}</div>
          <div style={{ color: '#a5b4fc' }}>Dado que {ac.given}</div>
          <div style={{ color: '#fcd34d' }}>Quando {ac.when}</div>
          <div style={{ color: '#6ee7b7' }}>Então {ac.then}</div>
        </div>
      ))}
    </div>
  );
};
