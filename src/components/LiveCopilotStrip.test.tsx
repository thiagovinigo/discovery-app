import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LiveCopilotStrip } from './LiveCopilotStrip';
import type { MeetingSession } from '../types/discovery';

afterEach(cleanup);

const makeSession = (over: Partial<MeetingSession> = {}): MeetingSession => ({
  id: 's1',
  title: 'Entrevista Operacional',
  date: '04/11/2026',
  durationSeconds: 0,
  participants: [],
  rawTranscript: [
    { id: 't1', speaker: 'Usuário / Stakeholder', text: 'Sempre atrasa duas horas na conferência.', timestamp: '00:10', isFinal: true }
  ],
  summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [
    {
      id: 'q1',
      question: 'Qual foi a última vez que isso aconteceu? Me conte do começo ao fim.',
      reason: 'Generalizações escondem os casos reais.',
      category: 'mom_test',
      asked: false,
      timestamp: new Date().toISOString(),
      sourceText: 'Sempre atrasa duas horas na conferência.'
    }
  ],
  painPoints: [],
  jtbds: [],
  mindMapNodes: [
    { id: 'm-root', label: 'Entrevista Operacional', type: 'root', x: 400, y: 250 },
    { id: 'mm-topic', label: 'Conferência de pedidos', type: 'topic', parentId: 'm-root', x: 100, y: 100 },
    { id: 'mm-pain', label: 'Atrasa duas horas', type: 'pain', parentId: 'mm-topic', x: 200, y: 200, quote: 'Sempre atrasa duas horas na conferência.' }
  ],
  mindMapEdges: [],
  userFlowSteps: [],
  ...over
});

const renderStrip = (session: MeetingSession = makeSession(), props: Partial<React.ComponentProps<typeof LiveCopilotStrip>> = {}) =>
  render(
    <LiveCopilotStrip
      session={session}
      onMarkQuestionAsked={vi.fn()}
      onOpenQuestions={vi.fn()}
      onOpenMindMap={vi.fn()}
      {...props}
    />
  );

describe('LiveCopilotStrip (Fase 2: copiloto visível no fluxo da sala)', () => {
  it('mostra a próxima pergunta do copiloto com a fala de origem e permite marcá-la como feita', () => {
    const onMarkQuestionAsked = vi.fn();
    renderStrip(makeSession(), { onMarkQuestionAsked });

    expect(screen.getByText(/Qual foi a última vez que isso aconteceu/i)).toBeTruthy();
    expect(screen.getByText(/Sempre atrasa duas horas na conferência/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Feita!/i }));
    expect(onMarkQuestionAsked).toHaveBeenCalledWith('q1');
  });

  it('sem pergunta pendente, diz que está ouvindo e oferece ver as já feitas', () => {
    renderStrip(makeSession({ liveQuestions: [] }));

    expect(screen.getByText(/Nenhuma pergunta pendente no momento/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Ver perguntas/i })).toBeTruthy();
  });

  it('mostra os nós mais recentes do mapa mental com o tipo de cada um e abre o mapa ao clicar', () => {
    const onOpenMindMap = vi.fn();
    renderStrip(makeSession(), { onOpenMindMap });

    expect(screen.getByText('Conferência de pedidos')).toBeTruthy();
    expect(screen.getByText('Atrasa duas horas')).toBeTruthy();
    expect(screen.getByText(/Dor/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Abrir mapa mental/i }));
    expect(onOpenMindMap).toHaveBeenCalledTimes(1);
  });

  it('marca como novo o nó que chega depois da montagem e limpa o selo ao abrir o mapa', () => {
    const onOpenMindMap = vi.fn();
    const { rerender } = renderStrip(makeSession(), { onOpenMindMap });

    expect(screen.queryByText('novo')).toBeNull();

    const withNewNode = makeSession({
      mindMapNodes: [
        ...makeSession().mindMapNodes,
        { id: 'mm-jtbd', label: 'Saber onde o pedido está', type: 'jtbd', parentId: 'mm-topic', x: 300, y: 300 }
      ]
    });
    rerender(
      <LiveCopilotStrip
        session={withNewNode}
        onMarkQuestionAsked={vi.fn()}
        onOpenQuestions={vi.fn()}
        onOpenMindMap={onOpenMindMap}
      />
    );

    expect(screen.getByText('Saber onde o pedido está')).toBeTruthy();
    expect(screen.getByText('novo')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Abrir mapa mental/i }));
    expect(screen.queryByText('novo')).toBeNull();
  });

  it('sem nós além da raiz, diz que o mapa cresce a cada análise', () => {
    renderStrip(makeSession({ mindMapNodes: [{ id: 'm-root', label: 'Entrevista Operacional', type: 'root', x: 400, y: 250 }] }));

    expect(screen.getByText(/O mapa mental cresce a cada análise/i)).toBeTruthy();
  });
});
