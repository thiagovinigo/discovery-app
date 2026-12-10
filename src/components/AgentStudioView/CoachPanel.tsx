import React from 'react';
import { RotateCw, Sparkles, Check, Copy } from 'lucide-react';
import { ExampleResultNotice } from '../ExampleResultNotice';

interface CoachPanelProps {
  teamProblem: string;
  onTeamProblemChange: (value: string) => void;
  isPrescribing: boolean;
  prescription: string | null;
  isExampleResult: boolean;
  copiedKey: string | null;
  onCopyText: (key: string, text: string) => void;
  onRunCoach: () => void;
}

export const CoachPanel: React.FC<CoachPanelProps> = ({
  teamProblem,
  onTeamProblemChange,
  isPrescribing,
  prescription,
  isExampleResult,
  copiedKey,
  onCopyText,
  onRunCoach
}) => {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', height: '100%' }}>
      <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Descreva o Desafio da Equipe ou Projeto</h3>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          O Agente Agile Coach consulta o acervo e prescreve o método exato com dinâmica e plano de ação.
        </p>
        <textarea
          rows={6}
          value={teamProblem}
          onChange={(e) => onTeamProblemChange(e.target.value)}
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: '8px',
            border: '1px solid var(--border-subtle)',
            background: 'rgba(15, 23, 42, 0.9)',
            color: 'white',
            fontSize: '0.85rem',
            resize: 'none'
          }}
        />
        <button
          onClick={onRunCoach}
          disabled={isPrescribing}
          className="btn btn-primary"
          style={{ gap: '6px', alignSelf: 'flex-start' }}
        >
          {isPrescribing ? <RotateCw className="animate-spin" size={15} /> : <Sparkles size={15} />}
          {isPrescribing ? 'Diagnosticando...' : 'Diagnosticar e Prescrever Método'}
        </button>
      </div>

      <div className="glass-card" style={{ padding: '16px', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#6ee7b7' }}>
            Prescrição do Agile Coach AI
          </h3>
          {prescription && (
            <button
              onClick={() => onCopyText('coach', prescription)}
              className="btn btn-secondary"
              style={{ padding: '3px 8px', fontSize: '0.7rem', gap: '4px' }}
            >
              {copiedKey === 'coach' ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
              {copiedKey === 'coach' ? 'Copiado!' : 'Copiar'}
            </button>
          )}
        </div>
        {prescription && isExampleResult && <ExampleResultNotice />}
        {prescription ? (
          <div style={{ fontSize: '0.82rem', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
            {prescription}
          </div>
        ) : (
          <div style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '60px 0' }}>
            Aguardando envio do desafio para gerar recomendação...
          </div>
        )}
      </div>
    </div>
  );
};
