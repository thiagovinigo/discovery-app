import React from 'react';
import type { DiscoveryProject } from '../../types/discovery';
import { exportService } from '../../services/exportService';

export type ExportTab = 'jira' | 'github' | 'linear';

interface ExportPreviewProps {
  activeTab: ExportTab;
  project: DiscoveryProject;
}

export const ExportPreview: React.FC<ExportPreviewProps> = ({
  activeTab,
  project
}) => {
  return (
    <div style={{ flex: 1, overflowY: 'auto', marginBottom: '16px' }}>
      {activeTab === 'jira' && (
        <div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
            O arquivo gerado é compatível com o <strong>Jira External System Import</strong> (CSV padrão Atlassian com Épicos, Stories, Sub-tasks e Critérios de Aceite).
          </p>
          <pre style={{ maxHeight: '280px', overflowY: 'auto', padding: '12px', background: 'rgba(0,0,0,0.5)', borderRadius: '8px', fontSize: '0.72rem', fontFamily: 'JetBrains Mono', color: '#a5b4fc', whiteSpace: 'pre-wrap' }}>
            {exportService.exportToJiraCsv(project)}
          </pre>
        </div>
      )}

      {activeTab === 'github' && (
        <div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
            Estrutura pronta para criar issues no GitHub com labels, checkboxes de DoR/DoD e critérios de aceite.
          </p>
          <pre style={{ maxHeight: '280px', overflowY: 'auto', padding: '12px', background: 'rgba(0,0,0,0.5)', borderRadius: '8px', fontSize: '0.72rem', fontFamily: 'JetBrains Mono', color: '#6ee7b7', whiteSpace: 'pre-wrap' }}>
            {exportService.exportToGitHubIssues(project).map(i => `### ${i.title}\nLabels: ${i.labels.join(', ')}\n\n${i.body}`).join('\n\n---\n\n')}
          </pre>
        </div>
      )}

      {activeTab === 'linear' && (
        <div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
            Formato de importação direta para o Linear com estimativas em Story Points e citações de discovery.
          </p>
          <pre style={{ maxHeight: '280px', overflowY: 'auto', padding: '12px', background: 'rgba(0,0,0,0.5)', borderRadius: '8px', fontSize: '0.72rem', fontFamily: 'JetBrains Mono', color: '#f472b6', whiteSpace: 'pre-wrap' }}>
            {exportService.exportToLinear(project)}
          </pre>
        </div>
      )}
    </div>
  );
};
