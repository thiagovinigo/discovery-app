import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrototypeChatPanel } from './PrototypeChatPanel';
import { storageService } from '../services/storageService';
import { callAI } from '../services/aiClient';
import type { DiscoveryProject, MeetingSession, PrototypeScreen, PrototypeVersion } from '../types/discovery';

vi.mock('../services/aiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/aiClient')>();
  return { ...actual, callAI: vi.fn() };
});

const callAIMock = vi.mocked(callAI);

afterEach(cleanup);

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
    fields: ['Campo: Produto'],
    primaryAction: 'Finalizar fluxo com sucesso',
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

const renderPanel = () => {
  const session = makeSession();
  const onApplyProposal = vi.fn();
  const onRestoreVersion = vi.fn();
  render(
    <PrototypeChatPanel
      project={makeProject(session)}
      session={session}
      currentVersion={makeVersion(makeScreens())}
      onApplyProposal={onApplyProposal}
      onRestoreVersion={onRestoreVersion}
    />
  );
  return { onApplyProposal, onRestoreVersion };
};

const sendMessage = async (text: string) => {
  fireEvent.change(screen.getByLabelText(/Mensagem para o chat do protótipo/i), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: /Enviar/i }));
};

describe('PrototypeChatPanel (Fase 3 — protótipo vivo)', () => {
  it('sem chave, avisa o modo offline e mostra a proposta sem aplicar nada sozinho', async () => {
    const { onApplyProposal } = renderPanel();

    expect(screen.getByText(/Sem chave de IA: edição estruturada por regras locais/i)).toBeTruthy();

    await sendMessage('renomeie a tela Consultar fornecedor para Consulta de fornecedores');

    expect(await screen.findByText(/Proposta de alteração/i)).toBeTruthy();
    expect(screen.getByText('Tela 1 alterada: título alterado')).toBeTruthy();
    expect(screen.getByText(/offline — regras locais/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Aplicar alteração/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descartar/i })).toBeTruthy();
    // Nada é aplicado sem confirmação.
    expect(onApplyProposal).not.toHaveBeenCalled();
  });

  it('Aplicar alteração chama o pai com a proposta offline e expõe o desfazer para a v1', async () => {
    const { onApplyProposal, onRestoreVersion } = renderPanel();

    await sendMessage('adiciona o campo CPF na tela Consultar fornecedor');
    await screen.findByText(/Proposta de alteração/i);
    fireEvent.click(screen.getByRole('button', { name: /Aplicar alteração/i }));

    expect(onApplyProposal).toHaveBeenCalledTimes(1);
    const proposal = onApplyProposal.mock.calls[0][0];
    expect(proposal.source).toBe('offline');
    expect(proposal.screens[0].fields).toContain('Campo: CPF');
    expect(proposal.html).toContain('Campo: CPF');
    expect(proposal.summary).toEqual(['Tela 1 alterada: campo “Campo: CPF” adicionado']);
    expect(screen.getByText(/Alteração aplicada como nova versão/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Desfazer \(voltar para a v1\)/i }));
    expect(onRestoreVersion).toHaveBeenCalledWith(1);
  });

  it('Descartar remove a proposta sem aplicar nada', async () => {
    const { onApplyProposal } = renderPanel();

    await sendMessage('renomeie a tela Consultar fornecedor para Consulta de fornecedores');
    await screen.findByText(/Proposta de alteração/i);
    fireEvent.click(screen.getByRole('button', { name: /Descartar/i }));

    expect(onApplyProposal).not.toHaveBeenCalled();
    expect(screen.queryByText(/Proposta de alteração/i)).toBeNull();
    expect(screen.getByText(/Proposta descartada — o protótipo não mudou/i)).toBeTruthy();
  });

  it('comando não reconhecido mostra a ajuda e não gera proposta', async () => {
    const { onApplyProposal } = renderPanel();

    await sendMessage('deixa o botão principal verde');

    expect(await screen.findByText(/Não consegui aplicar esse pedido sem IA/i)).toBeTruthy();
    expect(screen.queryByText(/Proposta de alteração/i)).toBeNull();
    expect(onApplyProposal).not.toHaveBeenCalled();
  });

  it('com chave, pedido fora do alcance offline usa a IA e a proposta diz que foi gerada com IA', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockResolvedValue('<!DOCTYPE html><html><body><button style="background:green">Finalizar</button></body></html>');
    const { onApplyProposal } = renderPanel();

    expect(screen.queryByText(/Sem chave de IA/i)).toBeNull();
    await sendMessage('deixa o botão principal verde');

    expect(await screen.findByText(/Proposta de alteração/i)).toBeTruthy();
    expect(screen.getByText(/gerada com IA/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Aplicar alteração/i }));
    expect(onApplyProposal).toHaveBeenCalledTimes(1);
    expect(onApplyProposal.mock.calls[0][0].source).toBe('ai');
    expect(onApplyProposal.mock.calls[0][0].html).toContain('green');
  });

  it('com chave e IA falhando, o comando reconhecido cai para o wireframe offline com aviso', async () => {
    storageService.setApiKey('sk-test');
    callAIMock.mockRejectedValue(new Error('falha de rede'));
    const { onApplyProposal } = renderPanel();

    await sendMessage('remova o campo CNPJ da tela Consultar fornecedor');

    expect(await screen.findByText(/Proposta de alteração/i)).toBeTruthy();
    expect(screen.getByText(/A IA não devolveu um HTML válido/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Aplicar alteração/i }));
    expect(onApplyProposal.mock.calls[0][0].source).toBe('offline');
    expect(onApplyProposal.mock.calls[0][0].screens[0].fields).toEqual(['Campo: Fornecedor']);
  });

  it('mostra "Pensando…" e desabilita o envio enquanto a IA responde', async () => {
    storageService.setApiKey('sk-test');
    let resolveAI!: (value: string) => void;
    callAIMock.mockImplementation(() => new Promise<string>(resolve => { resolveAI = resolve; }));
    renderPanel();

    fireEvent.change(screen.getByLabelText(/Mensagem para o chat do protótipo/i), { target: { value: 'deixa o botão principal verde' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar/i }));

    expect(await screen.findByText(/Pensando…/i)).toBeTruthy();
    expect((screen.getByLabelText(/Mensagem para o chat do protótipo/i) as HTMLInputElement).disabled).toBe(true);

    resolveAI('<!DOCTYPE html><html><body>ok</body></html>');
    expect(await screen.findByText(/Proposta de alteração/i)).toBeTruthy();
  });
});
