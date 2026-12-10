import React from 'react';
import { Share2, FileText } from 'lucide-react';
import type { DiscoveryProject } from '../../types/discovery';
import { exportService } from '../../services/exportService';
import type { AppView } from '../Sidebar';

interface ExportMenuProps {
  project: DiscoveryProject;
  onClose: () => void;
  onNavigate?: (view: AppView) => void;
}

export const ExportMenu: React.FC<ExportMenuProps> = ({ project, onClose, onNavigate }) => {
  const handleExportMarkdown = () => {
    const md = exportService.exportToMarkdown(project);
    exportService.downloadFile(md, `${project.name.toLowerCase().replace(/\s+/g, '_')}_discovery.md`, 'text/markdown');
    onClose();
  };

  return (
    <div
      className="glass-panel animate-slide-down"
      style={{
        position: 'absolute',
        top: '44px',
        right: '70px',
        width: '230px',
        padding: '8px',
        zIndex: 100,
        boxShadow: '0 12px 30px rgba(0,0,0,0.5)'
      }}
    >
      {/* A exportação Jira vive só no backlog (E6.2): daqui, só um atalho para lá */}
      {onNavigate && (
        <button
          onClick={() => { onNavigate('backlog'); onClose(); }}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 12px',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-main)',
            fontSize: '0.82rem',
            borderRadius: '6px',
            cursor: 'pointer',
            textAlign: 'left'
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          <Share2 size={15} color="var(--accent-cyan)" />
          Exportar para Jira (no Backlog)
        </button>
      )}
      <button
        onClick={handleExportMarkdown}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 12px',
          background: 'transparent',
          border: 'none',
          color: 'var(--text-main)',
          fontSize: '0.82rem',
          borderRadius: '6px',
          cursor: 'pointer',
          textAlign: 'left'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.08)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        <FileText size={15} color="var(--primary)" />
        Relatório de Discovery (.md)
      </button>
    </div>
  );
};
