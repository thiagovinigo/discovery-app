import React from 'react';
import type { DiscoveryProject } from '../types/discovery';
import type { Notice } from '../state/useNotices';
import type { createProjectSelectionActions } from '../state/projectActions';
import type { AppView } from './Sidebar';
import { Header } from './Header';
import { NoticeToast } from './NoticeToast';
import { ApiKeyModal } from './ApiKeyModal';
import { ProjectsHomeView } from './ProjectsHomeView';

export interface AppEmptyStateProps {
  projects: DiscoveryProject[];
  selectionActions: ReturnType<typeof createProjectSelectionActions>;
  onNavigate: (view: AppView) => void;
  notice: Notice | null;
  onDismissNotice: () => void;
  isSettingsOpen: boolean;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onProjectImported: (imported: DiscoveryProject) => void;
}

/**
 * Shell de estado vazio: sem nenhum projeto, mostra só a tela inicial para o usuário criar ou importar o primeiro.
 * Antes vivia inline no `App.tsx` (E4.3).
 */
export const AppEmptyState: React.FC<AppEmptyStateProps> = ({
  projects,
  selectionActions,
  onNavigate,
  notice,
  onDismissNotice,
  isSettingsOpen,
  onOpenSettings,
  onCloseSettings,
  onProjectImported
}) => {
  const {
    handleSelectProject,
    handleOpenProject,
    handleCreateProject,
    handleImportProjectJson,
    handleDeleteProject,
    handleClearAllProjects
  } = selectionActions;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        project={null}
        projects={projects}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onOpenSettings={onOpenSettings}
        onGoHome={() => onNavigate('projects')}
        isRecording={false}
        recordingDuration={0}
      />
      <main style={{ flex: 1, minWidth: 0, padding: '0 24px 32px 24px', maxWidth: '1440px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column' }}>
        <ProjectsHomeView
          projects={projects}
          onOpenProject={handleOpenProject}
          onCreateProject={handleCreateProject}
          onImportProject={handleImportProjectJson}
          onDeleteProject={handleDeleteProject}
          onResetAllData={handleClearAllProjects}
          onNavigateToKnowledge={(view) => onNavigate(view)}
        />
      </main>
      <NoticeToast notice={notice} onDismiss={onDismissNotice} />
      <ApiKeyModal
        isOpen={isSettingsOpen}
        onClose={onCloseSettings}
        project={null}
        onProjectImported={onProjectImported}
      />
    </div>
  );
};
