import React from 'react';
import { GitBranch, FileCode, Sparkles } from 'lucide-react';

// E6.2: o Studio mantém só os agentes que não duplicam outras telas (crawler de GitHub e os dois
// agentes especialistas). SPIDR vive no `refine`, Jira no backlog e SPEC.md na documentação.
export type AgentStudioTab = 'crawler' | 'synthesizer' | 'coach';

interface AgentDirectoryProps {
  activeTab: AgentStudioTab;
  onSelectTab: (tab: AgentStudioTab) => void;
}

export const AgentDirectory: React.FC<AgentDirectoryProps> = ({ activeTab, onSelectTab }) => {
  return (
    <div style={{
      background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.6), rgba(15, 23, 42, 0.8))',
      border: '1px solid rgba(255, 255, 255, 0.08)',
      borderRadius: '12px',
      padding: '14px',
      marginBottom: '16px'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          🧭 Diretório de Agentes Especialistas • Clique para Ativar
        </span>
        <span style={{ fontSize: '0.72rem', color: '#67e8f9' }}>
          Selecione qualquer agente para ver seus inputs, execuções e outputs
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
        {/* Card 1: Material Git */}
        <button
          id="agent-card-crawler"
          onClick={() => onSelectTab('crawler')}
          style={{
            textAlign: 'left',
            padding: '10px 12px',
            borderRadius: '8px',
            border: activeTab === 'crawler' ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)',
            background: activeTab === 'crawler' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.03)',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <GitBranch size={15} color="#10b981" />
            <strong style={{ fontSize: '0.82rem', color: activeTab === 'crawler' ? '#6ee7b7' : 'white' }}>1. Material do Git</strong>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', margin: 0, lineHeight: 1.3 }}>
            Crawl de repositórios, playbooks markdown e schemas
          </p>
        </button>

        {/* Card 2: Discovery Synthesizer */}
        <button
          id="agent-card-synthesizer"
          onClick={() => onSelectTab('synthesizer')}
          style={{
            textAlign: 'left',
            padding: '10px 12px',
            borderRadius: '8px',
            border: activeTab === 'synthesizer' ? '1px solid #06b6d4' : '1px solid rgba(255, 255, 255, 0.08)',
            background: activeTab === 'synthesizer' ? 'rgba(6, 182, 212, 0.15)' : 'rgba(255, 255, 255, 0.03)',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <FileCode size={15} color="#06b6d4" />
            <strong style={{ fontSize: '0.82rem', color: activeTab === 'synthesizer' ? '#67e8f9' : 'white' }}>2. Discovery (JTBD)</strong>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', margin: 0, lineHeight: 1.3 }}>
            Sintetiza falas em dores, jobs e hipóteses falsificáveis
          </p>
        </button>

        {/* Card 3: Agile Coach */}
        <button
          id="agent-card-coach"
          onClick={() => onSelectTab('coach')}
          style={{
            textAlign: 'left',
            padding: '10px 12px',
            borderRadius: '8px',
            border: activeTab === 'coach' ? '1px solid #8b5cf6' : '1px solid rgba(255, 255, 255, 0.08)',
            background: activeTab === 'coach' ? 'rgba(139, 92, 246, 0.15)' : 'rgba(255, 255, 255, 0.03)',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
            <Sparkles size={15} color="#8b5cf6" />
            <strong style={{ fontSize: '0.82rem', color: activeTab === 'coach' ? '#c4b5fd' : 'white' }}>3. Agile Coach</strong>
          </div>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', margin: 0, lineHeight: 1.3 }}>
            Diagnóstico de silos, WIP limits e prescrição de rituais
          </p>
        </button>
      </div>
    </div>
  );
};
