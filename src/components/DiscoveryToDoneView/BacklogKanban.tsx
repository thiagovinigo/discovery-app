import React from 'react';
import type { ChecklistItem, DiscoveryProject, Epic, Feature, StoryRefinement, StoryStatus, UserStory } from '../../types/discovery';
import { STORY_STATUS_LABELS, STORY_STATUS_ORDER, deriveStoryStatus } from '../../services/storyRefinementService';
import { StoryCard } from './StoryCard';

interface KanbanStory {
  epic: Epic;
  feature: Feature;
  story: UserStory;
}

interface BacklogKanbanProps {
  epics: Epic[];
  project?: DiscoveryProject;
  expandedStoryId: string | null;
  onToggleStory: (storyId: string) => void;
  copiedStoryId: string | null;
  onCopyStory: (story: UserStory) => void;
  getStoryChecklists: (story: UserStory) => { dor: ChecklistItem[]; dod: ChecklistItem[] };
  onToggleChecklist: (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => void;
  onUpdateTaskStatus: (epicId: string, featId: string, storyId: string, taskId: string, newStatus: 'todo' | 'in_progress' | 'done') => void;
  onApplyRefinement?: (epicId: string, featId: string, storyId: string, refinement: StoryRefinement) => void;
  onNavigateToLiveRoom?: () => void;
}

const COLUMN_ACCENT: Record<StoryStatus, string> = {
  todo: 'rgba(148, 163, 184, 0.4)',
  in_progress: 'rgba(245, 158, 11, 0.5)',
  done: 'rgba(16, 185, 129, 0.5)'
};

/**
 * Kanban do backlog: as mesmas histórias da lista, agrupadas por status — que é derivado das
 * tasks da história (`deriveStoryStatus`), sem campo próprio e sem segunda fonte de verdade.
 * O status muda pelos controles de task dentro do cartão, como na lista. Os cartões são os
 * mesmos (`StoryCard`), então o refinamento aparece aqui e na lista.
 */
export const BacklogKanban: React.FC<BacklogKanbanProps> = ({
  epics,
  project,
  expandedStoryId,
  onToggleStory,
  copiedStoryId,
  onCopyStory,
  getStoryChecklists,
  onToggleChecklist,
  onUpdateTaskStatus,
  onApplyRefinement,
  onNavigateToLiveRoom
}) => {
  const allStories: KanbanStory[] = epics.flatMap(epic =>
    epic.features.flatMap(feature => feature.userStories.map(story => ({ epic, feature, story })))
  );

  if (allStories.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
        Nenhuma história no backlog ainda. Clique em "Gerar Backlog com IA" para converter os insights da reunião em histórias.
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowX: 'auto', display: 'flex', gap: '12px', alignItems: 'flex-start', paddingRight: '6px' }}>
      {STORY_STATUS_ORDER.map(status => {
        const columnStories = allStories.filter(({ story }) => deriveStoryStatus(story) === status);
        return (
          <section
            key={status}
            aria-label={`Coluna ${STORY_STATUS_LABELS[status]}`}
            style={{
              flex: '1 1 0',
              minWidth: '240px',
              borderRadius: '10px',
              borderTop: `3px solid ${COLUMN_ACCENT[status]}`,
              background: 'rgba(15, 23, 42, 0.55)',
              border: '1px solid var(--border-subtle)',
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              maxHeight: '640px',
              overflowY: 'auto'
            }}
          >
            <h3 style={{ fontSize: '0.85rem', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              {STORY_STATUS_LABELS[status]}
              <span
                className="badge badge-emerald"
                style={{ fontSize: '0.65rem' }}
              >
                {columnStories.length}
              </span>
            </h3>

            {columnStories.length === 0 ? (
              <p style={{ fontSize: '0.78rem', color: 'var(--text-dim)', margin: 0 }}>
                Nenhuma história {status === 'todo' ? 'a fazer' : status === 'in_progress' ? 'em andamento' : 'concluída'}.
              </p>
            ) : (
              columnStories.map(({ epic, feature, story }) => (
                <StoryCard
                  key={story.id}
                  story={story}
                  epicId={epic.id}
                  feature={feature}
                  isOpen={expandedStoryId === story.id}
                  onToggle={() => onToggleStory(story.id)}
                  copied={copiedStoryId === story.id}
                  onCopy={onCopyStory}
                  checklists={getStoryChecklists(story)}
                  onToggleChecklist={onToggleChecklist}
                  onUpdateTaskStatus={onUpdateTaskStatus}
                  project={project}
                  onApplyRefinement={onApplyRefinement}
                  onNavigateToLiveRoom={onNavigateToLiveRoom}
                />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
};
