import React from 'react';
import { Plus, Download, Settings, ArrowLeft } from 'lucide-react';
import type { DiscoveryProject } from '../../types/discovery';
import type { AppView } from '../Sidebar';
import { ExportMenu } from './ExportMenu';

interface WorkspaceHeaderProps {
  project: DiscoveryProject;
  projects: DiscoveryProject[];
  onNavigate?: (view: AppView) => void;
  onGoHome?: () => void;
  onSelectProject: (projectId: string) => void;
  onOpenSettings: () => void;
  onNewProject: () => void;
  isRecording: boolean;
  recordingDuration: number;
  showExportMenu: boolean;
  onToggleExportMenu: () => void;
  onCloseExportMenu: () => void;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  project,
  projects,
  onNavigate,
  onGoHome,
  onSelectProject,
  onOpenSettings,
  onNewProject,
  isRecording,
  recordingDuration,
  showExportMenu,
  onToggleExportMenu,
  onCloseExportMenu
}) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <header
      className="header-container glass-panel"
      style={{
        margin: '16px 20px 10px 20px',
        padding: '12px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        zIndex: 50
      }}
    >
      {/* Top Row: Back to Projects, Active Project Name & Quick Tools */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        {/* Left: Back button + Breadcrumb + Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <button
            id="header-btn-back-to-projects"
            onClick={() => onNavigate ? onNavigate('projects') : onGoHome && onGoHome()}
            className="btn btn-secondary"
            style={{
              padding: '7px 14px',
              fontSize: '0.82rem',
              gap: '8px',
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.18), rgba(6, 182, 212, 0.18))',
              border: '1px solid rgba(99, 102, 241, 0.45)',
              color: '#c7d2fe',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)'
            }}
            title="Sair da área de trabalho deste projeto e voltar para o Portal de Gestão de Projetos"
          >
            <ArrowLeft size={15} />
            <span>← Gestão de Projetos</span>
          </button>

          <div style={{ height: '22px', width: '1px', background: 'var(--border-subtle)' }} />

          {/* Breadcrumb & Project Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Projeto:
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <select
                id="header-select-active-project"
                value={project.id}
                onChange={(e) => onSelectProject(e.target.value)}
                style={{
                  background: 'rgba(30, 41, 59, 0.95)',
                  color: '#ffffff',
                  border: '1px solid rgba(6, 182, 212, 0.4)',
                  borderRadius: '8px',
                  padding: '5px 12px',
                  fontSize: '0.86rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  outline: 'none',
                  maxWidth: '260px'
                }}
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Status Badge */}
          {isRecording ? (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(244, 63, 94, 0.15)',
              border: '1px solid rgba(244, 63, 94, 0.4)',
              padding: '5px 12px',
              borderRadius: '999px',
              color: '#fda4af',
              fontSize: '0.75rem',
              fontWeight: 700
            }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f43f5e' }} className="animate-pulse-glow" />
              <span>ESCUTANDO AO VIVO: {formatTime(recordingDuration)}</span>
            </div>
          ) : (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              padding: '4px 10px',
              borderRadius: '999px',
              color: '#6ee7b7',
              fontSize: '0.74rem',
              fontWeight: 600
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
              <span>SALA PRONTA</span>
            </div>
          )}
        </div>

        {/* Right: Quick Tools Shortcuts */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', position: 'relative' }}>
          <button
            id="btn-header-new-project-in-workspace"
            onClick={onNewProject}
            className="btn btn-secondary"
            style={{ fontSize: '0.78rem', gap: '5px' }}
            title="Criar novo projeto"
          >
            <Plus size={14} />
            <span>Novo Projeto</span>
          </button>

          <button
            onClick={onToggleExportMenu}
            className="btn btn-secondary"
            style={{ fontSize: '0.78rem', padding: '6px 10px' }}
          >
            <Download size={14} />
            Exportar
          </button>

          {showExportMenu && <ExportMenu project={project} onClose={onCloseExportMenu} onNavigate={onNavigate} />}

          <button
            onClick={onOpenSettings}
            className="btn btn-secondary"
            style={{ padding: '6px 10px' }}
            title="Configurações da Chave de API Gemini"
          >
            <Settings size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};
