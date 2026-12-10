import React from 'react';
import { CheckCircle2, Shield } from 'lucide-react';
import type { ChecklistItem, UserStory } from '../../types/discovery';

interface StoryChecklistsProps {
  story: UserStory;
  epicId: string;
  featureId: string;
  checklists: { dor: ChecklistItem[]; dod: ChecklistItem[] };
  onToggleChecklist: (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => void;
}

export const StoryChecklists: React.FC<StoryChecklistsProps> = ({
  story,
  epicId,
  featureId,
  checklists,
  onToggleChecklist
}) => {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
      {/* Definition of Ready */}
      <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
        <h6 style={{ fontSize: '0.74rem', fontWeight: 800, color: '#6ee7b7', textTransform: 'uppercase', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}>
          <CheckCircle2 size={13} /> Definition of Ready (DoR)
        </h6>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {checklists.dor.map(item => (
            <label key={item.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.74rem', color: item.checked ? '#e2e8f0' : 'var(--text-muted)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggleChecklist(epicId, featureId, story.id, 'dor', item.id)}
                style={{ marginTop: '2px', accentColor: '#10b981' }}
              />
              <span style={{ textDecoration: item.checked ? 'none' : 'none' }}>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Definition of Done */}
      <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.25)' }}>
        <h6 style={{ fontSize: '0.74rem', fontWeight: 800, color: '#a5b4fc', textTransform: 'uppercase', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '5px' }}>
          <Shield size={13} /> Definition of Done (DoD)
        </h6>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {checklists.dod.map(item => (
            <label key={item.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '0.74rem', color: item.checked ? '#e2e8f0' : 'var(--text-muted)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggleChecklist(epicId, featureId, story.id, 'dod', item.id)}
                style={{ marginTop: '2px', accentColor: '#6366f1' }}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};
