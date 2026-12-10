import React from 'react';
import { RotateCw, FileCode, Check, Copy } from 'lucide-react';
import { ExampleResultNotice } from '../ExampleResultNotice';

interface SynthesizerPanelProps {
  rawNotes: string;
  onRawNotesChange: (value: string) => void;
  isSynthesizing: boolean;
  result: string | null;
  isExampleResult: boolean;
  copiedKey: string | null;
  onCopyText: (key: string, text: string) => void;
  onRunSynthesizer: () => void;
}

export const SynthesizerPanel: React.FC<SynthesizerPanelProps> = ({
  rawNotes,
  onRawNotesChange,
  isSynthesizing,
  result,
  isExampleResult,
  copiedKey,
  onCopyText,
  onRunSynthesizer
}) => {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', height: '100%' }}>
      <div className="glass-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 700 }}>Anotações ou Transcrição Bruta da Entrevista</h3>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Cole relatos de clientes, notas de reunião ou transcripts. O Agente sintetizará Jobs To Be Done (JTBD), Dores Críticas e Oportunidades.
        </p>
        <textarea
          rows={7}
          value={rawNotes}
          onChange={(e) => onRawNotesChange(e.target.value)}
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
          onClick={onRunSynthesizer}
          disabled={isSynthesizing}
          className="btn btn-primary"
          style={{ gap: '6px', alignSelf: 'flex-start' }}
        >
          {isSynthesizing ? <RotateCw className="animate-spin" size={15} /> : <FileCode size={15} />}
          {isSynthesizing ? 'Sintetizando Insights...' : 'Sintetizar JTBD & Dores'}
        </button>
      </div>

      <div className="glass-card" style={{ padding: '16px', overflowY: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#38bdf8' }}>
            Síntese de Discovery & Oportunidades
          </h3>
          {result && (
            <button
              onClick={() => onCopyText('synthesizer', result)}
              className="btn btn-secondary"
              style={{ padding: '3px 8px', fontSize: '0.7rem', gap: '4px' }}
            >
              {copiedKey === 'synthesizer' ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
              {copiedKey === 'synthesizer' ? 'Copiado!' : 'Copiar'}
            </button>
          )}
        </div>
        {result && isExampleResult && <ExampleResultNotice />}
        {result ? (
          <div style={{ fontSize: '0.82rem', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
            {result}
          </div>
        ) : (
          <div style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '60px 0' }}>
            Aguardando envio das anotações de entrevista para sintetizar...
          </div>
        )}
      </div>
    </div>
  );
};
