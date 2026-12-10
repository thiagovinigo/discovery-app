import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MeetingsView } from './MeetingsView';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';

const makeSession = (over: Partial<MeetingSession> = {}): MeetingSession => ({
  id: 's1',
  title: 'Entrevista Operacional',
  date: '04/11/2026',
  durationSeconds: 0,
  participants: ['Ana'],
  rawTranscript: [
    { id: 't1', speaker: 'Usuário / Stakeholder', text: 'Primeiro recebemos o pedido de compra.', timestamp: '00:10', isFinal: true }
  ],
  summary: { tldr: 'Resumo da entrevista.', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [],
  painPoints: [],
  jtbds: [],
  mindMapNodes: [],
  mindMapEdges: [],
  userFlowSteps: [],
  ...over
});

const makeProject = (sessions: MeetingSession[] = []): DiscoveryProject => ({
  id: 'p1',
  name: 'Portal Operacional',
  description: 'Gestão de pedidos',
  createdAt: '04/11/2026',
  updatedAt: '04/11/2026',
  activeSessionId: sessions[0]?.id,
  sessions,
  okrs: [],
  epics: [],
  prd: {
    id: 'prd-1',
    title: 'Portal Operacional',
    version: '1.0.0',
    lastUpdated: '04/11/2026',
    problemStatement: '',
    targetAudience: '',
    valueProposition: '',
    inScope: [],
    outOfScope: [],
    successMetrics: [],
    assumptions: [],
    risksAndMitigations: []
  },
  leanCanvas: {
    problem: [],
    existingAlternatives: [],
    solution: [],
    keyMetrics: [],
    uniqueValueProposition: '',
    highLevelConcept: '',
    unfairAdvantage: '',
    channels: [],
    customerSegments: [],
    earlyAdopters: [],
    costStructure: [],
    revenueStreams: []
  },
  decisionLog: [],
  personas: [],
  bugReports: []
});

function renderView(project: DiscoveryProject) {
  const handlers = { onSelectSession: vi.fn(), onGoLive: vi.fn() };
  render(<MeetingsView project={project} onSelectSession={handlers.onSelectSession} onGoLive={handlers.onGoLive} />);
  return handlers;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('MeetingsView: sem nenhuma reunião', () => {
  it('diz o que falta, por que importa e oferece ir para a Sala ao Vivo', () => {
    const { onGoLive } = renderView(makeProject([]));

    expect(screen.getByText('Nenhuma entrevista registrada ainda')).toBeTruthy();
    expect(screen.getByText(/sem falas gravadas não há dores, JTBDs nem backlog/)).toBeTruthy();
    expect(screen.getByText(/Depois de gravar, a IA cria as perguntas, o mapa mental e as telas do protótipo/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Gravar a primeira entrevista/ }));
    expect(onGoLive).toHaveBeenCalled();
  });

  it('na síntese, sem quotes, explica que as frases literais vêm das conversas', () => {
    renderView(makeProject([]));

    fireEvent.click(screen.getByRole('button', { name: /Síntese Multi-Reuniões/ }));

    expect(screen.getByText(/Ainda não há dores mapeadas nas reuniões/)).toBeTruthy();
    expect(screen.getByText(/Ainda não há falas de clientes registradas/)).toBeTruthy();
  });
});

describe('MeetingsView: com reuniões', () => {
  it('mostra a sessão selecionada com título e resumo', () => {
    renderView(makeProject([makeSession()]));

    expect(screen.getByRole('heading', { name: 'Entrevista Operacional' })).toBeTruthy();
    expect(screen.getByText('Resumo da entrevista.')).toBeTruthy();
    expect(screen.queryByText('Nenhuma entrevista registrada ainda')).toBeNull();
  });
});
