import React from 'react';
import type { ChecklistItem, DiscoveryProject, Feature, StoryRefinement, UserStory } from '../../types/discovery';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Quote
} from 'lucide-react';
import { getDomainBadge } from './storyBadges';
import { StoryDetails } from './StoryDetails';

interface StoryCardProps {
  story: UserStory;
  epicId: string;
  feature: Feature;
  isOpen: boolean;
  onToggle: () => void;
  copied: boolean;
  onCopy: (story: UserStory) => void;
  project?: DiscoveryProject;
  onApplyRefinement?: (epicId: string, featId: string, storyId: string, refinement: StoryRefinement) => void;
  checklists: { dor: ChecklistItem[]; dod: ChecklistItem[] };
  onToggleChecklist: (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => void;
  onUpdateTaskStatus: (epicId: string, featId: string, storyId: string, taskId: string, newStatus: 'todo' | 'in_progress' | 'done') => void;
  onNavigateToLiveRoom?: () => void;
}

export const StoryCard: React.FC<StoryCardProps> = ({
  story,
  epicId,
  feature,
  isOpen,
  onToggle,
  copied,
  onCopy,
  project,
  onApplyRefinement,
  checklists,
  onToggleChecklist,
  onUpdateTaskStatus,
  onNavigateToLiveRoom
}) => {
  return (
    <div
      style={{
        borderRadius: '8px',
        border: isOpen ? '1px solid rgba(99, 102, 241, 0.35)' : '1px solid rgba(255,255,255,0.06)',
        background: isOpen ? 'rgba(30, 41, 59, 0.75)' : 'rgba(30, 41, 59, 0.5)',
        overflow: 'hidden',
        transition: 'all .2s'
      }}
    >
      {/* Story Header */}
      <div
        onClick={onToggle}
        style={{
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          background: 'rgba(255, 255, 255, 0.02)',
          flexWrap: 'wrap',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>📝 {story.title}</span>
          <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>{story.storyPoints || 3} pts</span>
          {getDomainBadge(story.domain || feature.domain)}
          {story.evidenceQuote && (
            <span className="badge badge-primary" style={{ fontSize: '0.63rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <Quote size={9} /> Evidência Real
            </span>
          )}
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onCopy(story);
          }}
          className="btn btn-ghost"
          style={{ padding: '3px 8px', fontSize: '0.72rem' }}
          title="Copiar User Story com Gherkin e Tasks para Jira/Notion"
        >
          {copied ? <Check size={12} color="var(--accent-emerald)" /> : <Copy size={12} />}
          {copied ? 'Copiada!' : 'Copiar'}
        </button>
      </div>

      {isOpen && (
        <StoryDetails
          story={story}
          epicId={epicId}
          featureId={feature.id}
          project={project}
          onApplyRefinement={onApplyRefinement}
          checklists={checklists}
          onToggleChecklist={onToggleChecklist}
          onUpdateTaskStatus={onUpdateTaskStatus}
          onNavigateToLiveRoom={onNavigateToLiveRoom}
        />
      )}
    </div>
  );
};
