import { describe, expect, it } from 'vitest';
import { attentionGroups, collectAttentionItems } from './attentionService';
import type {
  DecisionLogEntry,
  DiscoveryProject,
  Epic,
  Feature,
  LiveQuestionSuggestion,
  MeetingSession,
  UserStory
} from '../types/discovery';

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

const question = (over: Partial<LiveQuestionSuggestion> = {}): LiveQuestionSuggestion => ({
  id: 'q1', question: 'Quando foi a última vez que isso aconteceu?', reason: 'Mom Test: fato recente vale mais.',
  category: 'mom_test', asked: false, timestamp: 'Agora', ...over
});

const session = (over: Partial<MeetingSession> = {}): MeetingSession => ({
  id: 'sess-1', title: 'Kickoff', date: '01/01/2026', durationSeconds: 0, participants: [],
  rawTranscript: [], summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [], painPoints: [], jtbds: [], mindMapNodes: [], mindMapEdges: [], userFlowSteps: [], ...over
});

const decision = (over: Partial<DecisionLogEntry> = {}): DecisionLogEntry => ({
  id: 'd1', date: '2026-12-01', decision: 'Usar checkout próprio', context: 'Taxa do gateway',
  driver: 'Financeiro', consequences: 'Mais trabalho de dev', status: 'approved', ...over
});

const project = (over: Partial<DiscoveryProject> = {}): DiscoveryProject => ({
  id: 'p1', name: 'P', description: '', createdAt: '2026-01-01', updatedAt: '2026-01-01',
  sessions: [], okrs: [], epics: [], prd: {} as DiscoveryProject['prd'],
  leanCanvas: {} as DiscoveryProject['leanCanvas'], decisionLog: [], ...over
} as unknown as DiscoveryProject);

const validated = { validation: { status: 'validated' as const, evidences: [] } };
const contested = { validation: { status: 'contested' as const, evidences: [] } };
const invalidated = { validation: { status: 'invalidated' as const, evidences: [] } };

describe('collectAttentionItems: projeto sem dados', () => {
  it('devolve lista vazia e grupos vazios', () => {
    expect(collectAttentionItems(project())).toEqual([]);
    expect(attentionGroups(project()).every(g => g.items.length === 0)).toBe(true);
    expect(attentionGroups(project()).map(g => g.group)).toEqual([
      'unvalidated', 'contested', 'unansweredQuestions', 'openDecisions',
      'prototypeScreenWithoutStory', 'storyWithoutPrototypeScreen'
    ]);
  });

  it('dados antigos sem arrays opcionais não quebram', () => {
    const old = { id: 'p1', name: 'P', sessions: [], epics: [] } as unknown as DiscoveryProject;
    expect(collectAttentionItems(old)).toEqual([]);
  });
});

describe('collectAttentionItems: hipóteses sem validação', () => {
  it('épico, feature e história sem validação contam como hipótese', () => {
    const items = collectAttentionItems(project({
      epics: [epic([feature([story()])])]
    }));

    expect(items.filter(i => i.group === 'unvalidated').map(i => i.title)).toEqual([
      'Relatórios', 'Exportação', 'Exportar relatório em PDF'
    ]);
  });

  it('item validado não precisa de atenção', () => {
    const items = collectAttentionItems(project({
      epics: [epic([feature([story(validated)], validated)], validated)]
    }));

    expect(items).toEqual([]);
  });

  it('item invalidado foi descartado de propósito e não precisa de atenção', () => {
    const items = collectAttentionItems(project({
      epics: [epic([feature([story(invalidated)], validated)], validated)]
    }));

    expect(items).toEqual([]);
  });

  it('o item aponta para o backlog, com a origem no item', () => {
    const [item] = collectAttentionItems(project({
      epics: [epic([feature([story()])])]
    }));

    expect(item.destination).toEqual({ view: 'backlog', anchorId: 'e1' });
    expect(item.origin).toEqual({ kind: 'backlog-item', id: 'e1', label: 'Épico do backlog' });
  });
});

