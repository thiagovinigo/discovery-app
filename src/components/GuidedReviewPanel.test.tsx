import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GuidedReviewPanel } from './GuidedReviewPanel';
import { recordGuidedReviewDecision } from '../services/guidedReviewService';
import type { GuidedReviewDecisionValue, GuidedReviewStepKind } from '../services/guidedReviewService';
import type { Proposal } from '../services/backlogProposals';
import type { MeetingSession } from '../types/discovery';

afterEach(cleanup);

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
    { id: 'p1', description: 'O pedido atrasa duas horas na conferência', severity: 'high', quote: 'sempre atrasa duas horas', frequencyScore: 3 }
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

function renderPanel(
  session: MeetingSession,
  proposals: Proposal[] = [makeProposal()],
  handlers: Partial<React.ComponentProps<typeof GuidedReviewPanel>> = {}
) {
  return render(
    <GuidedReviewPanel
      session={session}
      proposals={proposals}
      onRecordDecision={vi.fn()}
      onApplyAccepted={vi.fn()}
      onGoToBacklog={vi.fn()}
      onGenerateProposals={vi.fn()}
      onDismiss={vi.fn()}
      onRestart={vi.fn()}
      {...handlers}
    />
  );
}

describe('GuidedReviewPanel (Fase 2: revisão guiada pós-entrevista)', () => {
  it('pergunta item a item: confirma a dor com a citação e avança para o JTBD', () => {
    const onRecordDecision = vi.fn();
    renderPanel(makeSession(), [makeProposal()], { onRecordDecision });

    expect(screen.getByText(/Revisão guiada/i)).toBeTruthy();
    expect(screen.getByText(/Item 1 de 3/i)).toBeTruthy();
    expect(screen.getByText('O pedido atrasa duas horas na conferência')).toBeTruthy();
    expect(screen.getByText(/sempre atrasa duas horas/i)).toBeTruthy();
    expect(screen.getByText(/Esta dor é real/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Confirmar$/i }));
    expect(onRecordDecision).toHaveBeenCalledWith('pain', 'p1', 'confirmed');
  });

  it('contesta a dor, aceita a proposta e, no fim, resume o que foi confirmado, contestado e aceito', () => {
    let session = makeSession();
    const onRecordDecision = vi.fn((kind: GuidedReviewStepKind, itemId: string, decision: GuidedReviewDecisionValue) => {
      session = recordGuidedReviewDecision(session, kind, itemId, decision);
    });
    const onApplyAccepted = vi.fn();
    const onGoToBacklog = vi.fn();
    const { rerender } = render(
      <GuidedReviewPanel
        session={session}
        proposals={[makeProposal()]}
        onRecordDecision={onRecordDecision}
        onApplyAccepted={onApplyAccepted}
        onGoToBacklog={onGoToBacklog}
        onGenerateProposals={vi.fn()}
        onDismiss={vi.fn()}
        onRestart={vi.fn()}
      />
    );
    const refresh = () =>
      rerender(
        <GuidedReviewPanel
          session={session}
          proposals={[makeProposal()]}
          onRecordDecision={onRecordDecision}
          onApplyAccepted={onApplyAccepted}
          onGoToBacklog={onGoToBacklog}
          onGenerateProposals={vi.fn()}
          onDismiss={vi.fn()}
          onRestart={vi.fn()}
        />
      );

    fireEvent.click(screen.getByRole('button', { name: /^Contestar$/i }));
    refresh();
    expect(screen.getByText(/saber onde ele está/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Pular$/i }));
    refresh();
    expect(screen.getByText(/Acompanhar pedido em tempo real/i)).toBeTruthy();
    expect(screen.getByText(/Aceitar esta proposta/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Aceitar$/i }));
    refresh();

    expect(screen.getByText(/Revisão concluída/i)).toBeTruthy();
    expect(screen.getByText(/1 contestada/i)).toBeTruthy();
    expect(screen.getByText(/1 aceita/i)).toBeTruthy();
    expect(screen.getByText(/1 pulada/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Aplicar aceitas e ir para o backlog/i }));
    expect(onApplyAccepted).toHaveBeenCalledWith(['prop-1']);
    expect(onGoToBacklog).toHaveBeenCalledTimes(1);
  });

  it('sem itens, explica que não há nada para revisar e oferece gerar as propostas', () => {
    const onGenerateProposals = vi.fn();
    renderPanel(makeSession({ painPoints: [], jtbds: [] }), [], { onGenerateProposals });

    expect(screen.getByText(/Nada para revisar ainda/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Gerar propostas para o backlog/i }));
    expect(onGenerateProposals).toHaveBeenCalledTimes(1);
  });

  it('sem propostas no pacote, o resumo oferece gerar as propostas em vez de aplicar', () => {
    let session = makeSession();
    const onRecordDecision = vi.fn((kind: GuidedReviewStepKind, itemId: string, decision: GuidedReviewDecisionValue) => {
      session = recordGuidedReviewDecision(session, kind, itemId, decision);
    });
    const onGenerateProposals = vi.fn();
    const { rerender } = render(
      <GuidedReviewPanel
        session={session}
        proposals={[]}
        onRecordDecision={onRecordDecision}
        onApplyAccepted={vi.fn()}
        onGoToBacklog={vi.fn()}
        onGenerateProposals={onGenerateProposals}
        onDismiss={vi.fn()}
        onRestart={vi.fn()}
      />
    );
    const refresh = () =>
      rerender(
        <GuidedReviewPanel
          session={session}
          proposals={[]}
          onRecordDecision={onRecordDecision}
          onApplyAccepted={vi.fn()}
          onGoToBacklog={vi.fn()}
          onGenerateProposals={onGenerateProposals}
          onDismiss={vi.fn()}
          onRestart={vi.fn()}
        />
      );

    fireEvent.click(screen.getByRole('button', { name: /^Confirmar$/i }));
    refresh();
    fireEvent.click(screen.getByRole('button', { name: /^Confirmar$/i }));
    refresh();

    expect(screen.getByText(/Revisão concluída/i)).toBeTruthy();
    expect(screen.getByText(/Sem propostas de backlog nesta revisão/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Gerar propostas para o backlog/i }));
    expect(onGenerateProposals).toHaveBeenCalledTimes(1);
  });

  it('o botão Voltar mostra o item anterior para mudar a decisão', () => {
    let session = makeSession();
    const onRecordDecision = vi.fn((kind: GuidedReviewStepKind, itemId: string, decision: GuidedReviewDecisionValue) => {
      session = recordGuidedReviewDecision(session, kind, itemId, decision);
    });
    const { rerender } = render(
      <GuidedReviewPanel
        session={session}
        proposals={[]}
        onRecordDecision={onRecordDecision}
        onApplyAccepted={vi.fn()}
        onGoToBacklog={vi.fn()}
        onGenerateProposals={vi.fn()}
        onDismiss={vi.fn()}
        onRestart={vi.fn()}
      />
    );
    const refresh = () =>
      rerender(
        <GuidedReviewPanel
          session={session}
          proposals={[]}
          onRecordDecision={onRecordDecision}
          onApplyAccepted={vi.fn()}
          onGoToBacklog={vi.fn()}
          onGenerateProposals={vi.fn()}
          onDismiss={vi.fn()}
          onRestart={vi.fn()}
        />
      );

    fireEvent.click(screen.getByRole('button', { name: /^Confirmar$/i }));
    refresh();
    expect(screen.getByText(/saber onde ele está/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }));
    expect(screen.getByText('O pedido atrasa duas horas na conferência')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Contestar$/i }));
    expect(onRecordDecision).toHaveBeenLastCalledWith('pain', 'p1', 'contested');
  });

  it('Revisar depois dispensa o painel sem apagar as decisões', () => {
    const onDismiss = vi.fn();
    renderPanel(makeSession(), [makeProposal()], { onDismiss });

    fireEvent.click(screen.getByRole('button', { name: /Revisar depois/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
