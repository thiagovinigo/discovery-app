import React from 'react';
import type { DiscoveryProject } from '../../types/discovery';
import {
  Bot,
  X,
  FileSpreadsheet,
  GitBranch,
  Rocket,
  Copy,
  Check
} from 'lucide-react';
import { exportService } from '../../services/exportService';
import { ExportPreview, type ExportTab } from './ExportPreview';

interface ExportModalProps {
  project: DiscoveryProject;
  storyCount: number;
  activeTab: ExportTab;
  onTabChange: (tab: ExportTab) => void;
  onClose: () => void;
  copied: boolean;
  onCopy: (text: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  storyCount,
  activeTab,
  onTabChange,
  onClose,
  copied,
  onCopy
}) => {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1200,
        padding: '20px'
      }}
      onClick={() => onClose()}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '750px',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '24px',
          borderRadius: '16px',
          border: '1px solid rgba(99, 102, 241, 0.35)',
          boxShadow: '0 20px 40px rgba(0,0,0,0.6)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(6, 182, 212, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={18} color="var(--accent-cyan)" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800 }}>Push Delivery — Exportar Backlog</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Exporte o backlog para Jira, GitHub Issues ou Linear. PRD e SPEC.md vivem na tela PRD Vivo &amp; SPEC.md.
              </p>
            </div>
          </div>

          <button onClick={() => onClose()} className="btn btn-ghost" style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        {/* Modal Tabs */}
        <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <button
            onClick={() => onTabChange('jira')}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              fontWeight: 700,
              background: activeTab === 'jira' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeTab === 'jira' ? '#a5b4fc' : 'var(--text-muted)',
              border: activeTab === 'jira' ? '1px solid rgba(99, 102, 241, 0.3)' : '1px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <FileSpreadsheet size={14} />
            Jira Cloud
          </button>

          <button
            onClick={() => onTabChange('github')}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              fontWeight: 700,
              background: activeTab === 'github' ? 'rgba(16, 185, 129, 0.25)' : 'transparent',
              color: activeTab === 'github' ? '#6ee7b7' : 'var(--text-muted)',
              border: activeTab === 'github' ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <GitBranch size={14} />
            GitHub Issues
          </button>

          <button
            onClick={() => onTabChange('linear')}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              fontWeight: 700,
              background: activeTab === 'linear' ? 'rgba(236, 72, 153, 0.25)' : 'transparent',
              color: activeTab === 'linear' ? '#f472b6' : 'var(--text-muted)',
              border: activeTab === 'linear' ? '1px solid rgba(236, 72, 153, 0.4)' : '1px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Rocket size={14} />
            Linear
          </button>
        </div>

        <ExportPreview activeTab={activeTab} project={project} />

        {/* Modal Actions */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
            {storyCount} histórias e tasks mapeadas no backlog
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {activeTab === 'jira' && (
              <button
                onClick={() => {
                  const csv = exportService.exportToJiraCsv(project);
                  exportService.downloadFile(csv, `${project.name.toLowerCase().replace(/\s+/g, '-')}-jira-backlog.csv`, 'text/csv');
                }}
                className="btn btn-secondary"
                style={{ fontSize: '0.82rem', gap: '6px' }}
              >
                <FileSpreadsheet size={14} /> Baixar Jira CSV
              </button>
            )}

            <button
              onClick={() => {
                if (activeTab === 'jira') {
                  onCopy(exportService.exportToJiraJson(project));
                } else if (activeTab === 'github') {
                  const text = exportService.exportToGitHubIssues(project).map(i => `### ${i.title}\nLabels: ${i.labels.join(', ')}\n\n${i.body}`).join('\n\n---\n\n');
                  onCopy(text);
                } else {
                  onCopy(exportService.exportToLinear(project));
                }
              }}
              className="btn btn-primary"
              style={{ fontSize: '0.82rem', gap: '6px' }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copiado para Área de Transferência!' : 'Copiar Payload Completo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
