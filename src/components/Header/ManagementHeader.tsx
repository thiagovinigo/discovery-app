import React from 'react';
import { Brain, FolderOpen, Plus, Settings } from 'lucide-react';
import type { DiscoveryProject } from '../../types/discovery';

interface ManagementHeaderProps {
  projects: DiscoveryProject[];
  onOpenSettings: () => void;
  onNewProject: () => void;
}

export const ManagementHeader: React.FC<ManagementHeaderProps> = ({
  projects,
  onOpenSettings,
  onNewProject
}) => {
  return (
    <header
      className="header-container glass-panel"
      style={{
        margin: '16px 24px 16px 24px',
        padding: '16px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        zIndex: 50
      }}
    >
      {/* Brand & Portal Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{
          width: '42px',
          height: '42px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, #6366f1, #06b6d4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 0 18px rgba(99, 102, 241, 0.4)'
        }}>
          <Brain className="animate-brain" size={24} color="#ffffff" />
        </div>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '-0.02em', background: 'linear-gradient(90deg, #ffffff, #94a3b8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', margin: 0 }}>
              Discovery ao Done
            </h1>
            <span className="badge badge-primary" style={{ fontSize: '0.68rem', padding: '2px 8px', fontWeight: 700 }}>
              Portal de Gestão de Projetos
            </span>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
            Crie, gerencie ou selecione um projeto abaixo para abrir a área de trabalho com IA
          </p>
        </div>
      </div>

      {/* Management Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(255, 255, 255, 0.05)', padding: '6px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', fontSize: '0.8rem', color: 'var(--text-dim)' }}>
          <FolderOpen size={15} color="var(--accent-cyan)" />
          <span><strong>{projects.length}</strong> {projects.length === 1 ? 'projeto cadastrado' : 'projetos cadastrados'}</span>
        </div>

        <button
          id="btn-header-new-project"
          onClick={onNewProject}
          className="btn btn-primary"
          style={{
            fontSize: '0.85rem',
            gap: '8px',
            padding: '8px 16px',
            background: 'linear-gradient(135deg, #6366f1, #06b6d4)',
            boxShadow: '0 0 16px rgba(6, 182, 212, 0.35)',
            fontWeight: 700
          }}
        >
          <Plus size={16} />
          <span>Novo Projeto</span>
        </button>

        <button
          onClick={onOpenSettings}
          className="btn btn-secondary"
          style={{ padding: '8px 12px' }}
          title="Configurações da Chave de API Gemini"
        >
          <Settings size={16} />
        </button>
      </div>
    </header>
  );
};
