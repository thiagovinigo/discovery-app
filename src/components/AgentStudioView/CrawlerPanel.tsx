import React from 'react';
import { Play, RotateCw, Terminal } from 'lucide-react';
import type { CrawlerLogEntry } from '../../services/githubCrawlerService';

interface CrawlerPanelProps {
  repoUrl: string;
  onRepoUrlChange: (url: string) => void;
  isCrawling: boolean;
  crawlerLogs: CrawlerLogEntry[];
  crawlComplete: boolean;
  crawledStats: { files: number; practices: number } | null;
  onRunCrawler: () => void;
  onNavigateToKnowledgeHub?: () => void;
}

export const CrawlerPanel: React.FC<CrawlerPanelProps> = ({
  repoUrl,
  onRepoUrlChange,
  isCrawling,
  crawlerLogs,
  crawlComplete,
  crawledStats,
  onRunCrawler,
  onNavigateToKnowledgeHub
}) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '14px' }}>
      <div className="glass-card" style={{ padding: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Varredura Automática de Repositórios do GitHub</h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              O agente percorre todos os arquivos markdown, playbooks e frameworks do repositório e os indexa no seu Acervo Ágil.
            </p>
          </div>

          {crawledStats && (
            <div style={{ display: 'flex', gap: '8px' }}>
              <span className="badge badge-cyan">{crawledStats.files} arquivos lidos</span>
              <span className="badge badge-emerald">{crawledStats.practices} práticas indexadas</span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
          <input
            type="text"
            value={repoUrl}
            onChange={(e) => onRepoUrlChange(e.target.value)}
            placeholder="https://github.com/thiagovinigo/agile-coach-ai.git"
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid var(--border-subtle)',
              background: 'rgba(15, 23, 42, 0.9)',
              color: 'white',
              fontSize: '0.85rem'
            }}
          />
          <button
            onClick={onRunCrawler}
            disabled={isCrawling}
            className="btn btn-primary"
            style={{ gap: '6px', minWidth: '220px' }}
          >
            {isCrawling ? <RotateCw className="animate-spin" size={16} /> : <Play size={16} />}
            {isCrawling ? 'Agente Rastreando...' : 'Executar Varredura'}
          </button>
        </div>

        {/* Repositórios Rápidos e Material Local */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Repositórios de Exemplo:</span>
            <button
              onClick={() => onRepoUrlChange('https://github.com/thiagovinigo/agile-coach-ai.git')}
              className="btn btn-secondary"
              style={{ padding: '3px 8px', fontSize: '0.7rem', gap: '4px' }}
            >
              📦 agile-coach-ai (Oficial)
            </button>
            <button
              onClick={() => onRepoUrlChange('https://github.com/discovery-ao-done/financial-specs.git')}
              className="btn btn-secondary"
              style={{ padding: '3px 8px', fontSize: '0.7rem', gap: '4px' }}
            >
              💳 financial-specs
            </button>
            <button
              onClick={() => onRepoUrlChange('https://github.com/discovery-ao-done/product-playbooks.git')}
              className="btn btn-secondary"
              style={{ padding: '3px 8px', fontSize: '0.7rem', gap: '4px' }}
            >
              📚 product-playbooks
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.72rem', color: '#6ee7b7' }}>📁 Materiais Disponíveis no Workspace:</span>
            <span className="badge badge-emerald" style={{ fontSize: '0.68rem' }}>PRD.md</span>
            <span className="badge badge-cyan" style={{ fontSize: '0.68rem' }}>SPEC.md</span>
          </div>
        </div>
      </div>

      {/* Terminal Log Console */}
      <div style={{
        flex: 1,
        background: '#070b14',
        borderRadius: '10px',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'JetBrains Mono',
        fontSize: '0.78rem',
        overflowY: 'auto'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '8px', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-dim)' }}>
            <Terminal size={14} />
            <span>LOG DE EXECUÇÃO DO AGENTE GITHUB CRAWLER</span>
          </div>
          {crawlComplete && onNavigateToKnowledgeHub && (
            <button
              onClick={onNavigateToKnowledgeHub}
              className="btn btn-secondary"
              style={{ padding: '3px 8px', fontSize: '0.7rem', gap: '4px' }}
            >
              Ver Práticas no Acervo ➔
            </button>
          )}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {crawlerLogs.length === 0 ? (
            <div style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '40px 0' }}>
              Clique em "Executar Varredura" para iniciar a leitura autônoma dos arquivos do GitHub...
            </div>
          ) : (
            crawlerLogs.map((log, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <span style={{ color: 'var(--text-dim)', flexShrink: 0 }}>[{log.timestamp}]</span>
                <span style={{
                  color: log.type === 'success' ? '#6ee7b7' : log.type === 'file' ? '#67e8f9' : '#e2e8f0'
                }}>
                  {log.message}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
