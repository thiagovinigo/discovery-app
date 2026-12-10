import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyStoryRefinement,
  deriveStoryStatus,
  isRefinementEmpty,
  refineStory,
  refineStoryLocal
} from './storyRefinementService';
import { callAI } from './aiClient';
import { storageService } from './storageService';
import type { DiscoveryProject, Epic, MeetingSession, UserStory } from '../types/discovery';

vi.mock('./aiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('./aiClient')>();
  return { ...actual, callAI: vi.fn() };
});

const callAIMock = vi.mocked(callAI);

beforeEach(() => {
  localStorage.clear();
  callAIMock.mockReset();
});

const storyFixture = (overrides: Partial<UserStory> = {}): UserStory => ({
  id: 'story-1',
  featureId: 'feat-1',
  title: 'Conciliar extrato automaticamente',
  asA: 'analista financeiro',
  iWantTo: 'conciliar o extrato com um clique',
  soThat: 'eu não perca 4 dias no Excel',
  storyPoints: 3,
  acceptanceCriteria: [
    { id: 'ac-1', scenario: 'Divergência de centavos', given: 'o extrato tem divergência de centavos', when: 'eu concilio o lote', then: 'o lote não é bloqueado' }
  ],
  tasks: [
    { id: 'task-1', title: 'Criar endpoint de conciliação', type: 'backend', status: 'todo', estimatedHours: 6 },
    { id: 'task-2', title: 'Tela de revisão do lote', type: 'frontend', status: 'done', estimatedHours: 4 }
  ],
  evidenceQuote: {
    speaker: 'Ana, analista financeira',
    text: 'Eu gasto 4 dias no Excel batendo extrato.',
    sessionTitle: 'Entrevista 1',
    timestamp: '12:34'
  },
  ...overrides
});

const sessionFixture = (): MeetingSession =>
  ({
    id: 'sess-1',
    title: 'Entrevista 1',
    date: '2026-12-01T10:00:00.000Z',
    durationSeconds: 600,
    participants: ['Ana'],
    rawTranscript: [],
    summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
    liveQuestions: [],
    painPoints: [
      {
        id: 'pain-1',
        description: 'Bater o extrato no Excel leva 4 dias todo mês',
        severity: 'high',
        quote: 'Eu gasto 4 dias no Excel batendo extrato.',
        frequencyScore: 5
      }
    ],
    jtbds: [
      {
        id: 'jtbd-1',
        context: 'fechamento do mês',
        job: 'conciliar o extrato com um clique',
        outcome: 'não perder 4 dias no Excel',
        frequency: 'mensal'
      }
    ],
    mindMapNodes: [],
    mindMapEdges: [],
    userFlowSteps: []
  }) as unknown as MeetingSession;

const projectFixture = (): DiscoveryProject =>
  ({ id: 'proj-1', name: 'Projeto Teste', sessions: [sessionFixture()] }) as unknown as DiscoveryProject;

const epicsFixture = (story: UserStory): Epic[] => [
  {
    id: 'epic-1',
    title: 'Conciliação Inteligente',
    objective: 'Eliminar o trabalho manual de conciliação',
    businessValue: 'Reduzir 4 dias de trabalho manual por mês',
    status: 'ready_for_dev',
    features: [
      {
        id: 'feat-1',
        epicId: 'epic-1',
        title: 'Conciliação automática',
        description: 'Concilia extratos automaticamente',
        valueProposition: 'Tempo liberado para análise',
        effort: 'M',
        userStories: [story]
      }
    ]
  }
];

describe('deriveStoryStatus (status da história derivado das tasks — sem segunda fonte de verdade)', () => {
  it('história sem tasks fica em "A fazer"', () => {
    expect(deriveStoryStatus(storyFixture({ tasks: [] }))).toBe('todo');
  });

  it('todas as tasks concluídas → "Concluído"', () => {
    const story = storyFixture({
      tasks: [
        { id: 't1', title: 'A', type: 'backend', status: 'done' },
        { id: 't2', title: 'B', type: 'frontend', status: 'done' }
      ]
    });
    expect(deriveStoryStatus(story)).toBe('done');
  });

  it('uma task em andamento → "Em andamento"', () => {
    const story = storyFixture({
      tasks: [
        { id: 't1', title: 'A', type: 'backend', status: 'todo' },
        { id: 't2', title: 'B', type: 'frontend', status: 'in_progress' }
      ]
    });
    expect(deriveStoryStatus(story)).toBe('in_progress');
  });

  it('uma task concluída e o resto a fazer → "Em andamento"', () => {
    expect(deriveStoryStatus(storyFixture())).toBe('in_progress');
  });

  it('todas as tasks a fazer → "A fazer"', () => {
    const story = storyFixture({
      tasks: [{ id: 't1', title: 'A', type: 'backend', status: 'todo' }]
    });
    expect(deriveStoryStatus(story)).toBe('todo');
  });
});

