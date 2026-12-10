import { describe, expect, it } from 'vitest';
import { applyProposals } from './backlogProposals';
import {
  dedupeProposalsAgainstPending,
  proposePrototypeChangesToBacklog,
  regenerateStaleScreen,
  syncBacklogChangeToPrototype
} from './prototypeBacklogSyncService';
import type { Proposal } from './backlogProposals';
import type {
  DiscoveryProject,
  Epic,
  Feature,
  MeetingSession,
  PrototypeScreen,
  PrototypeVersion,
  StoryMapCard,
  UserFlowStep,
  UserStory
} from '../types/discovery';

// ---------------------------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------------------------

const screen = (over: Partial<PrototypeScreen> = {}): PrototypeScreen => ({
  id: 'proto-screen-st-1',
  stepNumber: 1,
  title: 'Cadastro',
  actor: 'Analista',
  goal: 'Concluir "Cadastro" sem bloqueios operacionais',
  fields: ['Campo: Nome'],
  primaryAction: 'Confirmar e avançar para Etapa 2 →',
  secondaryActions: ['Salvar rascunho'],
  storyTitles: ['Cadastrar fornecedor'],
  ...over
});

const version = (n: number, screens: PrototypeScreen[], over: Partial<PrototypeVersion> = {}): PrototypeVersion => ({
  version: n,
  generatedAt: `2026-12-10T0${n}:00:00.000Z`,
  source: 'offline',
  origin: n === 1 ? 'geração inicial' : 'chat',
  screens,
  html: `<html>v${n}</html>`,
  ...over
});

const step = (over: Partial<UserFlowStep> = {}): UserFlowStep => ({
  id: 'st-1',
  stepNumber: 1,
  title: 'Cadastro',
  actor: 'Analista',
  systemAction: '',
  frictionLevel: 'smooth',
  ...over
});

const card = (over: Partial<StoryMapCard> = {}): StoryMapCard => ({
  id: 'sm-1',
  stepId: 'st-1',
  title: 'Cadastrar fornecedor',
  asA: 'Analista',
  iWantTo: 'cadastrar o fornecedor',
  soThat: 'manter o cadastro atualizado',
  release: 'mvp',
  ...over
});

const story = (over: Partial<UserStory> = {}): UserStory => ({
  id: 's1',
  featureId: 'f1',
  title: 'Cadastrar fornecedor',
  asA: 'Analista',
  iWantTo: 'cadastrar o fornecedor',
  soThat: 'manter o cadastro atualizado',
  acceptanceCriteria: [],
  tasks: [],
  ...over
});

const feature = (stories: UserStory[], over: Partial<Feature> = {}): Feature => ({
  id: 'f1',
  epicId: 'e1',
  title: 'Gestão',
  description: 'd',
  valueProposition: 'v',
  effort: 'M',
  userStories: stories,
  ...over
});

const epic = (features: Feature[], over: Partial<Epic> = {}): Epic => ({
  id: 'e1',
  title: 'Relatórios',
  objective: 'obj',
  businessValue: 'bv',
  status: 'discovery',
  features,
  ...over
});

const session = (over: Partial<MeetingSession> = {}): MeetingSession =>
  ({
    id: 'sess-1',
    title: 'Entrevista',
    date: '01/01/2026',
    durationSeconds: 0,
    participants: [],
    rawTranscript: [],
    summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
    liveQuestions: [],
    painPoints: [],
    jtbds: [],
    mindMapNodes: [],
    mindMapEdges: [],
    userFlowSteps: [],
    ...over
  }) as MeetingSession;

const project = (over: Partial<DiscoveryProject> = {}): DiscoveryProject =>
  ({
    id: 'p1',
    name: 'P',
    description: '',
    createdAt: '2026-01-01',
    updatedAt: '2026-01-01',
    sessions: [],
    okrs: [],
    epics: [],
    prd: {},
    leanCanvas: {},
    decisionLog: [],
    ...over
  }) as unknown as DiscoveryProject;

const v1Screens = (): PrototypeScreen[] => [
  screen(),
  screen({
    id: 'proto-screen-st-2',
    stepNumber: 2,
    title: 'Pagamento',
    goal: 'Concluir "Pagamento" sem bloqueios operacionais',
    fields: ['Campo: Valor'],
    primaryAction: 'Finalizar fluxo com sucesso',
    storyTitles: ['Pagar fatura']
  })
];

