import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyChatEdit,
  applyChatEditWithAI,
  buildChatProposal,
  OFFLINE_CHAT_HELP,
  parseChatEdit
} from './prototypeChatService';
import { storageService } from './storageService';
import { callAI } from './aiClient';
import type { DiscoveryProject, MeetingSession, PrototypeScreen, PrototypeVersion } from '../types/discovery';

vi.mock('./aiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('./aiClient')>();
  return { ...actual, callAI: vi.fn() };
});

const callAIMock = vi.mocked(callAI);

const makeScreens = (): PrototypeScreen[] => [
  {
    id: 'sc-1',
    stepNumber: 1,
    title: 'Consultar fornecedor',
    actor: 'Comprador',
    goal: 'Validar fornecedor',
    fields: ['Campo: Fornecedor', 'Campo: CNPJ'],
    primaryAction: 'Confirmar e avançar para Etapa 2 →',
    secondaryActions: ['Salvar rascunho'],
    errorState: 'CNPJ inválido',
    storyTitles: ['Validar CNPJ']
  },
  {
    id: 'sc-2',
    stepNumber: 2,
    title: 'Emitir pedido de compra',
    actor: 'Comprador',
    goal: 'Emitir pedido',
    fields: ['Campo: Produto', 'Campo: Quantidade'],
    primaryAction: 'Finalizar fluxo com sucesso',
    secondaryActions: ['← Voltar para etapa anterior', 'Salvar rascunho'],
    storyTitles: []
  },
  {
    id: 'sc-3',
    stepNumber: 3,
    title: 'Revisão do pedido',
    actor: 'Comprador',
    goal: 'Revisar o pedido antes de enviar',
    fields: ['Campo: Observações'],
    primaryAction: 'Confirmar pedido',
    secondaryActions: ['Salvar rascunho'],
    storyTitles: []
  }
];

const makeVersion = (screens: PrototypeScreen[]): PrototypeVersion => ({
  version: 1,
  generatedAt: '2026-12-10T10:00:00Z',
  source: 'offline',
  origin: 'geração inicial',
  screens,
  html: '<!DOCTYPE html><html><body><h1>Wireframe</h1></body></html>'
});

const makeSession = (): MeetingSession => ({
  id: 'sess-chat',
  title: 'Entrevista Compras',
  date: '04/11/2026',
  durationSeconds: 0,
  participants: ['Comprador'],
  rawTranscript: [],
  summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [],
  painPoints: [],
  jtbds: [],
  mindMapNodes: [],
  mindMapEdges: [],
  userFlowSteps: []
});

const makeProject = (session: MeetingSession): DiscoveryProject => ({
  id: 'proj-chat',
  name: 'Portal Compras',
  description: 'Portal de compras para fornecedores',
  createdAt: '2026-11-04',
  updatedAt: '2026-12-10',
  sessions: [session],
  okrs: [],
  epics: [],
  prd: {
    id: 'prd-1',
    title: 'PRD',
    version: '0.1',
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
  decisionLog: [],
  personas: [],
  leanCanvas: {
    problem: [],
    existingAlternatives: [],
    customerSegments: [],
    earlyAdopters: [],
    uniqueValueProposition: '',
    highLevelConcept: '',
    solution: [],
    channels: [],
    revenueStreams: [],
    costStructure: [],
    keyMetrics: [],
    unfairAdvantage: ''
  },
  bugReports: []
});

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  callAIMock.mockReset();
});