describe('collectAttentionItems: histórias contestadas', () => {
  it('história com validação contestada aparece no grupo de contestadas, não no de hipóteses', () => {
    const items = collectAttentionItems(project({
      epics: [epic([feature([story(contested)], validated)], validated)]
    }));

    expect(items).toHaveLength(1);
    expect(items[0].group).toBe('contested');
    expect(items[0].title).toBe('Exportar relatório em PDF');
    expect(items[0].destination).toEqual({ view: 'backlog', anchorId: 's1' });
  });

  it('evidência de rejeição registrada vira contestação', () => {
    const withRejection = story({
      validation: {
        status: 'contested',
        evidences: [{ stance: 'contests', quote: 'Não preciso disso', sessionId: 'sess-1', sessionTitle: 'Kickoff', at: '2026-12-01T10:00:00.000Z' }]
      }
    });
    const items = collectAttentionItems(project({
      epics: [epic([feature([withRejection], validated)], validated)]
    }));
    const [item] = items.filter(i => i.group === 'contested');

    expect(items).toHaveLength(1);
    expect(item.group).toBe('contested');
    expect(item.detail).toContain('Não preciso disso');
    expect(item.detail).toContain('Kickoff');
  });
});

describe('collectAttentionItems: perguntas sem resposta', () => {
  it('pergunta sem resposta de reunião antiga aparece, com a reunião de origem', () => {
    const items = collectAttentionItems(project({
      activeSessionId: 'sess-ativa',
      sessions: [
        session({ id: 'sess-ativa', title: 'Hoje' }),
        session({ id: 'sess-1', title: 'Kickoff', liveQuestions: [question()] })
      ]
    }));

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      group: 'unansweredQuestions',
      title: 'Quando foi a última vez que isso aconteceu?',
      origin: { kind: 'session', id: 'sess-1', label: 'Kickoff' },
      destination: { view: 'live_room', anchorId: 'sess-1' }
    });
    expect(items[0].detail).toContain('Mom Test');
  });

  it('pergunta sem resposta da sala ativa não duplica o prompter da sala', () => {
    const items = collectAttentionItems(project({
      activeSessionId: 'sess-ativa',
      sessions: [session({ id: 'sess-ativa', title: 'Hoje', liveQuestions: [question()] })]
    }));

    expect(items).toEqual([]);
  });

  it('sem activeSessionId, a primeira sessão é a ativa e suas perguntas não entram', () => {
    const items = collectAttentionItems(project({
      sessions: [
        session({ id: 'sess-1', title: 'Primeira', liveQuestions: [question({ id: 'q-ativa' })] }),
        session({ id: 'sess-2', title: 'Antiga', liveQuestions: [question({ id: 'q-antiga' })] })
      ]
    }));

    expect(items.map(i => i.origin.id)).toEqual(['sess-2']);
  });

  it('pergunta já feita não aparece', () => {
    const items = collectAttentionItems(project({
      activeSessionId: 'sess-ativa',
      sessions: [
        session({ id: 'sess-ativa', title: 'Hoje' }),
        session({ id: 'sess-1', title: 'Kickoff', liveQuestions: [question({ asked: true })] })
      ]
    }));

    expect(items).toEqual([]);
  });
});

describe('collectAttentionItems: decisões em aberto', () => {
  it('decisão em revisão aparece e aponta para a documentação', () => {
    const items = collectAttentionItems(project({
      decisionLog: [decision({ status: 'revisiting' })]
    }));

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      group: 'openDecisions',
      title: 'Usar checkout próprio',
      origin: { kind: 'decision', id: 'd1' },
      destination: { view: 'documentation', anchorId: 'd1' }
    });
  });

  it('decisão aprovada ou substituída não precisa de atenção', () => {
    const items = collectAttentionItems(project({
      decisionLog: [
        decision({ id: 'd1', status: 'approved' }),
        decision({ id: 'd2', status: 'superseded' })
      ]
    }));

    expect(items).toEqual([]);
  });
});

