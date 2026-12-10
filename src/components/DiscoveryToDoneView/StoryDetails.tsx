import React from 'react';
import type { ChecklistItem, DiscoveryProject, StoryRefinement, UserStory } from '../../types/discovery';
import { StoryEvidence } from './StoryEvidence';
import { StoryAcceptanceCriteria } from './StoryAcceptanceCriteria';
import { StoryChecklists } from './StoryChecklists';
import { StoryTasks } from './StoryTasks';
import { StoryRefinementPanel } from './StoryRefinement';

interface StoryDetailsProps {
  story: UserStory;
  epicId: string;
  featureId: string;
  project?: DiscoveryProject;
  onApplyRefinement?: (epicId: string, featId: string, storyId: string, refinement: StoryRefinement) => void;
  checklists: { dor: ChecklistItem[]; dod: ChecklistItem[] };
  onToggleChecklist: (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => void;
  onUpdateTaskStatus: (epicId: string, featId: string, storyId: string, taskId: string, newStatus: 'todo' | 'in_progress' | 'done') => void;
  onNavigateToLiveRoom?: () => void;
}

export const StoryDetails: React.FC<StoryDetailsProps> = ({
  story,
  epicId,
  featureId,
  project,
  onApplyRefinement,
  checklists,
  onToggleChecklist,
  onUpdateTaskStatus,
  onNavigateToLiveRoom
}) => {
  return (
    <div style={{ padding: '14px', borderTop: '1px solid var(--border-subtle)', background: 'rgba(15, 23, 42, 0.85)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      
      <StoryEvidence story={story} onNavigateToLiveRoom={onNavigateToLiveRoom} />

      {/* INVEST statement */}
      <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.1)', border: '1px solid rgba(99, 102, 241, 0.25)', fontSize: '0.82rem', lineHeight: 1.5 }}>
        <p style={{ margin: '0 0 2px 0' }}><strong>Como</strong> {story.asA}</p>
        <p style={{ margin: '0 0 2px 0' }}><strong>Eu quero</strong> {story.iWantTo}</p>
        <p style={{ margin: 0 }}><strong>Para que</strong> {story.soThat}</p>
      </div>

      <StoryAcceptanceCriteria story={story} />

      <StoryRefinementPanel
        story={story}
        epicId={epicId}
        featureId={featureId}
        project={project}
        onApplyRefinement={onApplyRefinement}
      />

      <StoryChecklists
        story={story}
        epicId={epicId}
        featureId={featureId}
        checklists={checklists}
        onToggleChecklist={onToggleChecklist}
      />

      <StoryTasks
        story={story}
        epicId={epicId}
        featureId={featureId}
        onUpdateTaskStatus={onUpdateTaskStatus}
      />
    </div>
  );
};
