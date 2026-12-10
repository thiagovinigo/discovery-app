import React, { useState } from 'react';
import { Loader2, MessageSquareText, Send, Undo2, X } from 'lucide-react';
import { applyChatEditWithAI, type ChatEditProposal } from '../services/prototypeChatService';
import { storageService } from '../services/storageService';
import type { DiscoveryProject, MeetingSession, PrototypeVersion } from '../types/discovery';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface PrototypeChatPanelProps {
  project: DiscoveryProject;
  session: MeetingSession;
  /** A versão atual (a última): é a base da proposta e a que o desfazer restaura. */
  currentVersion: PrototypeVersion;
  /** Aplica a proposta criando uma nova versão com origin 'chat' (o pai persiste). */
  onApplyProposal: (proposal: ChatEditProposal) => void;
  /** Desfazer = restaurar a versão anterior (mecanismo da Fase 1). */
  onRestoreVersion?: (versionNumber: number) => void;
}

/**
 * Chat para alterar o protótipo (Fase 3 — protótipo vivo). A mensagem gera uma PROPOSTA
 * (novas telas + novo HTML + resumo do diff); nada é aplicado em silêncio — o PO confirma
 * com "Aplicar alteração" ou descarta. Sem chave de IA, só edição estruturada offline.
 */
export const PrototypeChatPanel: React.FC<PrototypeChatPanelProps> = ({
  project,
  session,
  currentVersion,
  onApplyProposal,
  onRestoreVersion
}) => {
  const hasApiKey = storageService.getApiKey().trim() !== '';
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingProposal, setPendingProposal] = useState<ChatEditProposal | null>(null);
  const [previousVersion, setPreviousVersion] = useState<number | null>(null);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setPendingProposal(null);
    setPreviousVersion(null);
    setMessages(prev => [...prev, { role: 'user', text }]);
    try {
      const outcome = await applyChatEditWithAI(currentVersion, text, project, session);
      if (outcome.ok) {
        setPendingProposal(outcome.proposal);
        setMessages(prev => [
          ...prev,
          { role: 'assistant', text: 'Proposta pronta — confira as mudanças abaixo e clique em "Aplicar alteração".' }
        ]);
      } else {
        setMessages(prev => [...prev, { role: 'assistant', text: outcome.message }]);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleApply = () => {
    if (!pendingProposal) return;
    setPreviousVersion(currentVersion.version);
    onApplyProposal(pendingProposal);
    setPendingProposal(null);
    setMessages(prev => [...prev, { role: 'assistant', text: 'Alteração aplicada como nova versão.' }]);
  };

  const handleDiscard = () => {
    setPendingProposal(null);
    setMessages(prev => [...prev, { role: 'assistant', text: 'Proposta descartada — o protótipo não mudou.' }]);
  };

  const handleUndo = () => {
    if (previousVersion === null || !onRestoreVersion) return;
    onRestoreVersion(previousVersion);
    setPreviousVersion(null);
  };

  return (
    <section aria-label="Chat do protótipo" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.55)', border: '1px solid var(--border-subtle)' }}>
      <h4 style={{ margin: 0, fontSize: '0.85rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
        <MessageSquareText size={15} color="var(--primary)" /> Chat do protótipo
      </h4>
      {!hasApiKey && (
        <p style={{ margin: 0, fontSize: '0.74rem', color: '#fcd34d', lineHeight: 1.5 }}>
          Sem chave de IA: edição estruturada por regras locais. O chat consegue renomear telas, adicionar ou remover campos, trocar a ação principal, mover telas e adicionar telas novas (sem campos inventados).
        </p>
      )}

      {messages.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
          {messages.map((msg, idx) => (
            <div
              key={idx}
              style={{
                fontSize: '0.78rem',
                lineHeight: 1.5,
                padding: '7px 10px',
                borderRadius: '8px',
                background: msg.role === 'user' ? 'rgba(99, 102, 241, 0.18)' : 'rgba(255,255,255,0.04)',
                color: msg.role === 'user' ? '#e0e7ff' : 'var(--text-muted)',
                whiteSpace: 'pre-wrap'
              }}
            >
              <strong>{msg.role === 'user' ? 'Você: ' : 'Assistente: '}</strong>
              {msg.text}
            </div>
          ))}
        </div>
      )}

      {pendingProposal && (
        <div role="group" aria-label="Proposta de alteração do protótipo" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px', borderRadius: '8px', border: '1px solid rgba(99, 102, 241, 0.45)', background: 'rgba(99, 102, 241, 0.1)' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>
            Proposta de alteração{' '}
            <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>
              ({pendingProposal.source === 'ai' ? 'gerada com IA' : 'offline — regras locais'})
            </span>
          </div>
          <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.78rem', lineHeight: 1.6, color: 'var(--text-muted)' }}>
            {pendingProposal.summary.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
          {pendingProposal.notice && (
            <p style={{ margin: 0, fontSize: '0.74rem', color: '#fcd34d', lineHeight: 1.5 }}>{pendingProposal.notice}</p>
          )}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={handleApply} style={{ fontSize: '0.74rem', padding: '5px 10px' }}>
              Aplicar alteração
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleDiscard} style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}>
              <X size={12} /> Descartar
            </button>
          </div>
        </div>
      )}

      {previousVersion !== null && onRestoreVersion && (
        <div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleUndo}
            style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
          >
            <Undo2 size={12} /> Desfazer (voltar para a v{previousVersion})
          </button>
        </div>
      )}

      <div style={{ display: 'flex', gap: '6px' }}>
        <input
          type="text"
          aria-label="Mensagem para o chat do protótipo"
          placeholder="Ex.: renomeie a tela Cadastro para Cadastro de fornecedor"
          value={input}
          disabled={busy}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') void handleSend();
          }}
          style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'rgba(15, 23, 42, 0.6)', color: 'var(--text)', fontSize: '0.8rem' }}
        />
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void handleSend()}
          disabled={busy || !input.trim()}
          style={{ fontSize: '0.78rem', padding: '8px 12px', gap: '5px' }}
        >
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
          {busy ? 'Pensando…' : 'Enviar'}
        </button>
      </div>
    </section>
  );
};
