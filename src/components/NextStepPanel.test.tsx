import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextStepPanel } from './NextStepPanel';
import type {
  DiscoveryProject,
  Epic,
  Feature,
  MeetingSession,
  Stakeholder,
  TranscriptSegment,
  UserStory
} from '../types/discovery';
import type { PendingReview } from '../state/pendingReviewStore';

const story = (over: Partial<UserStory> = {}): UserStory => ({
  id: 's1', featureId: 'f1', title: 'Exportar relatório em PDF', asA: 'diretor',
  iWantTo: 'exportar o relatório', soThat: 'enviar ao conselho',
  acceptanceCriteria: [], tasks: [], ...over
});

const feature = (stories: UserStory[], over: Partial<Feature> = {}): Feature => ({
  id: 'f1', epicId: 'e1', title: 'Exportação', description: 'Exportar dados',
  valueProposition: '', effort: 'S', userStories: stories, ...over
});

const epic = (features: Feature[], over: Partial<Epic> = {}): Epic => ({
  id: 'e1', title: 'Relatórios', objective: 'Dar visibilidade à diretoria',
  businessValue: '', status: 'discovery', features, ...over
});

const segment = (over: Partial<TranscriptSegment> = {}): TranscriptSegment => ({
  id: 'seg-1', speaker: 'Usuário / Stakeholder', text: 'Eu perco tempo copiando dados.',
  timestamp: '00:00', ...over, isFinal: over.isFinal ?? true
});

const session = (over: Partial<MeetingSession> = {}): MeetingSession => ({
  id: 'sess-1', title: 'Entrevista 1', date: '01/01/2026', durationSeconds: 0, participants: [],
  rawTranscript: [], summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [], painPoints: [], jtbds: [], mindMapNodes: [], mindMapEdges: [], userFlowSteps: [], ...over
});

const stakeholder = (over: Partial<Stakeholder> = {}): Stakeholder => ({
  id: 'st-1', name: 'Camila', role: 'Nutricionista', organization: 'Clínica',
  interest: 'high', influence: 'high', ...over
} as unknown as Stakeholder);

