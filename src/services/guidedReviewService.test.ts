import { describe, expect, it } from 'vitest';
import {
  buildGuidedReviewSteps,
  clearGuidedReview,
  contestedItemIds,
  decisionFor,
  pendingGuidedReviewSteps,
  recordGuidedReviewDecision,
  summarizeGuidedReview
} from './guidedReviewService';
import type { Proposal } from './backlogProposals';
import type { MeetingSession } from '../types/discovery';

const makeSession = (over: Partial<MeetingSession> = {}): MeetingSession => ({
  id: 's1',
  title: 'Entrevista Operacional',
  date: '04/11/2026',
  durationSeconds: 0,
  participants: [],
  rawTranscript: [],
  summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [],
  painPoints: [
    { id: 'p1', description: 'O pedido atrasa duas horas na conferência', severity: 'high', quote: 'sempre atrasa duas horas', frequencyScore: 3 },
    { id: 'p2', description: 'Ninguém sabe onde o pedido parou', severity: 'medium', frequencyScore: 2 }
  ],
  jtbds: [
    { id: 'j1', context: 'recebo um pedido urgente', job: 'saber onde ele está', outcome: 'avisar o cliente sem ligar', frequency: 'toda semana' }
  ],
  mindMapNodes: [],
  mindMapEdges: [],
  userFlowSteps: [],
  ...over
});

const makeProposal = (over: Partial<Proposal> = {}): Proposal => {
  const proposal: Proposal = {
    id: 'prop-1',
    kind: 'add',
    level: 'story',
    label: 'Acompanhar pedido em tempo real',
    item: {
      id: 'story-1',
      featureId: 'f1',
      title: 'Acompanhar pedido em tempo real',
      asA: 'Operador',
      iWantTo: 'saber onde o pedido está',
      soThat: 'avisar o cliente sem ligar',
      acceptanceCriteria: [],
      tasks: []
    }
  };
  return Object.assign(proposal, over);
};

describe('guidedReviewService (Fase 2: revisão guiada pós-entrevista)', () => {
  it('monta os passos em ordem: dores, depois JTBDs, depois propostas, com a pergunta e a citação de origem', () => {
    const steps = buildGuidedReviewSteps(makeSession(), [makeProposal()]);

    expect(steps.map(s => s.kind)).toEqual(['pain', 'pain', 'jtbd', 'proposal']);
    expect(steps[0].title).toBe('O pedido atrasa duas horas na conferência');
    expect(steps[0].quote).toBe('sempre atrasa duas horas');
    expect(steps[0].question).toMatch(/dor é real/i);
    expect(steps[2].title).toMatch(/saber onde ele está/);
    expect(steps[2].question).toMatch(/job é real/i);
    expect(steps[3].title).toMatch(/Acompanhar pedido em tempo real/);
    expect(steps[3].question).toMatch(/Aceitar esta proposta/i);
  });

  it('sem dores, JTBDs nem propostas, não há passos', () => {
    expect(buildGuidedReviewSteps(makeSession({ painPoints: [], jtbds: [] }), [])).toEqual([]);
  });

  it('registra a decisão na sessão sem tocar no resto e sem mutar a original', () => {
    const session = makeSession();
    const decided = recordGuidedReviewDecision(session, 'pain', 'p1', 'confirmed');

    expect(decided.guidedReview?.decisions).toHaveLength(1);
    expect(decided.guidedReview?.decisions[0]).toMatchObject({ itemId: 'p1', kind: 'pain', decision: 'confirmed' });
    expect(session.guidedReview).toBeUndefined();
    expect(decided.painPoints).toEqual(session.painPoints);
  });

  it('decidir de novo o mesmo item substitui a decisão anterior, sem duplicar', () => {
    const once = recordGuidedReviewDecision(makeSession(), 'pain', 'p1', 'confirmed');
    const twice = recordGuidedReviewDecision(once, 'pain', 'p1', 'contested');

    expect(twice.guidedReview?.decisions).toHaveLength(1);
    expect(decisionFor(twice, 'pain', 'p1')?.decision).toBe('contested');
  });

  it('pendingGuidedReviewSteps devolve só os passos sem decisão, na ordem', () => {
    const session = recordGuidedReviewDecision(makeSession(), 'pain', 'p1', 'confirmed');
    const pending = pendingGuidedReviewSteps(session, [makeProposal()]);

    expect(pending.map(s => s.itemId)).toEqual(['p2', 'j1', 'prop-1']);
  });

  it('summarizeGuidedReview conta confirmados, contestados, aceitos, rejeitados e pulados', () => {
    let session = makeSession();
    session = recordGuidedReviewDecision(session, 'pain', 'p1', 'confirmed');
    session = recordGuidedReviewDecision(session, 'pain', 'p2', 'contested');
    session = recordGuidedReviewDecision(session, 'jtbd', 'j1', 'skipped');
    session = recordGuidedReviewDecision(session, 'proposal', 'prop-1', 'accepted');

    const steps = buildGuidedReviewSteps(makeSession(), [makeProposal()]);
    const summary = summarizeGuidedReview(session, steps);

    expect(summary.total).toBe(4);
    expect(summary.decided).toBe(4);
    expect(summary.confirmed.map(s => s.itemId)).toEqual(['p1']);
    expect(summary.contested.map(s => s.itemId)).toEqual(['p2']);
    expect(summary.accepted.map(s => s.itemId)).toEqual(['prop-1']);
    expect(summary.skipped.map(s => s.itemId)).toEqual(['j1']);
    expect(summary.rejected).toEqual([]);
  });

  it('contestedItemIds lista só os itens contestados de cada tipo, para a geração não os repropor', () => {
    const session = recordGuidedReviewDecision(makeSession(), 'pain', 'p2', 'contested');
    expect(contestedItemIds(session, 'pain')).toEqual(new Set(['p2']));
    expect(contestedItemIds(session, 'jtbd')).toEqual(new Set());
    expect(contestedItemIds(makeSession(), 'pain')).toEqual(new Set());
  });

  it('clearGuidedReview apaga as decisões e a sessão volta a ter tudo pendente', () => {
    const session = recordGuidedReviewDecision(makeSession(), 'pain', 'p1', 'confirmed');
    const cleared = clearGuidedReview(session);

    expect(cleared.guidedReview?.decisions).toEqual([]);
    expect(pendingGuidedReviewSteps(cleared, [])).toHaveLength(3);
  });
});