describe('refineStoryLocal (regras locais, a partir dos dados reais)', () => {
  it('3Ws copiam os campos crus da história', () => {
    const refinement = refineStoryLocal(storyFixture());

    expect(refinement.source).toBe('local');
    expect(refinement.threeWs).toEqual({
      who: 'analista financeiro',
      what: 'conciliar o extrato com um clique',
      why: 'eu não perca 4 dias no Excel'
    });
  });

  it('campos vazios ficam vazios: nunca inventa conteúdo de exemplo', () => {
    const refinement = refineStoryLocal(
      storyFixture({ asA: '', iWantTo: '', soThat: '', acceptanceCriteria: [], tasks: [], evidenceQuote: undefined })
    );

    expect(refinement.threeWs).toEqual({ who: '', what: '', why: '' });
    expect(refinement.acceptanceCriteria).toEqual([]);
    expect(refinement.testScenarios).toEqual([]);
    expect(isRefinementEmpty(refinement)).toBe(true);
    expect(JSON.stringify(refinement)).not.toContain('Exemplo');
  });

  it('critérios existentes são mantidos e geram cenários de teste derivados', () => {
    const refinement = refineStoryLocal(storyFixture());

    expect(refinement.acceptanceCriteria.map(c => c.scenario)).toContain('Divergência de centavos');
    expect(refinement.testScenarios).toHaveLength(1);
    expect(refinement.testScenarios[0]).toContain('Divergência de centavos');
    expect(refinement.testScenarios[0]).toContain('o extrato tem divergência de centavos');
  });

  it('cenário incompleto (Dado/Quando/Então faltando) não gera cenário de teste inventado', () => {
    const story = storyFixture({
      acceptanceCriteria: [
        { id: 'ac-1', scenario: 'Cenário sem passos', given: '', when: '', then: '' }
      ]
    });
    const refinement = refineStoryLocal(story);

    expect(refinement.acceptanceCriteria).toHaveLength(1);
    expect(refinement.testScenarios).toEqual([]);
  });

  it('dor relacionada da sessão vira critério derivado, com a fala de origem', () => {
    const refinement = refineStoryLocal(storyFixture(), projectFixture());

    const derived = refinement.acceptanceCriteria.find(c => c.scenario.startsWith('Dor resolvida'));
    expect(derived).toBeDefined();
    expect(derived!.given).toContain('Eu gasto 4 dias no Excel batendo extrato.');
    expect(refinement.testScenarios.some(s => s.includes('Dor resolvida'))).toBe(true);
    expect(refinement.evidenceQuote).toContain('Eu gasto 4 dias no Excel batendo extrato.');
  });

  it('dor sem relação com a história não entra no refinamento', () => {
    const project = projectFixture();
    (project.sessions[0] as MeetingSession).painPoints = [
      {
        id: 'pain-9',
        description: 'O estacionamento do escritório vive lotado',
        severity: 'low',
        quote: 'Nunca acho vaga.',
        frequencyScore: 1
      }
    ];
    const refinement = refineStoryLocal(storyFixture(), project);

    expect(refinement.acceptanceCriteria.find(c => c.scenario.startsWith('Dor resolvida'))).toBeUndefined();
  });
});

