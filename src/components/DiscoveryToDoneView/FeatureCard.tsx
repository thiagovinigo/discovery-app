import React from 'react';
import type { ChecklistItem, DiscoveryProject, Feature, StoryRefinement, UserStory } from '../../types/discovery';
import { getDomainBadge } from './storyBadges';
import { StoryCard } from './StoryCard';

interface FeatureCardProps {
  feature: Feature;
  epicId: string;
  expandedStoryId: string | null;
  onToggleStory: (storyId: string) => void;
  copiedStoryId: string | null;
  onCopyStory: (story: UserStory) => void;
  project?: DiscoveryProject;
  onApplyRefinement?: (epicId: string, featId: string, storyId: string, refinement: StoryRefinement) => void;
  getStoryChecklists: (story: UserStory) => { dor: ChecklistItem[]; dod: ChecklistItem[] };
  onToggleChecklist: (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => void;
  onUpdateTaskStatus: (epicId: string, featId: string, storyId: string, taskId: string, newStatus: 'todo' | 'in_progress' | 'done') => void;
  onNavigateToLiveRoom?: () => void;
}

export const FeatureCard: React.FC<FeatureCardProps> = ({
  feature,
  epicId,
  expandedStoryId,
  onToggleStory,
  copiedStoryId,
  onCopyStory,
  project,
  onApplyRefinement,
  getStoryChecklists,
  onToggleChecklist,
  onUpdateTaskStatus,
  onNavigateToLiveRoom
}) => {
  return (
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.7)',
                    border: '1px solid var(--border-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="badge badge-cyan">FEATURE</span>
                      <h4 style={{ fontSize: '0.92rem', fontWeight: 700 }}>{feature.title}</h4>
                      {getDomainBadge(feature.domain)}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {feature.riceScore && (
                        <span className="badge badge-amber" title={`R: ${feature.riceScore.reach} | I: ${feature.riceScore.impact} | C: ${feature.riceScore.confidence}% | E: ${feature.riceScore.effort}`}>
                          RICE: {feature.riceScore.total}
                        </span>
                      )}
                      <span className="badge badge-primary">Esforço: {feature.effort}</span>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    {feature.description}
                  </p>

                  <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', marginBottom: '12px' }}>
                    <strong>Proposta de Valor:</strong> {feature.valueProposition}
                  </div>

                  {/* User Stories Accordion */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {feature.userStories.map(us => (
                      <StoryCard
                        key={us.id}
                        story={us}
                        epicId={epicId}
                        feature={feature}
                        isOpen={expandedStoryId === us.id}
                        onToggle={() => onToggleStory(us.id)}
                        copied={copiedStoryId === us.id}
                        onCopy={onCopyStory}
                        project={project}
                        onApplyRefinement={onApplyRefinement}
                        checklists={getStoryChecklists(us)}
                        onToggleChecklist={onToggleChecklist}
                        onUpdateTaskStatus={onUpdateTaskStatus}
                        onNavigateToLiveRoom={onNavigateToLiveRoom}
                      />
                    ))}
                  </div>
                </div>
  );
};
