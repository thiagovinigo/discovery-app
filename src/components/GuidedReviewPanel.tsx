import React, { useState } from 'react';
import { CheckCircle, ClipboardCheck, MessageCircleQuestion, XCircle } from 'lucide-react';
import type { MeetingSession } from '../types/discovery';
import {
  buildGuidedReviewSteps,
  decisionFor,
  pendingGuidedReviewSteps,
  summarizeGuidedReview
} from '../services/guidedReviewService';
import type { GuidedReviewDecisionValue, GuidedReviewStepKind } from '../services/guidedReviewService';
import type { Proposal } from '../services/backlogProposals';

const KIND_LABEL: Record<GuidedReviewStepKind, string> = { pain: 'Dor', jtbd: 'Job', proposal: 'Proposta' };

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

interface GuidedReviewPanelProps {
  session: MeetingSession;
  /** Propostas do pacote de revisão desta reunião (E8.4); vazio quando ainda não há pacote. */
  proposals: Proposal[];
  onRecordDecision: (kind: GuidedReviewStepKind, itemId: string, decision: GuidedReviewDecisionValue) => void;
  /** Aplica as propostas aceitas na revisão (o motor do E8.2, com instantâneo para desfazer). */
  onApplyAccepted: (acceptedIds: string[]) => void;
  onGoToBacklog: () => void;
  onGenerateProposals: () => void;
  isGeneratingBacklog?: boolean;
  /** Fecha o painel sem apagar as decisões: dá para retomar depois. */
  onDismiss: () => void;
  /** Apaga as decisões da revisão para recomeçar do zero. */
  onRestart: () => void;
}

/**
 * Revisão guiada pós-entrevista (Fase 2): o copiloto pergunta item a item — dores e JTBDs da reunião para
 * confirmar ou contestar, propostas do pacote para aceitar ou rejeitar — e fecha com o resumo do que foi
 * confirmado, contestado e aceito. É a etapa humana entre o encerramento e o backlog: a revisão estática
 * (`BacklogReviewPanel`) continua existindo na tela de Backlog para quem prefere a lista.
 */
