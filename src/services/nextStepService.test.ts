import { describe, expect, it } from 'vitest';
import { nextStep, stageProgress } from './nextStepService';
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

describe('stageProgress: projeto recém-criado', () => {
  it('todas as etapas estão a fazer, exceto a primeira que é a atual', () => {
    const stages = stageProgress(project());
    expect(stages.map(s => s.id)).toEqual(['visao', 'captura', 'analise', 'backlog', 'entrega']);
    expect(stages.map(s => s.status)).toEqual(['current', 'todo', 'todo', 'todo', 'todo']);
  });

  it('projeto antigo sem arrays opcionais não quebra', () => {
    const old = { id: 'p1', name: 'P', sessions: [], epics: [] } as unknown as DiscoveryProject;
    expect(stageProgress(old).map(s => s.status)).toEqual(['current', 'todo', 'todo', 'todo', 'todo']);
  });
});

describe('stageProgress: avanço real do projeto', () => {
  it('visão concluída quando há stakeholder e proposta de valor', () => {
    const stages = stageProgress(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'Economizar tempo da recepção', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd']
    }));
    expect(stages[0].status).toBe('done');
    expect(stages[1].status).toBe('current');
  });

  it('stakeholder sem proposta de valor não conclui a visão', () => {
    const stages = stageProgress(project({ stakeholders: [stakeholder()] }));
    expect(stages[0].status).toBe('current');
  });

  it('captura concluída com falas transcritas; análise, com nós no mapa mental', () => {
    const stages = stageProgress(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes']
      })]
    }));
    expect(stages.map(s => s.status)).toEqual(['done', 'done', 'done', 'current', 'todo']);
  });

  it('backlog concluído com histórias; entrega, com história refinada ou pronta', () => {
    const refined = story({ refinement: { who: 'PO', what: 'exportar', why: 'enviar ao conselho' } as unknown as UserStory['refinement'] });
    const stages = stageProgress(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes']
      })],
      epics: [epic([feature([refined])])]
    }));
    expect(stages.map(s => s.status)).toEqual(['done', 'done', 'done', 'done', 'done']);
  });
});

describe('nextStep: um único próximo passo, na ordem do fluxo', () => {
  it('proposta pendente vem antes de tudo', () => {
    const step = nextStep(project(), review(3));
    expect(step.id).toBe('review-proposals');
    expect(step.view).toBe('backlog');
    expect(step.title).toMatch(/3 propostas/);
  });

  it('projeto vazio pede stakeholders primeiro', () => {
    const step = nextStep(project());
    expect(step.id).toBe('add-stakeholders');
    expect(step.view).toBe('stakeholders');
  });

  it('com stakeholders mas sem visão, pede o Copiloto Entrevistador', () => {
    const step = nextStep(project({ stakeholders: [stakeholder()] }));
    expect(step.id).toBe('fill-vision');
    expect(step.view).toBe('interview');
  });

  it('sem sala, pede a primeira sala', () => {
    const step = nextStep(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd']
    }));
    expect(step.id).toBe('create-room');
    expect(step.view).toBe('live_room');
  });

  it('sala sem falas pede gravar ou importar', () => {
    const step = nextStep(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session()]
    }));
    expect(step.id).toBe('capture-first-talk');
    expect(step.view).toBe('live_room');
  });

  it('falas sem análise pedem analisar a conversa', () => {
    const step = nextStep(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({ rawTranscript: [segment()] })]
    }));
    expect(step.id).toBe('analyze-talk');
    expect(step.view).toBe('live_room');
  });

  it('perguntas sem resposta pedem responder antes do backlog', () => {
    const analyzed = {
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes'],
        liveQuestions: [{ id: 'q1', question: 'Quando foi a última vez?', reason: 'Fato recente', category: 'mom_test', asked: false, timestamp: '2026-12-10T10:00:00Z' }]
      })]
    };
    const step = nextStep(project(analyzed));
    expect(step.id).toBe('answer-questions');
    expect(step.view).toBe('live_room');
  });

  it('dores sem revisão pedem revisar com o copiloto', () => {
    const analyzed = {
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes'],
        liveQuestions: [{ id: 'q1', question: 'Quando foi a última vez?', reason: 'Fato recente', category: 'mom_test', asked: true, timestamp: '2026-12-10T10:00:00Z' }],
        painPoints: [{ id: 'pain-1', description: 'Perco tempo copiando dados' }] as unknown as MeetingSession['painPoints']
      })]
    };
    const step = nextStep(project(analyzed));
    expect(step.id).toBe('review-with-copilot');
    expect(step.view).toBe('live_room');
  });

  it('jornada sem protótipo pede gerar as telas', () => {
    const analyzed = {
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes'],
        liveQuestions: [{ id: 'q1', question: 'Quando foi a última vez?', reason: 'Fato recente', category: 'mom_test', asked: true, timestamp: '2026-12-10T10:00:00Z' }],
        painPoints: [{ id: 'pain-1', description: 'Perco tempo copiando dados' }] as unknown as MeetingSession['painPoints'],
        guidedReview: { decisions: [{ itemId: 'pain-1', kind: 'pain', decision: 'confirmed', at: '2026-12-10T10:00:00Z' }] },
        userFlowSteps: [{ id: 'jf-1', title: 'Primeiro contato' }] as unknown as MeetingSession['userFlowSteps']
      })]
    };
    const step = nextStep(project(analyzed));
    expect(step.id).toBe('generate-prototype');
    expect(step.view).toBe('live_room');
  });

  it('poderes usados pedem gerar o backlog', () => {
    const analyzed = {
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes'],
        liveQuestions: [{ id: 'q1', question: 'Quando foi a última vez?', reason: 'Fato recente', category: 'mom_test', asked: true, timestamp: '2026-12-10T10:00:00Z' }],
        painPoints: [{ id: 'pain-1', description: 'Perco tempo copiando dados' }] as unknown as MeetingSession['painPoints'],
        guidedReview: { decisions: [{ itemId: 'pain-1', kind: 'pain', decision: 'confirmed', at: '2026-12-10T10:00:00Z' }] },
        userFlowSteps: [{ id: 'jf-1', title: 'Primeiro contato' }] as unknown as MeetingSession['userFlowSteps'],
        prototype: {} as unknown as MeetingSession['prototype']
      })]
    };
    const step = nextStep(project(analyzed));
    expect(step.id).toBe('generate-backlog');
    expect(step.view).toBe('backlog');
  });

  it('sem histórias, pede gerar o backlog', () => {
    const step = nextStep(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes']
      })]
    }));
    expect(step.id).toBe('generate-backlog');
    expect(step.view).toBe('backlog');
  });

  it('com histórias sem refinamento, pede refinar', () => {
    const step = nextStep(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes']
      })],
      epics: [epic([feature([story()])])]
    }));
    expect(step.id).toBe('refine-story');
    expect(step.view).toBe('backlog');
  });

  it('tudo feito pede exportar os documentos', () => {
    const refined = story({ refinement: { who: 'PO', what: 'exportar', why: 'enviar' } as unknown as UserStory['refinement'] });
    const step = nextStep(project({
      stakeholders: [stakeholder()],
      prd: { valueProposition: 'V', inScope: [], outOfScope: [] } as unknown as DiscoveryProject['prd'],
      sessions: [session({
        rawTranscript: [segment()],
        mindMapNodes: [{ id: 'root', type: 'root' }, { id: 'mm-1', type: 'topic' }] as unknown as MeetingSession['mindMapNodes']
      })],
      epics: [epic([feature([refined])])]
    }));
    expect(step.id).toBe('export-docs');
    expect(step.view).toBe('documentation');
  });
});
