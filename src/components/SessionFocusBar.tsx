import React, { useState } from 'react';
import { Crosshair } from 'lucide-react';

interface SessionFocusBarProps {
  /** Foco salvo na sessão ("o que queremos resolver agora"); vazio quando a sessão ainda não tem foco. */
  focus?: string;
  /** Salva o foco (texto aparado; vazio limpa o foco). */
  onChangeFocus: (focus: string) => void;
  /** Propõe perguntas novas sobre o foco atual, sem apagar as anteriores. */
  onProposeFocusQuestions: () => void;
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  minWidth: '220px',
  padding: '8px 10px',
  borderRadius: '6px',
  border: '1px solid var(--border-subtle)',
  background: 'rgba(15, 23, 42, 0.9)',
  color: 'var(--text-main)',
  fontSize: '0.82rem'
};

/** Foco da sessão na Sala ao Vivo (E7.3): editar o foco muda as próximas perguntas, sem apagar as anteriores. */
export const SessionFocusBar: React.FC<SessionFocusBarProps> = ({ focus, onChangeFocus, onProposeFocusQuestions }) => {
  // O pai remonta este componente quando o foco salvo muda (key com o foco), então o estado local nasce do foco atual.
  const [value, setValue] = useState(focus ?? '');

  const saved = (focus ?? '').trim();
  const dirty = value.trim() !== saved;

  return (
    <div className="glass-panel" style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <label htmlFor="session-focus" style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700 }}>
        <Crosshair size={14} color="var(--primary)" /> Foco da sessão
      </label>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <input
          id="session-focus"
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder="O que queremos resolver agora? (ex.: decidir o prazo do fechamento)"
          style={inputStyle}
        />
        <button type="button" className="btn btn-secondary" disabled={!dirty} onClick={() => onChangeFocus(value.trim())}>
          Salvar foco
        </button>
        <button type="button" className="btn btn-primary" disabled={!saved} onClick={onProposeFocusQuestions}>
          Propor novas perguntas
        </button>
      </div>
      <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
        {saved
          ? `Foco atual: "${saved}". As próximas perguntas e a análise seguem esse foco.`
          : 'Sem foco definido: as perguntas seguem o tipo da conversa. Defina um foco para direcionar a sala.'}
      </span>
    </div>
  );
};