describe('parseChatEdit (edição estruturada offline)', () => {
  it('renomeia a tela: "renomeie a tela X para Y"', () => {
    const parsed = parseChatEdit('renomeie a tela Consultar fornecedor para Consulta de fornecedores', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({
      kind: 'renameScreen',
      screenId: 'sc-1',
      screenTitle: 'Consultar fornecedor',
      newTitle: 'Consulta de fornecedores'
    });
  });

  it('renomeia a tela: "troca o título da tela X para Y"', () => {
    const parsed = parseChatEdit('troca o título da tela Emitir pedido de compra para Emitir pedido', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent.kind).toBe('renameScreen');
    expect(parsed.intent).toMatchObject({ screenId: 'sc-2', newTitle: 'Emitir pedido' });
  });

  it('adiciona campo, preservando a grafia digitada (CPF, não "Cpf")', () => {
    const parsed = parseChatEdit('adiciona o campo CPF na tela Consultar fornecedor', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({
      kind: 'addField',
      screenId: 'sc-1',
      screenTitle: 'Consultar fornecedor',
      field: 'Campo: CPF'
    });
  });

  it('remove campo, resolvendo o rótulo guardado ("Campo: CNPJ")', () => {
    const parsed = parseChatEdit('remova o campo CNPJ da tela Consultar fornecedor', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({
      kind: 'removeField',
      screenId: 'sc-1',
      screenTitle: 'Consultar fornecedor',
      field: 'Campo: CNPJ'
    });
  });

  it('troca um campo por outro ("troca o campo de CNPJ por CPF")', () => {
    const parsed = parseChatEdit('troca o campo de CNPJ por CPF na tela Consultar fornecedor', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({
      kind: 'renameField',
      screenId: 'sc-1',
      screenTitle: 'Consultar fornecedor',
      oldField: 'Campo: CNPJ',
      newField: 'Campo: CPF'
    });
  });

  it('troca um campo por outro sem dizer a tela, quando o campo existe numa só tela', () => {
    const parsed = parseChatEdit('troca o campo de CNPJ por CPF', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent.kind).toBe('renameField');
    expect(parsed.intent).toMatchObject({ screenId: 'sc-1' });
  });

  it('troca a ação primária: "a ação principal da tela X passa a ser ..." ', () => {
    const parsed = parseChatEdit(
      'a ação principal da tela Emitir pedido de compra passa a ser Enviar pedido para aprovação',
      makeScreens()
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({
      kind: 'changePrimaryAction',
      screenId: 'sc-2',
      screenTitle: 'Emitir pedido de compra',
      action: 'Enviar pedido para aprovação'
    });
  });

  it('reordena: "move a tela X para antes da tela Y"', () => {
    const parsed = parseChatEdit('move a tela Revisão do pedido para antes da tela Emitir pedido de compra', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({
      kind: 'moveScreen',
      screenId: 'sc-3',
      screenTitle: 'Revisão do pedido',
      targetId: 'sc-2',
      targetTitle: 'Emitir pedido de compra',
      position: 'before'
    });
  });

  it('reordena: "mova a tela X para depois da tela Y"', () => {
    const parsed = parseChatEdit('mova a tela Consultar fornecedor para depois da tela Emitir pedido de compra', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toMatchObject({ kind: 'moveScreen', screenId: 'sc-1', targetId: 'sc-2', position: 'after' });
  });

  it('renomeia a tela no infinitivo: "renomear a tela X para Y"', () => {
    const parsed = parseChatEdit('renomear a tela Consultar fornecedor para Consulta de fornecedores', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toMatchObject({ kind: 'renameScreen', screenId: 'sc-1', newTitle: 'Consulta de fornecedores' });
  });

  it('adiciona campo e tela no infinitivo: "adicionar o campo..." / "adicionar uma tela..."', () => {
    const addField = parseChatEdit('adicionar o campo CPF na tela Consultar fornecedor', makeScreens());
    expect(addField.ok).toBe(true);
    if (!addField.ok) return;
    expect(addField.intent).toMatchObject({ kind: 'addField', screenId: 'sc-1', field: 'Campo: CPF' });
    const addScreen = parseChatEdit('adicionar uma tela de Pagamento', makeScreens());
    expect(addScreen.ok).toBe(true);
    if (!addScreen.ok) return;
    expect(addScreen.intent).toEqual({ kind: 'addScreen', title: 'Pagamento', position: 'end' });
  });

  it('reordena no infinitivo: "mover a tela X para depois da tela Y"', () => {
    const parsed = parseChatEdit('mover a tela Consultar fornecedor para depois da tela Emitir pedido de compra', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toMatchObject({ kind: 'moveScreen', screenId: 'sc-1', targetId: 'sc-2', position: 'after' });
  });

  it('adiciona tela antes de finalizar, sem inventar campos', () => {
    const parsed = parseChatEdit('adiciona uma tela de revisão antes de finalizar', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({ kind: 'addScreen', title: 'Revisão', position: 'beforeLast' });
  });

  it('adiciona tela no final quando não há posição', () => {
    const parsed = parseChatEdit('adiciona uma tela de Pagamento', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({ kind: 'addScreen', title: 'Pagamento', position: 'end' });
  });

  it('adiciona tela antes de outra tela', () => {
    const parsed = parseChatEdit('adiciona uma tela de Pagamento antes da tela Revisão do pedido', makeScreens());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.intent).toEqual({
      kind: 'addScreen',
      title: 'Pagamento',
      position: 'before',
      targetId: 'sc-3',
      targetTitle: 'Revisão do pedido'
    });
  });

  it('comando não reconhecido devolve o que o chat offline consegue fazer, nunca um sucesso falso', () => {
    const parsed = parseChatEdit('deixa o botão principal verde', makeScreens());
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toContain('renomear');
    expect(parsed.message).toContain('campo');
    expect(parsed.message).toContain('ação principal');
    expect(parsed.message).toContain('mover');
    expect(parsed.message).toContain('tela nova');
  });

  it('tela inexistente devolve erro claro listando as telas que existem', () => {
    const parsed = parseChatEdit('renomeie a tela Pagamento para Cobrança', makeScreens());
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toContain('Não encontrei uma tela chamada "Pagamento"');
    expect(parsed.message).toContain('Consultar fornecedor');
    expect(parsed.message).toContain('Emitir pedido de compra');
  });

  it('campo inexistente devolve erro claro listando os campos da tela', () => {
    const parsed = parseChatEdit('remova o campo Telefone da tela Consultar fornecedor', makeScreens());
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toContain('não tem um campo "Telefone"');
    expect(parsed.message).toContain('Campo: CNPJ');
  });

  it('campo já existente não é adicionado de novo', () => {
    const parsed = parseChatEdit('adiciona o campo CNPJ na tela Consultar fornecedor', makeScreens());
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toContain('já tem o campo');
  });

  it('título ambíguo pede o título completo em vez de adivinhar', () => {
    const screens: PrototypeScreen[] = [
      { ...makeScreens()[0], id: 'sc-a', title: 'Cadastro' },
      { ...makeScreens()[1], id: 'sc-b', title: 'Cadastro de fornecedor' }
    ];
    const parsed = parseChatEdit('renomeie a tela Cad para Cadastro novo', screens);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.message).toContain('mais de uma tela');
    expect(parsed.message).toContain('Cadastro');
    expect(parsed.message).toContain('Cadastro de fornecedor');
  });

  it('mensagem vazia não vira comando', () => {
    expect(parseChatEdit('   ', makeScreens()).ok).toBe(false);
  });
});

describe('applyChatEdit (aplicação estruturada)', () => {
  it('renomear muda só o título e não muta as telas de entrada', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('renomeie a tela Consultar fornecedor para Consulta de fornecedores', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next, summary } = applyChatEdit(screens, parsed.intent);
    expect(next[0].title).toBe('Consulta de fornecedores');
    expect(next[1]).toEqual(screens[1]);
    expect(screens[0].title).toBe('Consultar fornecedor');
    expect(summary).toContain('Consulta de fornecedores');
  });

  it('adicionar campo acrescenta o rótulo no fim dos campos da tela', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('adiciona o campo CPF na tela Consultar fornecedor', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    expect(next[0].fields).toEqual(['Campo: Fornecedor', 'Campo: CNPJ', 'Campo: CPF']);
  });

  it('remover campo tira só aquele campo', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('remova o campo CNPJ da tela Consultar fornecedor', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    expect(next[0].fields).toEqual(['Campo: Fornecedor']);
  });

  it('trocar campo substitui o rótulo mantendo a posição', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('troca o campo de CNPJ por CPF na tela Consultar fornecedor', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    expect(next[0].fields).toEqual(['Campo: Fornecedor', 'Campo: CPF']);
  });

  it('trocar a ação primária muda só a ação', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('a ação principal da tela Emitir pedido de compra passa a ser Enviar pedido para aprovação', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    expect(next[1].primaryAction).toBe('Enviar pedido para aprovação');
    expect(next[1].fields).toEqual(screens[1].fields);
  });

  it('mover para antes reordena e renumera as etapas', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('move a tela Revisão do pedido para antes da tela Emitir pedido de compra', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    expect(next.map(s => s.id)).toEqual(['sc-1', 'sc-3', 'sc-2']);
    expect(next.map(s => s.stepNumber)).toEqual([1, 2, 3]);
    expect(next[1].title).toBe('Revisão do pedido');
  });

  it('mover para depois reordena e renumera as etapas', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('mova a tela Consultar fornecedor para depois da tela Emitir pedido de compra', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    expect(next.map(s => s.id)).toEqual(['sc-2', 'sc-1', 'sc-3']);
    expect(next.map(s => s.stepNumber)).toEqual([1, 2, 3]);
  });

  it('adicionar tela antes de finalizar cria a tela sem campos inventados', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('adiciona uma tela de revisão antes de finalizar', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    expect(next.map(s => s.title)).toEqual(['Consultar fornecedor', 'Emitir pedido de compra', 'Revisão', 'Revisão do pedido']);
    const added = next[2];
    expect(added.fields).toEqual([]);
    expect(added.storyTitles).toEqual([]);
    expect(added.stepNumber).toBe(3);
    expect(next.map(s => s.stepNumber)).toEqual([1, 2, 3, 4]);
  });

  it('adicionar tela no final cria a tela sem campos inventados', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('adiciona uma tela de Pagamento', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    const added = next[next.length - 1];
    expect(added.title).toBe('Pagamento');
    expect(added.fields).toEqual([]);
    expect(added.stepNumber).toBe(4);
  });
});

describe('buildChatProposal', () => {
  it('resume o que mudou com o diff das telas estruturadas', () => {
    const screens = makeScreens();
    const parsed = parseChatEdit('renomeie a tela Consultar fornecedor para Consulta de fornecedores', screens);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const { screens: next } = applyChatEdit(screens, parsed.intent);
    const proposal = buildChatProposal(makeVersion(screens), next, '<html>wireframe</html>', 'offline');
    expect(proposal.diff.hasChanges).toBe(true);
    expect(proposal.summary).toEqual(['Tela 1 alterada: título alterado']);
    expect(proposal.source).toBe('offline');
  });

  it('sem mudança estrutural, o resumo diz que só o HTML mudou', () => {
    const screens = makeScreens();
    const proposal = buildChatProposal(makeVersion(screens), screens, '<html>novo</html>', 'ai');
    expect(proposal.diff.hasChanges).toBe(false);
    expect(proposal.summary).toEqual([
      'HTML alterado pela IA conforme a sua mensagem (as telas estruturadas não mudaram).'
    ]);
  });
});

describe('applyChatEditWithAI (orquestração com fallback offline)', () => {
  const session = makeSession();
  const project = makeProject(session);

  it('sem chave, comando reconhecido vira proposta offline com o wireframe remontado', async () => {
    const screens = makeScreens();
    const outcome = await applyChatEditWithAI(
      makeVersion(screens),
      'renomeie a tela Consultar fornecedor para Consulta de fornecedores',
      project,
      session
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.proposal.source).toBe('offline');
    expect(outcome.proposal.screens[0].title).toBe('Consulta de fornecedores');
    expect(outcome.proposal.html).toContain('Consulta de fornecedores');
    expect(outcome.proposal.html).toContain('<html');
    expect(outcome.proposal.summary).toEqual(['Tela 1 alterada: título alterado']);
    expect(callAIMock).not.toHaveBeenCalled();
  });

  it('sem chave, comando não reconhecido devolve a ajuda sem proposta e sem sucesso falso', async () => {
    const outcome = await applyChatEditWithAI(makeVersion(makeScreens()), 'deixa o botão principal verde', project, session);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.message).toBe(OFFLINE_CHAT_HELP);
    expect(callAIMock).not.toHaveBeenCalled();
  });

  it('com chave, comando reconhecido usa o HTML da IA e mantém as telas editadas', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockResolvedValue('<!DOCTYPE html><html><body><h1>Consulta de fornecedores</h1></body></html>');
    const screens = makeScreens();
    const outcome = await applyChatEditWithAI(
      makeVersion(screens),
      'renomeie a tela Consultar fornecedor para Consulta de fornecedores',
      project,
      session
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.proposal.source).toBe('ai');
    expect(outcome.proposal.html).toContain('Consulta de fornecedores');
    expect(outcome.proposal.screens[0].title).toBe('Consulta de fornecedores');
    expect(callAIMock).toHaveBeenCalledTimes(1);
    const prompt = String(callAIMock.mock.calls[0][0].userPrompt);
    expect(prompt).toContain('renomeie a tela Consultar fornecedor');
    expect(prompt).toContain('Consulta de fornecedores');
  });

  it('com chave, IA devolvendo HTML inválido cai para o wireframe offline sem perder a edição', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockResolvedValue('desculpe, não consegui gerar o HTML');
    const screens = makeScreens();
    const outcome = await applyChatEditWithAI(
      makeVersion(screens),
      'adiciona o campo CPF na tela Consultar fornecedor',
      project,
      session
    );
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.proposal.source).toBe('offline');
    expect(outcome.proposal.notice).toContain('IA');
    expect(outcome.proposal.screens[0].fields).toContain('Campo: CPF');
    expect(outcome.proposal.html).toContain('Campo: CPF');
    expect(outcome.proposal.html).toContain('<html');
  });

  it('com chave, falha da IA cai para o wireframe offline sem perder a edição nem os dados', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockRejectedValue(new Error('falha de rede'));
    const screens = makeScreens();
    const version = makeVersion(screens);
    const outcome = await applyChatEditWithAI(version, 'remova o campo CNPJ da tela Consultar fornecedor', project, session);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.proposal.source).toBe('offline');
    expect(outcome.proposal.screens[0].fields).toEqual(['Campo: Fornecedor']);
    expect(outcome.proposal.html).toContain('<html');
    // A versão de entrada não foi tocada.
    expect(version.screens[0].fields).toEqual(['Campo: Fornecedor', 'Campo: CNPJ']);
  });

  it('com chave, comando fora do alcance offline pede o HTML à IA e mantém as telas', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockResolvedValue('<!DOCTYPE html><html><body><button style="background:green">Finalizar</button></body></html>');
    const screens = makeScreens();
    const outcome = await applyChatEditWithAI(makeVersion(screens), 'deixa o botão principal verde', project, session);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.proposal.source).toBe('ai');
    expect(outcome.proposal.html).toContain('green');
    expect(outcome.proposal.screens).toEqual(screens);
    expect(outcome.proposal.summary).toEqual([
      'HTML alterado pela IA conforme a sua mensagem (as telas estruturadas não mudaram).'
    ]);
  });

  it('com chave, o HTML da IA no chat é saneado antes de virar proposta', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockResolvedValue(
      '<!DOCTYPE html><html><body><button style="background:green">Finalizar</button>' +
        '<script>alert(document.cookie)</script><a href="javascript:alert(2)">x</a></body></html>'
    );
    const screens = makeScreens();
    const outcome = await applyChatEditWithAI(makeVersion(screens), 'deixa o botão principal verde', project, session);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.proposal.source).toBe('ai');
    expect(outcome.proposal.html).toContain('green');
    expect(outcome.proposal.html).not.toContain('<script');
    expect(outcome.proposal.html).not.toContain('javascript:');
    expect(outcome.proposal.html).not.toContain('document.cookie');
  });

  it('com chave, comando fora do alcance offline e IA falhando devolve a ajuda, sem sucesso falso', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockRejectedValue(new Error('falha de rede'));
    const outcome = await applyChatEditWithAI(makeVersion(makeScreens()), 'deixa o botão principal verde', project, session);
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.message).toContain('renomear');
    expect(outcome.message).toContain('IA');
  });
});