// ---------------------------------------------------------------------------------------------
// Protótipo → backlog
// ---------------------------------------------------------------------------------------------

describe('proposePrototypeChangesToBacklog: tela adicionada', () => {
  it('propõe criar as histórias da tela nova, com origem e citação da mudança', () => {
    const oldV = version(1, v1Screens());
    const added = screen({
      id: 'proto-screen-st-3',
      stepNumber: 3,
      title: 'Revisão',
      goal: 'Revisar os dados antes de finalizar',
      fields: ['Campo: Resumo'],
      primaryAction: 'Finalizar fluxo com sucesso',
      storyTitles: ['Revisar dados antes de finalizar']
    });
    const newV = version(2, [...v1Screens(), added]);

    const { proposals, skipped } = proposePrototypeChangesToBacklog(project(), 'sess-1', oldV, newV);

    expect(skipped).toEqual([]);
    expect(proposals).toHaveLength(1);
    const [p] = proposals;
    expect(p.kind).toBe('add');
    expect(p.detail).toContain('Revisão');
    expect(p.detail).toContain('v2');
    // Sem épico do story map no backlog, a proposta cria o épico com a história dentro.
    expect(p.level).toBe('epic');
    const item = (p as Extract<Proposal, { kind: 'add' }>).item as Epic;
    expect(item.features[0].userStories.map(s => s.title)).toEqual(['Revisar dados antes de finalizar']);
  });

  it('tela nova cujas histórias já estão no backlog não gera proposta', () => {
    const oldV = version(1, v1Screens());
    const added = screen({
      id: 'proto-screen-st-3',
      stepNumber: 3,
      title: 'Revisão',
      storyTitles: ['Cadastrar fornecedor']
    });
    const newV = version(2, [...v1Screens(), added]);
    const p = project({ epics: [epic([feature([story()])])] });

    const { proposals } = proposePrototypeChangesToBacklog(p, 'sess-1', oldV, newV);

    expect(proposals).toEqual([]);
  });

  it('tela criada pelo chat, sem histórias vinculadas, vira história com o título da tela', () => {
    const oldV = version(1, v1Screens());
    const added = screen({
      id: 'proto-screen-chat-abc',
      stepNumber: 3,
      title: 'Revisão',
      goal: 'Definir o objetivo desta tela',
      fields: [],
      primaryAction: 'Avançar',
      storyTitles: []
    });
    const newV = version(2, [...v1Screens(), added]);

    const { proposals } = proposePrototypeChangesToBacklog(project(), 'sess-1', oldV, newV);

    expect(proposals).toHaveLength(1);
    const item = (proposals[0] as Extract<Proposal, { kind: 'add' }>).item as Epic;
    expect(item.features[0].userStories.map(s => s.title)).toEqual(['Revisão']);
    expect(proposals[0].detail).toContain("Tela 'Revisão' adicionada na v2 do protótipo");
  });

  it('tela adicionada sem título real é ignorada com motivo, sem inventar história', () => {
    const oldV = version(1, v1Screens());
    const added = screen({ id: 'proto-screen-chat-abc', stepNumber: 3, title: '   ', fields: [], storyTitles: [] });
    const newV = version(2, [...v1Screens(), added]);

    const { proposals, skipped } = proposePrototypeChangesToBacklog(project(), 'sess-1', oldV, newV);

    expect(proposals).toEqual([]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0].reason).toMatch(/sem título/i);
  });
});

describe('proposePrototypeChangesToBacklog: tela removida', () => {
  it('propõe excluir a história correspondente, sem aplicar nada', () => {
    const oldV = version(1, v1Screens());
    const newV = version(2, [v1Screens()[0]]);
    const before = project({ epics: [epic([feature([story(), story({ id: 's2', title: 'Pagar fatura' })])])] });

    const { proposals } = proposePrototypeChangesToBacklog(before, 'sess-1', oldV, newV);

    expect(proposals).toHaveLength(1);
    const [p] = proposals;
    expect(p.kind).toBe('delete');
    expect(p.level).toBe('story');
    expect((p as Extract<Proposal, { kind: 'delete' }>).targetId).toBe('s2');
    expect(p.detail).toContain('Pagamento');
    expect(p.detail).toContain('v2');
    // Nada aplicado: o projeto continua intacto.
    expect(before.epics[0].features[0].userStories).toHaveLength(2);
  });

  it('não propõe excluir quando outra tela da versão nova ainda usa a história', () => {
    const oldV = version(1, v1Screens());
    const moved = screen({
      id: 'proto-screen-st-3',
      stepNumber: 3,
      title: 'Confirmação',
      storyTitles: ['Pagar fatura']
    });
    // A tela 2 saiu, mas a história continua referenciada pela tela 3.
    const newV = version(2, [v1Screens()[0], moved]);
    const p = project({ epics: [epic([feature([story({ id: 's2', title: 'Pagar fatura' })])])] });

    const { proposals, skipped } = proposePrototypeChangesToBacklog(p, 'sess-1', oldV, newV);

    expect(proposals).toEqual([]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0].reason).toMatch(/outra tela/i);
  });

  it('tela removida sem história no backlog não gera proposta', () => {
    const oldV = version(1, v1Screens());
    const newV = version(2, [v1Screens()[0]]);

    const { proposals } = proposePrototypeChangesToBacklog(project(), 'sess-1', oldV, newV);

    expect(proposals).toEqual([]);
  });
});

