import React from 'react';
import { Radio, Sparkles, Layers, Bot, Share2, Scissors } from 'lucide-react';

interface OnboardingGuideProps {
  projectName: string;
  epicsCount: number;
  isGenerating: boolean;
  onNavigateToLiveRoom?: () => void;
  onGenerate: () => void;
  onExploreEpics: () => void;
  onOpenExport: (tab: 'jira' | 'github' | 'linear') => void;
  onNavigateToRefine?: () => void;
  onNavigateToDocumentation?: () => void;
}

export const OnboardingGuide: React.FC<OnboardingGuideProps> = ({
  projectName,
  epicsCount,
  isGenerating,
  onNavigateToLiveRoom,
  onGenerate,
  onExploreEpics,
  onOpenExport,
  onNavigateToRefine,
  onNavigateToDocumentation
}) => {
  return (
    <div style={{
      background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.75), rgba(15, 23, 42, 0.9))',
      border: '1px solid rgba(99, 102, 241, 0.35)',
      borderRadius: '12px',
      padding: '16px 20px',
      marginBottom: '16px',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem' }}>
            🧭
          </div>
          <div>
            <h3 style={{ fontSize: '0.98rem', fontWeight: 800, color: 'white', margin: 0 }}>
              Como Iniciar e Alimentar o Backlog de <span style={{ color: '#a5b4fc' }}>{projectName}</span>
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
              Três caminhos integrados para transformar descobertas em histórias entregáveis com padrão INVEST & BDD:
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="badge badge-purple" style={{ fontSize: '0.72rem' }}>Etapa 3 de 5 da Jornada</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
        {/* Card 1: Pelas Gravações */}
        <div style={{
          background: 'rgba(99, 102, 241, 0.08)',
          border: '1px solid rgba(99, 102, 241, 0.25)',
          borderRadius: '10px',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '8px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <span style={{ fontSize: '1rem' }}>🎙️</span>
              <strong style={{ fontSize: '0.85rem', color: '#c7d2fe' }}>Caminho 1: Das Gravações com IA</strong>
              <span className="badge badge-emerald" style={{ fontSize: '0.62rem' }}>Recomendado</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', lineHeight: 1.4, margin: 0 }}>
              Grave a entrevista do usuário com microfone ou importe áudio/texto. A IA extrai dores, quotes e gera os épicos e histórias automaticamente vinculados ao que o cliente disse.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
            {onNavigateToLiveRoom && (
              <button
                onClick={onNavigateToLiveRoom}
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '6px 10px', gap: '5px' }}
              >
                <Radio size={13} color="#f43f5e" />
                Ir para Gravações
              </button>
            )}
            <button
              onClick={onGenerate}
              disabled={isGenerating}
              className="btn btn-primary"
              style={{ fontSize: '0.75rem', padding: '6px 10px', gap: '5px' }}
            >
              <Sparkles size={13} />
              {isGenerating ? 'Gerando propostas…' : 'Gerar propostas para o backlog'}
            </button>
          </div>
        </div>

        {/* Card 2: Fatiamento SPIDR & BDD */}
        <div style={{
          background: 'rgba(6, 182, 212, 0.08)',
          border: '1px solid rgba(6, 182, 212, 0.25)',
          borderRadius: '10px',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '8px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <span style={{ fontSize: '1rem' }}>🔪</span>
              <strong style={{ fontSize: '0.85rem', color: '#a5f3fc' }}>Caminho 2: Fatiar Épicos (SPIDR)</strong>
              <span className="badge badge-cyan" style={{ fontSize: '0.62rem' }}>INVEST & BDD</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', lineHeight: 1.4, margin: 0 }}>
              Quebre requisitos complexos em histórias finas usando o método SPIDR (Paths, Rules, Data). Cada história inclui cenários Given/When/Then e checklist DoR/DoD calibrado.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
            <button
              onClick={onExploreEpics}
              className="btn btn-secondary"
              style={{ fontSize: '0.75rem', padding: '6px 10px', gap: '5px', color: '#67e8f9' }}
            >
              <Layers size={13} />
              Explorar Épicos ({epicsCount})
            </button>
            {/* O fatiamento SPIDR vive só no `refine` (E6.2): daqui, só um atalho para lá */}
            {onNavigateToRefine && (
              <button
                onClick={onNavigateToRefine}
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '6px 10px', gap: '5px', color: '#67e8f9' }}
              >
                <Scissors size={13} />
                Ir para o Fatiador (SPIDR)
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Converter para IA (SPEC.md) & Git */}
        <div style={{
          background: 'rgba(16, 185, 129, 0.08)',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          borderRadius: '10px',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '8px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <span style={{ fontSize: '1rem' }}>🤖</span>
              <strong style={{ fontSize: '0.85rem', color: '#6ee7b7' }}>Caminho 3: Enviar para IA & Git</strong>
              <span className="badge badge-emerald" style={{ fontSize: '0.62rem' }}>Executável</span>
            </div>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-dim)', lineHeight: 1.4, margin: 0 }}>
              Converta o backlog em PRD.md canônico e SPEC.md com contratos de API, schemas e regras para a IA codificar, ou faça push para Jira / GitHub / Linear.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
            {/* PRD e SPEC.md vivem só na tela de documentação (E6.2): daqui, só um atalho para lá */}
            {onNavigateToDocumentation && (
              <button
                onClick={onNavigateToDocumentation}
                className="btn btn-secondary"
                style={{ fontSize: '0.75rem', padding: '6px 10px', gap: '5px', color: '#6ee7b7' }}
              >
                <Bot size={13} />
                Gerar SPEC & PRD
              </button>
            )}
            <button
              onClick={() => onOpenExport('jira')}
              className="btn btn-secondary"
              style={{ fontSize: '0.75rem', padding: '6px 10px', gap: '5px' }}
            >
              <Share2 size={13} />
              Push Delivery
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
