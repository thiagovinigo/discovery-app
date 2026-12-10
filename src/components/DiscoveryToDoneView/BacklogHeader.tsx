import React from 'react';
import { Zap, Bot, Share2, Sparkles } from 'lucide-react';

interface BacklogHeaderProps {
  isGenerating: boolean;
  onGenerate: () => void;
  onOpenExport: (tab: 'jira' | 'github' | 'linear') => void;
  onNavigateToDocumentation?: () => void;
}

export const BacklogHeader: React.FC<BacklogHeaderProps> = ({
  isGenerating,
  onGenerate,
  onOpenExport,
  onNavigateToDocumentation
}) => {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px', flexWrap: 'wrap', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'linear-gradient(135deg, #6366f1, #10b981)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Zap size={20} color="#ffffff" />
        </div>
        <div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Discovery ao Done Engine</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Transformação direta de evidências de entrevistas em OKRs, Épicos, Stories (INVEST) e Tasks
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        {/* Botão PRD & SPEC: a exportação vive só na tela de documentação (E6.2) */}
        {onNavigateToDocumentation && (
          <button
            onClick={onNavigateToDocumentation}
            className="btn btn-secondary"
            style={{ fontSize: '0.82rem', gap: '8px', border: '1px solid rgba(6, 182, 212, 0.4)', background: 'rgba(6, 182, 212, 0.15)', color: '#67e8f9' }}
            title="Ver e baixar PRD.md e SPEC.md na tela de documentação"
          >
            <Bot size={15} />
            Ver PRD & SPEC.md
          </button>
        )}

        {/* Botão Exportar / Push */}
        <button
          onClick={() => onOpenExport('jira')}
          className="btn btn-secondary"
          style={{ fontSize: '0.82rem', gap: '8px' }}
          title="Exportar para Jira, Linear ou GitHub Issues"
        >
          <Share2 size={15} color="var(--accent-cyan)" />
          Push Delivery (Jira/GitHub/Linear)
        </button>

        <button
          onClick={onGenerate}
          disabled={isGenerating}
          className="btn btn-primary"
          style={{ fontSize: '0.82rem', gap: '8px' }}
          title="Gera propostas a partir das reuniões para você revisar antes de entrar no backlog"
        >
          <Sparkles size={16} />
          {isGenerating ? 'Gerando propostas…' : 'Gerar propostas para o backlog'}
        </button>
      </div>
    </div>
  );
};
