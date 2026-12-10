import type { GuidedReviewDecision, MeetingSession } from '../types/discovery';
import type { Proposal, ProposalLevel } from './backlogProposals';

export type GuidedReviewStepKind = 'pain' | 'jtbd' | 'proposal';
export type GuidedReviewDecisionValue = GuidedReviewDecision['decision'];

/** Um item da revisão guiada: dor, JTBD ou proposta de backlog, com a pergunta que o PO responde. */
export interface GuidedReviewStep {
  key: string;
  kind: GuidedReviewStepKind;
  itemId: string;
  title: string;
  detail?: string;
  /** Fala que originou o item, quando a reunião a registrou. */
  quote?: string;
  /** A pergunta que o copiloto faz ao PO sobre este item. */
  question: string;
}

export interface GuidedReviewSummary {
  total: number;
  decided: number;
  confirmed: GuidedReviewStep[];
  contested: GuidedReviewStep[];
  accepted: GuidedReviewStep[];
  rejected: GuidedReviewStep[];
  skipped: GuidedReviewStep[];
}

const LEVEL_NOUN: Record<ProposalLevel, string> = { okr: 'OKR', epic: 'épico', feature: 'feature', story: 'história', task: 'task' };

const stepKey = (kind: GuidedReviewStepKind, itemId: string): string => `${kind}:${itemId}`;

/**
 * Os passos da revisão guiada, em ordem: primeiro as dores da reunião, depois os JTBDs e por fim as
 * propostas do pacote de revisão do backlog (E8.4). Tudo vem dos dados da sessão e do pacote — nada inventado.
 */
export function buildGuidedReviewSteps(session: MeetingSession, proposals: Proposal[] = []): GuidedReviewStep[] {
  const steps: GuidedReviewStep[] = [];
  for (const pain of session.painPoints) {
    steps.push({
      key: stepKey('pain', pain.id),
      kind: 'pain',
      itemId: pain.id,
      title: pain.description,
      quote: pain.quote,
      question: 'Esta dor é real? Ela apareceu na conversa — confirme se vale levar adiante ou conteste se foi mal entendida.'
    });
  }
  for (const jtbd of session.jtbds) {
    steps.push({
      key: stepKey('jtbd', jtbd.id),
      kind: 'jtbd',
      itemId: jtbd.id,
      title: `Quando ${jtbd.context}, quero ${jtbd.job} para ${jtbd.outcome}`,
      detail: jtbd.frequency ? `Frequência: ${jtbd.frequency}` : undefined,
      question: 'Este job é real? Confirme se é o que a pessoa quer alcançar ou conteste se foi mal entendido.'
    });
  }
  for (const proposal of proposals) {
    steps.push({
      key: stepKey('proposal', proposal.id),
      kind: 'proposal',
      itemId: proposal.id,
      title: `${proposal.kind === 'add' ? 'Adicionar' : proposal.kind === 'delete' ? 'Excluir' : 'Alterar'} ${LEVEL_NOUN[proposal.level]}: ${proposal.label}`,
      detail: proposal.parentLabel ? `em "${proposal.parentLabel}"` : undefined,
      question: 'Aceitar esta proposta no backlog?'
    });
  }
  return steps;
}

/** A decisão já registrada para um item, se houver. */
export function decisionFor(
  session: MeetingSession,
  kind: GuidedReviewStepKind,
  itemId: string
): GuidedReviewDecision | undefined {
  return (session.guidedReview?.decisions ?? []).find(d => d.kind === kind && d.itemId === itemId);
}

/**
 * Registra (ou substitui) a decisão do PO sobre um item da revisão. Puro: devolve uma sessão nova, sem
 * tocar no resto — dores, JTBDs, mapa, ata e backlog ficam como estavam.
 */
export function recordGuidedReviewDecision(
  session: MeetingSession,
  kind: GuidedReviewStepKind,
  itemId: string,
  decision: GuidedReviewDecisionValue
): MeetingSession {
  const at = new Date().toISOString();
  const kept = (session.guidedReview?.decisions ?? []).filter(d => !(d.kind === kind && d.itemId === itemId));
  return {
    ...session,
    guidedReview: { decisions: [...kept, { itemId, kind, decision, at }] }
  };
}

/** Apaga as decisões da revisão (recomeçar do zero); os itens da reunião não mudam. */
export function clearGuidedReview(session: MeetingSession): MeetingSession {
  return { ...session, guidedReview: { decisions: [] } };
}

/** Os passos que o PO ainda não decidiu, na ordem da revisão. */
export function pendingGuidedReviewSteps(session: MeetingSession, proposals: Proposal[] = []): GuidedReviewStep[] {
  const steps = buildGuidedReviewSteps(session, proposals);
  return steps.filter(step => !decisionFor(session, step.kind, step.itemId));
}

/** Resumo do que foi confirmado, contestado, aceito, rejeitado e pulado na revisão. */
export function summarizeGuidedReview(session: MeetingSession, steps: GuidedReviewStep[]): GuidedReviewSummary {
  const summary: GuidedReviewSummary = {
    total: steps.length,
    decided: 0,
    confirmed: [],
    contested: [],
    accepted: [],
    rejected: [],
    skipped: []
  };
  for (const step of steps) {
    const decision = decisionFor(session, step.kind, step.itemId);
    if (!decision) continue;
    summary.decided += 1;
    if (decision.decision === 'confirmed') summary.confirmed.push(step);
    else if (decision.decision === 'contested') summary.contested.push(step);
    else if (decision.decision === 'accepted') summary.accepted.push(step);
    else if (decision.decision === 'rejected') summary.rejected.push(step);
    else summary.skipped.push(step);
  }
  return summary;
}

/** Ids das dores ou JTBDs que o PO contestou — a geração de propostas não deve repropor esses itens. */
export function contestedItemIds(session: MeetingSession, kind: 'pain' | 'jtbd'): Set<string> {
  return new Set(
    (session.guidedReview?.decisions ?? [])
      .filter(d => d.kind === kind && d.decision === 'contested')
      .map(d => d.itemId)
  );
}