describe('proposePrototypeChangesToBacklog: tela alterada', () => {
  it('renomear a tela e adicionar campo propõe atualizar a história correspondente', () => {
    const oldV = version(1, v1Screens());
    const renamed = screen({
      title: 'Cadastro de fornecedor',
      fields: ['Campo: Nome', 'Campo: CNPJ']
    });
    const newV = version(2, [renamed, v1Screens()[1]]);
    const p = project({
      epics: [epic([feature([story({ id: 's9', title: 'Cadastro', asA: 'Analista' })])])]
    });

    const { proposals } = proposePrototypeChangesToBacklog(p, 'sess-1', oldV, newV);

    expect(proposals).toHaveLength(1);
    const [proposal] = proposals;
    expect(proposal.kind).toBe('update');
    const update = proposal as Extract<Proposal, { kind: 'update' }>;
    expect(update.targetId).toBe('s9');
    expect(update.patch.title).toBe('Cadastro de fornecedor');
    expect(update.changes.some(c => c.field === 'title' && c.after === 'Cadastro de fornecedor')).toBe(true);
    expect(update.changes.some(c => c.field === 'acceptanceCriteria')).toBe(true);
    expect(update.detail).toContain('v2');
  });

  it('alteração já aplicada não gera proposta de novo', () => {
    const oldV = version(1, v1Screens());
    const renamed = screen({ title: 'Cadastro de fornecedor', fields: ['Campo: Nome', 'Campo: CNPJ'] });
    const newV = version(2, [renamed, v1Screens()[1]]);
    const existing = story({
      id: 's9',
      title: 'Cadastro de fornecedor',
      acceptanceCriteria: [
        {
          id: 'ac-proto-proto-screen-st-1-2',
          scenario: 'Protótipo v2 — Tela 1 alterada: título alterado, campo “Campo: CNPJ” adicionado',
          given: 'que Analista está na tela "Cadastro de fornecedor"',
          when: 'preenche "Campo: CNPJ"',
          then: 'o sistema responde conforme o protótipo v2'
        }
      ]
    });
    const p = project({ epics: [epic([feature([existing])])] });

    const { proposals } = proposePrototypeChangesToBacklog(p, 'sess-1', oldV, newV);

    expect(proposals).toEqual([]);
  });

  it('tela alterada sem história correspondente é ignorada com motivo', () => {
    const oldV = version(1, v1Screens());
    const renamed = screen({ title: 'Cadastro de fornecedor' });
    const newV = version(2, [renamed, v1Screens()[1]]);

    const { proposals, skipped } = proposePrototypeChangesToBacklog(project(), 'sess-1', oldV, newV);

    expect(proposals).toEqual([]);
    expect(skipped).toHaveLength(1);
    expect(skipped[0].reason).toMatch(/sem história correspondente/i);
  });

  it('gerar propostas não altera o projeto', () => {
    const oldV = version(1, v1Screens());
    const newV = version(2, [v1Screens()[0]]);
    const before = project({ epics: [epic([feature([story({ id: 's2', title: 'Pagar fatura' })])])] });
    const snapshot = JSON.stringify(before);

    proposePrototypeChangesToBacklog(before, 'sess-1', oldV, newV);

    expect(JSON.stringify(before)).toBe(snapshot);
  });
});

