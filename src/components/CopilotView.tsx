import React, { useEffect, useState } from 'react';
import { MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';
import { POSpaceView } from './POSpaceView';
import { ProductAuditView } from './ProductAuditView';

export type CopilotTab = 'chat' | 'banca';

interface CopilotViewProps {
  project: DiscoveryProject;
  session?: MeetingSession;
}

/**
 * Hashes legados das telas fundidas (E6.3): `#/po_space` e `#/product_audit` continuam abrindo o
 * Copiloto, já na aba do papel correspondente. Qualquer outro hash abre o chat do PO.
 */
function copilotTabFromHash(hash: string): CopilotTab {
  return hash === '#/product_audit' ? 'banca' : 'chat';
}

/**
 * Copiloto (E6.3): o Espaço do PO e a Banca Validadora fundidos numa só tela, com papéis claros.
 * - Chat do PO: o copiloto conversa com o contexto do projeto (reuniões, anotações, stakeholders,
 *   backlog e PRD) e ajuda a preparar o trabalho — inclui os Agentes do PO.
 * - Banca Validadora: 5 especialistas (PM, PO, Produto, UX, UI) avaliam o produto e apontam gaps.
 * Nada foi removido: as duas telas vivem aqui como abas, com os mesmos dados e as mesmas ações.
 */
export const CopilotView: React.FC<CopilotViewProps> = ({ project, session }) => {
  const [activeTab, setActiveTab] = useState<CopilotTab>(() => copilotTabFromHash(window.location.hash));

  // Um link antigo (`#/product_audit`) troca a aba mesmo com o Copiloto já aberto.
  useEffect(() => {
    const onHashChange = () => setActiveTab(copilotTabFromHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="glass-panel" style={{ padding: '20px 24px' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={20} color="var(--primary)" />
          Copiloto
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', marginTop: '4px' }}>
          Dois papéis, uma só tela: no <strong>Chat do PO</strong> o copiloto conversa com o contexto do projeto e
          ajuda a preparar o trabalho; na <strong>Banca Validadora</strong> cinco especialistas avaliam o produto e
          apontam gaps.
        </p>

        <div style={{ display: 'flex', gap: '8px', marginTop: '14px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setActiveTab('chat')}
            className="btn btn-secondary"
            style={{
              fontSize: '0.8rem',
              gap: '6px',
              background: activeTab === 'chat' ? 'rgba(99, 102, 241, 0.25)' : undefined,
              borderColor: activeTab === 'chat' ? 'var(--primary)' : undefined,
              color: activeTab === 'chat' ? '#c4b5fd' : undefined
            }}
          >
            <MessageCircle size={14} /> Chat do PO — Copiloto
          </button>

          <button
            onClick={() => setActiveTab('banca')}
            className="btn btn-secondary"
            style={{
              fontSize: '0.8rem',
              gap: '6px',
              background: activeTab === 'banca' ? 'rgba(236, 72, 153, 0.25)' : undefined,
              borderColor: activeTab === 'banca' ? '#ec4899' : undefined,
              color: activeTab === 'banca' ? '#f9a8d4' : undefined
            }}
          >
            <ShieldCheck size={14} /> Banca Validadora — 5 especialistas
          </button>
        </div>
      </div>

      {activeTab === 'chat' && <POSpaceView project={project} session={session} />}

      {activeTab === 'banca' && <ProductAuditView project={project} session={session} />}
    </div>
  );
};