export const GuidedReviewPanel: React.FC<GuidedReviewPanelProps> = ({
  session,
  proposals,
  onRecordDecision,
  onApplyAccepted,
  onGoToBacklog,
  onGenerateProposals,
  isGeneratingBacklog = false,
  onDismiss,
  onRestart
}) => {
  /** Chaves dos passos decididos nesta abertura do painel, para o botão Voltar. */
  const [history, setHistory] = useState<string[]>([]);
  /** Passo que o PO voltou a ver para mudar a decisão; null segue o primeiro pendente. */
  const [backToKey, setBackToKey] = useState<string | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);

  const steps = buildGuidedReviewSteps(session, proposals);
  const pending = pendingGuidedReviewSteps(session, proposals);
  const summary = summarizeGuidedReview(session, steps);

  const currentStep = backToKey
    ? steps.find(s => s.key === backToKey) ?? pending[0]
    : pending[0];

  const decide = (decision: GuidedReviewDecisionValue) => {
    if (!currentStep) return;
    onRecordDecision(currentStep.kind, currentStep.itemId, decision);
    if (backToKey) {
      setBackToKey(null);
    } else {
      setHistory(prev => [...prev, currentStep.key]);
    }
  };

  const goBack = () => {
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory(prev => prev.slice(0, -1));
    setBackToKey(previous);
  };

  const restart = () => {
    if (!confirmRestart) {
      setConfirmRestart(true);
      return;
    }
    setConfirmRestart(false);
    setHistory([]);
    setBackToKey(null);
    onRestart();
  };

  if (steps.length === 0) {
    return (
      <section aria-label="Revisão guiada" className="glass-panel" style={{ padding: '14px 16px', marginBottom: '10px' }}>
        <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MessageCircleQuestion size={16} color="var(--primary)" /> Revisão guiada com o copiloto
        </h3>
        <p style={{ margin: '0 0 10px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          Nada para revisar ainda — a reunião não registrou dores, jobs nem propostas.
        </p>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" style={{ padding: '5px 12px', fontSize: '0.78rem' }} disabled={isGeneratingBacklog} onClick={onGenerateProposals}>
            {isGeneratingBacklog ? 'Gerando propostas…' : 'Gerar propostas para o backlog'}
          </button>
          <button type="button" className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: '0.78rem' }} onClick={onDismiss}>
            Revisar depois
          </button>
        </div>
      </section>
    );
  }

  if (pending.length === 0) {
    const acceptedIds = summary.accepted.map(s => s.itemId);
    return (
      <section aria-label="Revisão guiada" className="glass-panel" style={{ padding: '14px 16px', marginBottom: '10px' }}>
        <h3 style={{ margin: '0 0 6px', fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <ClipboardCheck size={16} color="var(--accent-emerald)" /> Revisão concluída
        </h3>
        <p style={{ margin: '0 0 6px', fontSize: '0.86rem', color: 'var(--text-main)' }}>
          {`${plural(summary.confirmed.length, 'confirmada', 'confirmadas')} · ${plural(summary.contested.length, 'contestada', 'contestadas')} · ${plural(summary.accepted.length, 'aceita', 'aceitas')} · ${plural(summary.rejected.length, 'rejeitada', 'rejeitadas')} · ${plural(summary.skipped.length, 'pulada', 'puladas')}`}
        </p>
        {summary.contested.length > 0 && (
          <p style={{ margin: '0 0 6px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Contestado — não entra nas próximas propostas: {summary.contested.map(s => `“${s.title}”`).join(', ')}.
          </p>
        )}
        {summary.skipped.length > 0 && (
          <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Pulado — fica para a próxima revisão: {summary.skipped.map(s => `“${s.title}”`).join(', ')}.
          </p>
        )}
        {proposals.length === 0 && (
          <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Sem propostas de backlog nesta revisão — gere as propostas para revisar o que vai para o backlog.
          </p>
        )}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {proposals.length > 0 && acceptedIds.length > 0 && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '5px 12px', fontSize: '0.78rem' }}
              onClick={() => {
                onApplyAccepted(acceptedIds);
                onGoToBacklog();
              }}
            >
              {`Aplicar aceitas e ir para o backlog (${acceptedIds.length})`}
            </button>
          )}
          {proposals.length > 0 && acceptedIds.length === 0 && (
            <button type="button" className="btn btn-primary" style={{ padding: '5px 12px', fontSize: '0.78rem' }} onClick={onGoToBacklog}>
              Ir para o backlog
            </button>
          )}
          {proposals.length === 0 && (
            <button type="button" className="btn btn-primary" style={{ padding: '5px 12px', fontSize: '0.78rem' }} disabled={isGeneratingBacklog} onClick={onGenerateProposals}>
              {isGeneratingBacklog ? 'Gerando propostas…' : 'Gerar propostas para o backlog'}
            </button>
          )}
          <button type="button" className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '0.78rem' }} onClick={restart}>
            {confirmRestart ? 'Clique de novo para apagar as decisões' : 'Recomeçar revisão'}
          </button>
          <button type="button" className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: '0.78rem' }} onClick={onDismiss}>
            Fechar
          </button>
        </div>
      </section>
    );
  }

  const stepIndex = steps.findIndex(s => s.key === currentStep.key);
  const currentDecision = decisionFor(session, currentStep.kind, currentStep.itemId);

  return (
    <section aria-label="Revisão guiada" className="glass-panel" style={{ padding: '14px 16px', marginBottom: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
        <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MessageCircleQuestion size={16} color="var(--primary)" /> Revisão guiada com o copiloto
        </h3>
        <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
          {`Item ${stepIndex + 1} de ${steps.length} · ${summary.decided} decidido${summary.decided === 1 ? '' : 's'}`}
        </span>
      </div>
      <div style={{ height: '4px', borderRadius: '999px', background: 'rgba(255,255,255,0.08)', marginBottom: '12px', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${(summary.decided / steps.length) * 100}%`, background: 'var(--primary)', borderRadius: '999px' }} />
      </div>

      <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>{KIND_LABEL[currentStep.kind]}</span>
      <p style={{ margin: '8px 0 4px', fontSize: '0.92rem', fontWeight: 700, lineHeight: 1.4 }}>{currentStep.title}</p>
      {currentStep.quote && (
        <p style={{ margin: '0 0 4px', fontSize: '0.78rem', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.2)', padding: '6px 10px', borderRadius: '6px' }}>
          <span style={{ fontWeight: 600, color: '#a5b4fc' }}>Disse: </span>“{currentStep.quote}”
        </p>
      )}
      {currentStep.detail && (
        <p style={{ margin: '0 0 4px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>{currentStep.detail}</p>
      )}
      <p style={{ margin: '8px 0 12px', fontSize: '0.86rem', color: 'var(--text-main)' }}>{currentStep.question}</p>
      {currentDecision && (
        <p style={{ margin: '0 0 10px', fontSize: '0.76rem', color: 'var(--text-dim)' }}>
          Você já decidiu este item — dá para mudar a decisão abaixo.
        </p>
      )}

      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        {currentStep.kind === 'proposal' ? (
          <>
            <button type="button" className="btn btn-primary" style={{ padding: '5px 12px', fontSize: '0.8rem', gap: '5px' }} onClick={() => decide('accepted')}>
              <CheckCircle size={14} /> Aceitar
            </button>
            <button type="button" className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '0.8rem', gap: '5px' }} onClick={() => decide('rejected')}>
              <XCircle size={14} /> Rejeitar
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" style={{ padding: '5px 12px', fontSize: '0.8rem', gap: '5px' }} onClick={() => decide('confirmed')}>
              <CheckCircle size={14} /> Confirmar
            </button>
            <button type="button" className="btn btn-secondary" style={{ padding: '5px 12px', fontSize: '0.8rem', gap: '5px' }} onClick={() => decide('contested')}>
              <XCircle size={14} /> Contestar
            </button>
          </>
        )}
        <button type="button" className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: '0.8rem' }} onClick={() => decide('skipped')}>
          Pular
        </button>
        <span style={{ flex: 1 }} />
        <button type="button" className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: '0.78rem' }} disabled={history.length === 0 && !backToKey} onClick={goBack}>
          Voltar
        </button>
        <button type="button" className="btn btn-ghost" style={{ padding: '5px 12px', fontSize: '0.78rem' }} onClick={onDismiss}>
          Revisar depois
        </button>
      </div>
    </section>
  );
};