describe('dedupeProposalsAgainstPending', () => {
  it('não repete proposta com o mesmo id já pendente na revisão', () => {
    const pending: Proposal[] = [
      { id: 'delete:story:s2', kind: 'delete', level: 'story', label: 'Pagar fatura', targetId: 's2' }
    ];
    const fresh: Proposal[] = [
      { id: 'delete:story:s2', kind: 'delete', level: 'story', label: 'Pagar fatura', targetId: 's2' },
      { id: 'add:story:f1:nova', kind: 'add', level: 'story', label: 'Nova', parentId: 'f1', item: story({ id: 'sx', title: 'Nova' }) }
    ];

    expect(dedupeProposalsAgainstPending(fresh, pending).map(p => p.id)).toEqual(['add:story:f1:nova']);
    expect(dedupeProposalsAgainstPending(fresh, null)).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------------------------
// Backlog → protótipo: marcação de tela desatualizada
// ---------------------------------------------------------------------------------------------

describe('syncBacklogChangeToPrototype', () => {
  const baseSession = () =>
    session({
      userFlowSteps: [step(), step({ id: 'st-2', stepNumber: 2, title: 'Pagamento' })],
      prototypeVersions: [version(1, v1Screens())],
      prototype: {
        generatedAt: '2026-12-10T01:00:00.000Z',
        source: 'offline',
        screens: v1Screens(),
        html: '<html>v1</html>'
      }
    });

  it('história excluída marca a tela correspondente como desatualizada', () => {
    const before = [epic([feature([story(), story({ id: 's2', title: 'Pagar fatura' })])])];
    const p = project({ sessions: [baseSession()], epics: [epic([feature([story()])])] });

    const next = syncBacklogChangeToPrototype(p, before);
    const stale = next.sessions[0].prototypeStaleScreens ?? [];

    expect(stale).toHaveLength(1);
    expect(stale[0]).toEqual({ screenId: 'proto-screen-st-2', storyTitle: 'Pagar fatura', reason: 'deleted' });
    // As outras telas não são tocadas.
    expect(next.sessions[0].prototypeVersions).toHaveLength(1);
  });

  it('história renomeada marca a tela com o título novo', () => {
    const before = [epic([feature([story()])])];
    const renamed = story({ title: 'Cadastrar cliente' });
    const p = project({ sessions: [baseSession()], epics: [epic([feature([renamed])])] });

    const next = syncBacklogChangeToPrototype(p, before);
    const stale = next.sessions[0].prototypeStaleScreens ?? [];

    expect(stale).toHaveLength(1);
    expect(stale[0]).toEqual({
      screenId: 'proto-screen-st-1',
      storyTitle: 'Cadastrar fornecedor',
      reason: 'renamed',
      newTitle: 'Cadastrar cliente'
    });
  });

  it('história que volta a corresponder limpa a marcação', () => {
    const before = [epic([feature([story()])])];
    const sess = baseSession();
    sess.prototypeStaleScreens = [{ screenId: 'proto-screen-st-1', storyTitle: 'Cadastrar fornecedor', reason: 'deleted' }];
    const p = project({ sessions: [sess], epics: [epic([feature([story()])])] });

    const next = syncBacklogChangeToPrototype(p, before);

    expect(next.sessions[0].prototypeStaleScreens ?? []).toEqual([]);
  });

  it('sessão sem protótipo e dados antigos sem versões não quebram', () => {
    const before: Epic[] = [];
    const plain = session();
    const legacy = session({
      prototype: {
        generatedAt: '2026-12-10T01:00:00.000Z',
        source: 'offline',
        screens: v1Screens(),
        html: '<html>v1</html>'
      }
    });
    const p = project({ sessions: [plain, legacy], epics: [] });

    const next = syncBacklogChangeToPrototype(p, before);

    expect(next.sessions[0].prototypeStaleScreens).toBeUndefined();
    // A sessão legada migra para v1 na leitura e continua sem marcação.
    expect(next.sessions[1].prototypeStaleScreens ?? []).toEqual([]);
  });

  it('não marca nada quando só o texto da história mudou sem trocar o título', () => {
    const before = [epic([feature([story()])])];
    const edited = story({ iWantTo: 'cadastrar o fornecedor com CNPJ' });
    const p = project({ sessions: [baseSession()], epics: [epic([feature([edited])])] });

    const next = syncBacklogChangeToPrototype(p, before);

    expect(next.sessions[0].prototypeStaleScreens ?? []).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// Regenerar tela desatualizada
// ---------------------------------------------------------------------------------------------

describe('regenerateStaleScreen', () => {
  const staleSession = () =>
    session({
      userFlowSteps: [step(), step({ id: 'st-2', stepNumber: 2, title: 'Pagamento' })],
      storyMapCards: [
        card(),
        card({ id: 'sm-2', stepId: 'st-2', title: 'Pagar fatura', asA: 'Analista', iWantTo: 'pagar a fatura', soThat: 'quitar o débito' })
      ],
      prototypeVersions: [version(1, v1Screens())],
      prototype: {
        generatedAt: '2026-12-10T01:00:00.000Z',
        source: 'offline',
        screens: v1Screens(),
        html: '<html>v1</html>'
      },
      prototypeStaleScreens: [{ screenId: 'proto-screen-st-2', storyTitle: 'Pagar fatura', reason: 'deleted' }]
    });

  it('regenera a tela criando nova versão com origin mudança no backlog e limpa a marcação', () => {
    const { session: next, rebuilt } = regenerateStaleScreen(staleSession(), 'P', 'proto-screen-st-2');

    expect(rebuilt).toBe(true);
    expect(next.prototypeVersions).toHaveLength(2);
    expect(next.prototypeVersions![1].origin).toBe('mudança no backlog');
    const screen2 = next.prototypeVersions![1].screens.find(s => s.id === 'proto-screen-st-2')!;
    // A história excluída não aparece mais entre as histórias da tela.
    expect(screen2.storyTitles).not.toContain('Pagar fatura');
    // A outra tela continua igual.
    expect(next.prototypeVersions![1].screens.find(s => s.id === 'proto-screen-st-1')!.title).toBe('Cadastro');
    expect(next.prototypeStaleScreens ?? []).toEqual([]);
  });

  it('tela renomeada no backlog passa a ter o título novo na tela regenerada', () => {
    const sess = staleSession();
    sess.prototypeStaleScreens = [
      { screenId: 'proto-screen-st-1', storyTitle: 'Cadastrar fornecedor', reason: 'renamed', newTitle: 'Cadastrar cliente' }
    ];
    const { session: next, rebuilt } = regenerateStaleScreen(sess, 'P', 'proto-screen-st-1');

    expect(rebuilt).toBe(true);
    const screen1 = next.prototypeVersions![1].screens.find(s => s.id === 'proto-screen-st-1')!;
    expect(screen1.storyTitles).toEqual(['Cadastrar cliente']);
    expect(next.prototypeStaleScreens ?? []).toEqual([]);
  });

  it('tela sem marcação não é regenerada', () => {
    const sess = staleSession();
    sess.prototypeStaleScreens = [];

    const { session: next, rebuilt } = regenerateStaleScreen(sess, 'P', 'proto-screen-st-1');

    expect(rebuilt).toBe(false);
    expect(next.prototypeVersions).toHaveLength(1);
  });

  it('etapa removida da jornada não permite regenerar a tela', () => {
    const sess = staleSession();
    sess.userFlowSteps = [step()];

    const { session: next, rebuilt } = regenerateStaleScreen(sess, 'P', 'proto-screen-st-2');

    expect(rebuilt).toBe(false);
    expect(next.prototypeVersions).toHaveLength(1);
    // A marcação continua: a tela segue desatualizada.
    expect(next.prototypeStaleScreens).toHaveLength(1);
  });

  it('aplicar as propostas aceitas não muda o backlog sem passar pela revisão', () => {
    const oldV = version(1, v1Screens());
    const newV = version(2, [v1Screens()[0]]);
    const before = project({ epics: [epic([feature([story(), story({ id: 's2', title: 'Pagar fatura' })])])] });
    const { proposals } = proposePrototypeChangesToBacklog(before, 'sess-1', oldV, newV);

    // Sem aceitar nada, o backlog não muda.
    const untouched = applyProposals(
      { okrs: before.okrs, epics: before.epics, prd: before.prd },
      proposals,
      [],
      { at: '2026-12-10T12:00:00.000Z', sessionId: 'sess-1', author: 'local' }
    );
    expect(untouched.epics[0].features[0].userStories).toHaveLength(2);

    // Aceitando a exclusão, a história some — e só ela.
    const applied = applyProposals(
      { okrs: before.okrs, epics: before.epics, prd: before.prd },
      proposals,
      proposals.map(p => p.id),
      { at: '2026-12-10T12:00:00.000Z', sessionId: 'sess-1', author: 'local' }
    );
    expect(applied.epics[0].features[0].userStories.map(s => s.title)).toEqual(['Cadastrar fornecedor']);
  });
});