const project = (over: Partial<DiscoveryProject> = {}): DiscoveryProject => ({
  id: 'p1', name: 'P', description: '', createdAt: '2026-01-01', updatedAt: '2026-01-01',
  sessions: [], okrs: [], epics: [],
  prd: { valueProposition: '', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
  leanCanvas: {} as DiscoveryProject['leanCanvas'], decisionLog: [], ...over
} as unknown as DiscoveryProject);

const review = (count: number): PendingReview => ({
  projectId: 'p1',
  proposals: Array.from({ length: count }, (_, i) => ({ id: `prop-${i}` }))
} as unknown as PendingReview);

/** Projeto com o fluxo inteiro concluído: visão, captura, análise, backlog e entrega. */
const completeProject = (): DiscoveryProject => {
  const refined = story({ refinement: { who: 'PO', what: 'exportar', why: 'enviar ao conselho' } as unknown as UserStory['refinement'] });
  return project({
    stakeholders: [stakeholder()],
    prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
    sessions: [session({
      rawTranscript: [segment()],
      mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes']
    })],
    epics: [epic([feature([refined])])]
  });
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

function renderPanel(current: DiscoveryProject, pendingReview?: PendingReview | null) {
  const onNavigateToView = vi.fn();
  render(<NextStepPanel project={current} pendingReview={pendingReview} onNavigateToView={onNavigateToView} />);
  return onNavigateToView;
}

describe('NextStepPanel: projeto vazio', () => {
  it('pede stakeholders primeiro, com o porquê e o botão navegando para a tela', () => {
    const onNavigateToView = renderPanel(project());

    expect(screen.getByRole('heading', { name: /Próximo passo/ })).toBeTruthy();
    expect(screen.getByText('Cadastre as pessoas que você vai entrevistar')).toBeTruthy();
    expect(screen.getByText('A entrevista precisa de gente de verdade: sem stakeholders, não há quem ouvir.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Cadastrar stakeholders/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('stakeholders');
  });
});

describe('NextStepPanel: propostas pendentes passam na frente', () => {
  it('pede revisão das propostas e navega para o backlog', () => {
    const onNavigateToView = renderPanel(project(), review(3));

    expect(screen.getByText('Revise as 3 propostas para o backlog')).toBeTruthy();
    expect(screen.getByText('A última reunião gerou propostas. Nada entra no backlog sem o seu aceite.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Revisar propostas/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('backlog');
  });
});

describe('NextStepPanel: avanço pelo fluxo', () => {
  it('com stakeholders mas sem visão, pede o Copiloto Entrevistador', () => {
    const onNavigateToView = renderPanel(project({ stakeholders: [stakeholder()] }));

    expect(screen.getByText('Descreva a visão do produto com o Copiloto')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preencher com o Copiloto/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('interview');
  });

  it('com a sala criada mas sem falas, pede gravar ou importar a conversa', () => {
    const onNavigateToView = renderPanel(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session()]
    }));

    expect(screen.getByText('Grave ou importe a primeira conversa')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ir para a sala/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('live_room');
  });

  it('com tudo feito, pede exportar os documentos', () => {
    const onNavigateToView = renderPanel(completeProject());

    expect(screen.getByText('Exporte PRD, SPEC e os demais documentos')).toBeTruthy();
    expect(screen.getByText('O backlog está refinado. Os documentos são gerados dos dados reais do projeto.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ver os documentos/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('documentation');
  });
});

describe('NextStepPanel: os poderes da IA depois da entrevista', () => {
  /** Projeto com visão, falas e mapa mental — pronto para os poderes da IA. */
  const analyzedProject = (sessionOver: Partial<MeetingSession>): DiscoveryProject => project({
    stakeholders: [stakeholder()],
    prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
    sessions: [session({
      rawTranscript: [segment()],
      mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes'],
      ...sessionOver
    })]
  });

  const question = (id: string, asked: boolean): MeetingSession['liveQuestions'][number] => ({
    id, question: 'Quando foi a última vez?', reason: 'Fato recente',
    category: 'mom_test', asked, timestamp: '2026-12-10T10:00:00Z'
  });

  it('perguntas sem resposta: o painel pede para respondê-las e leva à sala', () => {
    const onNavigateToView = renderPanel(analyzedProject({
      liveQuestions: [question('q1', false), question('q2', false)]
    }));

    expect(screen.getByText('Responda às 2 perguntas que a IA gerou')).toBeTruthy();
    expect(screen.getByText('A IA criou perguntas durante e depois da conversa, ancoradas nas falas. Cada resposta vira evidência.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ver as perguntas/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('live_room');
  });

  it('dores sem revisão: o painel pede revisar com o copiloto e menciona o mapa mental', () => {
    const onNavigateToView = renderPanel(analyzedProject({
      liveQuestions: [question('q1', true)],
      painPoints: [{ id: 'pain-1', description: 'Perco tempo copiando dados' }] as unknown as MeetingSession['painPoints']
    }));

    expect(screen.getByText('Revise junto com o copiloto')).toBeTruthy();
    expect(screen.getByText('Confirme ou conteste cada dor e JTBD com o copiloto — e veja o mapa mental que nasceu da conversa.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Revisar com o copiloto/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('live_room');
  });

  it('jornada sem protótipo: o painel pede gerar as telas e leva à sala', () => {
    const onNavigateToView = renderPanel(analyzedProject({
      liveQuestions: [question('q1', true)],
      painPoints: [{ id: 'pain-1', description: 'Perco tempo copiando dados' }] as unknown as MeetingSession['painPoints'],
      guidedReview: { decisions: [{ itemId: 'pain-1', kind: 'pain', decision: 'confirmed', at: '2026-12-10T10:00:00Z' }] },
      userFlowSteps: [{ id: 'jf-1', title: 'Primeiro contato' }] as unknown as MeetingSession['userFlowSteps']
    }));

    expect(screen.getByText('Gere as telas do protótipo a partir da conversa')).toBeTruthy();
    expect(screen.getByText('A IA monta o wireframe navegável a partir da jornada e do story map — as telas nascem do que foi ouvido.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Gerar as telas/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('live_room');
  });
});
