import React from 'react';
import type { ChecklistItem, DiscoveryProject, Epic, StoryRefinement, UserStory } from '../../types/discovery';
import {
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { FeatureCard } from './FeatureCard';

interface EpicListProps {
  epics: Epic[];
  project?: DiscoveryProject;
  expandedEpicId: string | null;
  onToggleEpic: (epicId: string) => void;
  expandedStoryId: string | null;
  onToggleStory: (storyId: string) => void;
  copiedStoryId: string | null;
  onCopyStory: (story: UserStory) => void;
  onApplyRefinement?: (epicId: string, featId: string, storyId: string, refinement: StoryRefinement) => void;
  getStoryChecklists: (story: UserStory) => { dor: ChecklistItem[]; dod: ChecklistItem[] };
  onToggleChecklist: (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => void;
  onUpdateTaskStatus: (epicId: string, featId: string, storyId: string, taskId: string, newStatus: 'todo' | 'in_progress' | 'done') => void;
  onNavigateToLiveRoom?: () => void;
}

export const EpicList: React.FC<EpicListProps> = ({
  epics,
  project,
  expandedEpicId,
  onToggleEpic,
  expandedStoryId,
  onToggleStory,
  copiedStoryId,
  onCopyStory,
  onApplyRefinement,
  getStoryChecklists,
  onToggleChecklist,
  onUpdateTaskStatus,
  onNavigateToLiveRoom
}) => {
  return (
    <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', paddingRight: '6px' }}>
      {epics.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
          Nenhum Épico estruturado ainda. Clique em "Gerar Backlog com IA" para converter os insights da reunião em épicos.
        </div>
      ) : (
        epics.map(epic => {
          const isExpanded = expandedEpicId === epic.id;
          return (
            <div key={epic.id} className="glass-card" style={{ padding: '16px', borderLeft: '4px solid var(--primary)' }}>
              {/* Epic Header */}
              <div
                onClick={() => onToggleEpic(epic.id)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {isExpanded ? <ChevronDown size={18} color="var(--primary)" /> : <ChevronRight size={18} color="var(--text-dim)" />}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                      <span className="badge badge-primary">ÉPICO</span>
                      <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{epic.title}</h3>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      <strong>Objetivo:</strong> {epic.objective}
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="badge badge-emerald">
                    {epic.status === 'ready_for_dev' ? 'Pronto para Dev' : epic.status}
                  </span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                    {epic.features.length} Features
                  </span>
                </div>
              </div>

              {/* Epic Body */}
              {isExpanded && (
                <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-subtle)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ background: 'rgba(0,0,0,0.2)', padding: '8px 12px', borderRadius: '6px', fontSize: '0.8rem', color: '#c4b5fd' }}>
                    <strong>Valor de Negócio Validado:</strong> {epic.businessValue}
                  </div>

                  {/* Features List */}
                  {epic.features.map(feat => (
                    <FeatureCard
                      key={feat.id}
                      feature={feat}
                      epicId={epic.id}
                      expandedStoryId={expandedStoryId}
                      onToggleStory={onToggleStory}
                      copiedStoryId={copiedStoryId}
                      onCopyStory={onCopyStory}
                      project={project}
                      onApplyRefinement={onApplyRefinement}
                      getStoryChecklists={getStoryChecklists}
                      onToggleChecklist={onToggleChecklist}
                      onUpdateTaskStatus={onUpdateTaskStatus}
                      onNavigateToLiveRoom={onNavigateToLiveRoom}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