describe('attentionGroups: ordem e contagem', () => {
  it('agrupa os quatro tipos na ordem fixa, com os itens de cada grupo', () => {
    const groups = attentionGroups(project({
      activeSessionId: 'sess-ativa',
      sessions: [
        session({ id: 'sess-ativa', title: 'Hoje' }),
        session({ id: 'sess-1', title: 'Kickoff', liveQuestions: [question()] })
      ],
      epics: [epic([feature([story(), story({ id: 's2', ...contested })])])],
      decisionLog: [decision({ status: 'revisiting' })]
    }));

    expect(groups.map(g => [g.group, g.items.length])).toEqual([
      ['unvalidated', 3],
      ['contested', 1],
      ['unansweredQuestions', 1],
      ['openDecisions', 1],
      ['prototypeScreenWithoutStory', 0],
      ['storyWithoutPrototypeScreen', 0]
    ]);
  });
});

describe('collectAttentionItems: protótipo e backlog (Fase 4)', () => {
  const protoScreen = (over: Partial<import('../types/discovery').PrototypeScreen> = {}): import('../types/discovery').PrototypeScreen => ({
    id: 'proto-screen-st-1', stepNumber: 1, title: 'Cadastro', actor: 'Analista',
    goal: 'Concluir o cadastro', fields: ['Campo: Nome'], primaryAction: 'Avançar',
    secondaryActions: [], storyTitles: ['Cadastrar fornecedor'], ...over
  });
  const protoVersion = (screens: import('../types/discovery').PrototypeScreen[]): import('../types/discovery').PrototypeVersion => ({
    version: 1, generatedAt: '2026-12-10T01:00:00.000Z', source: 'offline', origin: 'geração inicial', screens, html: '<html />'
  });
  const withPrototype = (screens: import('../types/discovery').PrototypeScreen[], epics: Epic[] = []) =>
    project({ sessions: [session({ id: 'sess-1', title: 'Kickoff', prototypeVersions: [protoVersion(screens)] })], epics });

  it('tela sem histórias vinculadas aparece no grupo de telas sem história, apontando para a sala', () => {
    const items = collectAttentionItems(withPrototype([protoScreen({ storyTitles: [] })]));

    const found = items.filter(i => i.group === 'prototypeScreenWithoutStory');
    expect(found).toHaveLength(1);
    expect(found[0].title).toContain('Cadastro');
    expect(found[0].destination.view).toBe('live_room');
    expect(found[0].destination.anchorId).toBe('sess-1');
    expect(found[0].origin.label).toBe('Kickoff');
  });

  it('tela cujas histórias não estão no backlog aparece com os títulos no detalhe', () => {
    const items = collectAttentionItems(withPrototype([protoScreen()]));

    const found = items.filter(i => i.group === 'prototypeScreenWithoutStory');
    expect(found).toHaveLength(1);
    expect(found[0].detail).toContain('Cadastrar fornecedor');
  });

  it('tela com ao menos uma história no backlog não precisa de atenção', () => {
    const items = collectAttentionItems(
      withPrototype([protoScreen()], [epic([feature([story({ title: 'Cadastrar fornecedor' })])])])
    );

    expect(items.filter(i => i.group === 'prototypeScreenWithoutStory')).toEqual([]);
  });

  it('história do backlog sem tela no protótipo aparece no grupo de histórias sem tela, apontando para o backlog', () => {
    const items = collectAttentionItems(
      withPrototype([protoScreen({ storyTitles: ['Outra história'] })], [epic([feature([story()])])])
    );

    const found = items.filter(i => i.group === 'storyWithoutPrototypeScreen');
    expect(found).toHaveLength(1);
    expect(found[0].title).toBe('Exportar relatório em PDF');
    expect(found[0].destination.view).toBe('backlog');
    expect(found[0].destination.anchorId).toBe('s1');
  });

  it('sem protótipo gerado, nenhum dos dois grupos aparece — nunca inventa itens', () => {
    const items = collectAttentionItems(project({ epics: [epic([feature([story()])])] }));

    expect(items.filter(i => i.group === 'prototypeScreenWithoutStory')).toEqual([]);
    expect(items.filter(i => i.group === 'storyWithoutPrototypeScreen')).toEqual([]);
  });
});
