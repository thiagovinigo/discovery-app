import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import type { UserStory } from '../../types/discovery';
import { getTaskIcon } from './storyBadges';

interface StoryTasksProps {
  story: UserStory;
  epicId: string;
  featureId: string;
  onUpdateTaskStatus: (epicId: string, featId: string, storyId: string, taskId: string, newStatus: 'todo' | 'in_progress' | 'done') => void;
}

export const StoryTasks: React.FC<StoryTasksProps> = ({
  story,
  epicId,
  featureId,
  onUpdateTaskStatus
}) => {
  return (
    <div>
      <h5 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
        Tasks Técnicas de Engenharia ({story.tasks.length})
      </h5>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {story.tasks.map(task => (
          <div
            key={task.id}
            style={{
              padding: '6px 10px',
              borderRadius: '6px',
              background: 'rgba(255, 255, 255, 0.03)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.78rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={() => onUpdateTaskStatus(epicId, featureId, story.id, task.id, task.status === 'done' ? 'todo' : 'done')}
                style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                {task.status === 'done' ? (
                  <CheckCircle2 size={15} color="var(--accent-emerald)" />
                ) : (
                  <Circle size={15} color="var(--text-dim)" />
                )}
              </button>
              {getTaskIcon(task.type)}
              <span style={{ textDecoration: task.status === 'done' ? 'line-through' : 'none', color: task.status === 'done' ? 'var(--text-dim)' : 'var(--text-main)' }}>
                {task.title}
              </span>
            </div>

            <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
              {task.estimatedHours || 4}h
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