describe('refineStory (com chave usa a IA; sem chave ou com falha usa as regras locais)', () => {
  it('sem chave não chama a IA e devolve o refinamento local', async () => {
    const result = await refineStory(storyFixture(), projectFixture());

    expect(callAIMock).not.toHaveBeenCalled();
    expect(result.aiAttempted).toBe(false);
    expect(result.aiFailed).toBe(false);
    expect(result.refinement.source).toBe('local');
    expect(result.refinement.threeWs.who).toBe('analista financeiro');
  });

  it('com chave e JSON válido devolve o refinamento da IA, sem inventar campos vazios', async () => {
    storageService.setApiKey('sk-teste');
    callAIMock.mockResolvedValue(
      JSON.stringify({
        threeWs: { who: 'analista financeiro', what: 'conciliar o extrato', why: '' },
        acceptanceCriteria: [
          { scenario: 'Lote sem divergência', given: 'o extrato está íntegro', when: 'eu concilio o lote', then: 'o lote é aprovado' }
        ],
        testScenarios: ['Validar o lote sem divergência em staging.']
      })
    );

    const result = await refineStory(storyFixture(), projectFixture());

    expect(callAIMock).toHaveBeenCalledTimes(1);
    expect(result.aiAttempted).toBe(true);
    expect(result.aiFailed).toBe(false);
    expect(result.refinement.source).toBe('ai');
    expect(result.refinement.threeWs).toEqual({ who: 'analista financeiro', what: 'conciliar o extrato', why: '' });
    expect(result.refinement.testScenarios).toContain('Validar o lote sem divergência em staging.');
    // O critério existente da história é preservado junto ao novo da IA.
    expect(result.refinement.acceptanceCriteria.map(c => c.scenario)).toContain('Divergência de centavos');
    expect(result.refinement.acceptanceCriteria.map(c => c.scenario)).toContain('Lote sem divergência');
  });

  it('com chave e falha da IA cai para as regras locais e sinaliza a falha', async () => {
    storageService.setApiKey('sk-teste');
    callAIMock.mockRejectedValue(new Error('projeto sem internet'));

    const result = await refineStory(storyFixture(), projectFixture());

    expect(result.aiAttempted).toBe(true);
    expect(result.aiFailed).toBe(true);
    expect(result.refinement.source).toBe('local');
    expect(result.refinement.threeWs.who).toBe('analista financeiro');
  });

  it('com chave e JSON inválido cai para as regras locais e sinaliza a falha', async () => {
    storageService.setApiKey('sk-teste');
    callAIMock.mockResolvedValue('isto não é JSON {');

    const result = await refineStory(storyFixture(), projectFixture());

    expect(result.aiFailed).toBe(true);
    expect(result.refinement.source).toBe('local');
  });

  it('a IA não consegue inventar critério sem nenhum campo preenchido', async () => {
    storageService.setApiKey('sk-teste');
    callAIMock.mockResolvedValue(
      JSON.stringify({
        threeWs: { who: 'analista financeiro', what: 'conciliar o extrato', why: 'não perder tempo' },
        acceptanceCriteria: [{ scenario: '', given: '', when: '', then: '' }],
        testScenarios: ['']
      })
    );

    const result = await refineStory(storyFixture({ acceptanceCriteria: [] }));

    expect(result.refinement.source).toBe('ai');
    expect(result.refinement.acceptanceCriteria).toEqual([]);
    expect(result.refinement.testScenarios).toEqual([]);
  });
});

describe('applyStoryRefinement (o PO aplica a proposta — nada é escrito em silêncio)', () => {
  it('grava o refinamento na história sem tocar nos campos crus', () => {
    const story = storyFixture();
    const refinement = refineStoryLocal(story, projectFixture());
    const epics = applyStoryRefinement(epicsFixture(story), 'story-1', refinement, { at: '2026-12-10T10:00:00.000Z' });

    const applied = epics[0].features[0].userStories[0];
    expect(applied.refinement).toEqual(refinement);
    expect(applied.asA).toBe('analista financeiro');
    expect(applied.iWantTo).toBe('conciliar o extrato com um clique');
    expect(applied.soThat).toBe('eu não perca 4 dias no Excel');
  });

  it('acrescenta os critérios novos sem duplicar os que já existem', () => {
    const story = storyFixture();
    const refinement = refineStoryLocal(story, projectFixture());
    const epics = applyStoryRefinement(epicsFixture(story), 'story-1', refinement, { at: '2026-12-10T10:00:00.000Z' });

    const applied = epics[0].features[0].userStories[0];
    const scenarios = applied.acceptanceCriteria.map(c => c.scenario);
    expect(scenarios).toContain('Divergência de centavos');
    expect(scenarios.filter(s => s === 'Divergência de centavos')).toHaveLength(1);
    expect(scenarios.some(s => s.startsWith('Dor resolvida'))).toBe(true);
  });

  it('carimba a origem com o autor do refinamento e registra a mudança no histórico', () => {
    const story = storyFixture();
    const refinement = refineStoryLocal(story, projectFixture());
    const epics = applyStoryRefinement(epicsFixture(story), 'story-1', refinement, { at: '2026-12-10T10:00:00.000Z' });

    const applied = epics[0].features[0].userStories[0];
    expect(applied.origin?.author).toBe('local');
    expect(applied.changes?.some(c => c.summary.includes('Refinamento aplicado'))).toBe(true);
  });

  it('história inexistente: o backlog volta inalterado', () => {
    const story = storyFixture();
    const epics = epicsFixture(story);
    const refinement = refineStoryLocal(story);

    expect(applyStoryRefinement(epics, 'story-inexistente', refinement, { at: '2026-12-10T10:00:00.000Z' })).toEqual(epics);
  });
});
