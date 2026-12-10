import React, { useState } from 'react';
import { DiscoveryProject } from '../types/discovery';
import { AppView } from './Sidebar';
import type { ProjectBlueprintId } from '../services/projectBlueprints';
import { NewProjectModal } from './Header/NewProjectModal';
import { ManagementHeader } from './Header/ManagementHeader';
import { WorkspaceHeader } from './Header/WorkspaceHeader';

interface HeaderProps {
  project?: DiscoveryProject | null;
  projects: DiscoveryProject[];
  activeView?: AppView;
  onNavigate?: (view: AppView) => void;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (name: string, description: string, blueprintId?: ProjectBlueprintId) => void;
  onOpenSettings: () => void;
  onGoHome?: () => void;
  isRecording: boolean;
  recordingDuration: number;
}

export const Header: React.FC<HeaderProps> = ({
  project,
  projects,
  activeView,
  onNavigate,
  onSelectProject,
  onCreateProject,
  onOpenSettings,
  onGoHome,
  isRecording,
  recordingDuration
}) => {
  const [showNewProjModal, setShowNewProjModal] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [newProjBlueprint, setNewProjBlueprint] = useState<ProjectBlueprintId>('blank');
  const [showExportMenu, setShowExportMenu] = useState(false);

  // MODO 1: PÁGINA DE GESTÃO DE PROJETOS (Portal do Workspace)
  const isManagementMode = activeView === 'projects' || !project;

  if (isManagementMode) {
    return (
      <>
        <ManagementHeader
          projects={projects}
          onOpenSettings={onOpenSettings}
          onNewProject={() => setShowNewProjModal(true)}
        />
        {showNewProjModal && (
          <NewProjectModal
            name={newProjName}
            description={newProjDesc}
            blueprint={newProjBlueprint}
            onNameChange={setNewProjName}
            onDescriptionChange={setNewProjDesc}
            onBlueprintChange={setNewProjBlueprint}
            onClose={() => setShowNewProjModal(false)}
            onCreate={onCreateProject}
          />
        )}
      </>
    );
  }

  // MODO 2: ÁREA DE TRABALHO DO PROJETO SELECIONADO
  return (
    <>
      <WorkspaceHeader
        project={project}
        projects={projects}
        onNavigate={onNavigate}
        onGoHome={onGoHome}
        onSelectProject={onSelectProject}
        onOpenSettings={onOpenSettings}
        onNewProject={() => setShowNewProjModal(true)}
        isRecording={isRecording}
        recordingDuration={recordingDuration}
        showExportMenu={showExportMenu}
        onToggleExportMenu={() => setShowExportMenu(!showExportMenu)}
        onCloseExportMenu={() => setShowExportMenu(false)}
      />
      {showNewProjModal && (
        <NewProjectModal
          name={newProjName}
          description={newProjDesc}
          blueprint={newProjBlueprint}
          onNameChange={setNewProjName}
          onDescriptionChange={setNewProjDesc}
          onBlueprintChange={setNewProjBlueprint}
          onClose={() => setShowNewProjModal(false)}
          onCreate={onCreateProject}
        />
      )}
    </>
  );
};
