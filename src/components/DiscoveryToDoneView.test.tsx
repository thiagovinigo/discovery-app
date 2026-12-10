import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { DiscoveryToDoneView } from './DiscoveryToDoneView';
import { exportService } from '../services/exportService';
import type { DiscoveryProject, Epic, OKR, UserStory } from '../types/discovery';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const writeText = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  writeText.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const storyFixture: UserStory = {
  id: 'story-1',
  featureId: 'feat-1',
  title: 'Conciliar extrato automaticamente',
  asA: 'analista financeiro',
  iWantTo: 'conciliar o extrato com um clique',
  soThat: 'eu não perca 4 dias no Excel',
  storyPoints: 3,
  domain: 'checkout',
  acceptanceCriteria: [
    { id: 'ac-1', scenario: 'Divergência de centavos', given: 'o extrato tem divergência de centavos', when: 'eu concilio o lote', then: 'o lote não é bloqueado' },
  ],
  tasks: [
    { id: 'task-1', title: 'Criar endpoint de conciliação', type: 'backend', status: 'todo', estimatedHours: 6 },
    { id: 'task-2', title: 'Tela de revisão do lote', type: 'frontend', status: 'done', estimatedHours: 4 },
  ],
  evidenceQuote: {
    speaker: 'Ana, analista financeira',
    text: 'Eu gasto 4 dias no Excel batendo extrato.',
    sessionTitle: 'Entrevista 1',
    timestamp: '12:34',
  },
};

const epicsFixture: Epic[] = [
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
        domain: 'checkout',
        riceScore: { reach: 200, impact: 3, confidence: 80, effort: 5, total: 96 },
        userStories: [storyFixture],
      },
    ],
  },
];

const okrsFixture: OKR[] = [
  {
    id: 'okr-1',
    objective: 'Reduzir o tempo de fechamento mensal',
    keyResults: [
      { id: 'kr-1', description: 'Tempo de fechamento', baseline: '4 dias', target: '4 horas', current: '3 dias' },
    ],
  },
];

const projectFixture: DiscoveryProject = {
  id: 'proj-1',
  name: 'Projeto Teste',
  description: 'Projeto de teste do backlog',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  sessions: [],
  okrs: okrsFixture,
  epics: epicsFixture,
  prd: {
    id: 'prd-1',
    title: 'PRD Teste',
    version: '1.0',
    lastUpdated: '',
    problemStatement: 'Fechamento manual demora demais',
    targetAudience: 'Lojistas',
    valueProposition: 'Fechamento em horas',
    inScope: ['Conciliação'],
    outOfScope: ['Pagamentos'],
    successMetrics: ['Tempo de fechamento'],
    assumptions: [],
    risksAndMitigations: [],
  },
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
    unfairAdvantage: '',
  },
  decisionLog: [],
};

function renderView(overrides: Partial<React.ComponentProps<typeof DiscoveryToDoneView>> = {}) {
  const props: React.ComponentProps<typeof DiscoveryToDoneView> = {
    okrs: okrsFixture,
    epics: epicsFixture,
    project: projectFixture,
    onGenerateBacklogWithAI: vi.fn(),
    isGenerating: false,
    onUpdateTaskStatus: vi.fn(),
    onToggleChecklistItem: vi.fn(),
    onNavigateToLiveRoom: vi.fn(),
    onNavigateToRefine: vi.fn(),
    onNavigateToDocumentation: vi.fn(),
    ...overrides,
  };
  const utils = render(<DiscoveryToDoneView {...props} />);
  return { ...utils, props };
}

function expandStory() {
  fireEvent.click(screen.getByText(/Conciliar extrato automaticamente/));
}

describe('DiscoveryToDoneView: cabeçalho e guias', () => {
  it('mostra o título, o primeiro épico expandido e o valor de negócio', () => {
    renderView();

    expect(screen.getByText('Discovery ao Done Engine')).toBeTruthy();
    expect(screen.getByText('Conciliação Inteligente')).toBeTruthy();
    expect(screen.getByText(/Reduzir 4 dias de trabalho manual por mês/)).toBeTruthy();
    expect(screen.getByText('Pronto para Dev')).toBeTruthy();
  });

  it('o botão de gerar chama o callback e fica desabilitado enquanto gera', () => {
    const { props } = renderView();

    fireEvent.click(screen.getByRole('button', { name: /Gerar propostas para o backlog/ }));
    expect(props.onGenerateBacklogWithAI).toHaveBeenCalledTimes(1);

    cleanup();
    renderView({ isGenerating: true });
    expect(screen.getByRole('button', { name: /Gerando propostas/ })).toBeDisabled();
  });

  it('o guia de 3 caminhos só aparece quando o backlog está vazio', () => {
    renderView({ epics: [], okrs: [] });

    expect(screen.getByText(/Como Iniciar e Alimentar o Backlog/)).toBeTruthy();
  });

  it('com épicos no backlog, o guia some: o cabeçalho é o caminho único', () => {
    renderView();

    expect(screen.queryByText(/Como Iniciar e Alimentar o Backlog/)).toBeNull();
    expect(screen.queryByText(/Caminho 1: Das Gravações com IA/)).toBeNull();
    expect(screen.getByRole('button', { name: /Gerar propostas para o backlog/ })).toBeTruthy();
  });

  it('o guia mostra os três caminhos e o botão de gravações navega para a sala ao vivo', () => {
    const { props } = renderView({ epics: [], okrs: [] });

    expect(screen.getByText(/Como Iniciar e Alimentar o Backlog/)).toBeTruthy();
    expect(screen.getByText(/Caminho 1: Das Gravações com IA/)).toBeTruthy();
    expect(screen.getByText(/Caminho 2: Fatiar Épicos/)).toBeTruthy();
    expect(screen.getByText(/Caminho 3: Enviar para IA & Git/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ir para Gravações/ }));
    expect(props.onNavigateToLiveRoom).toHaveBeenCalledTimes(1);
  });

  it('o botão Explorar Épicos do guia mostra a contagem de épicos', () => {
    renderView({ epics: [], okrs: [] });
    expect(screen.getByRole('button', { name: /Explorar Épicos \(0\)/ })).toBeTruthy();
  });
});

describe('DiscoveryToDoneView: abas de épicos e OKRs', () => {
  it('a aba de OKRs mostra objetivo, resultado-chave, baseline, atual e meta', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /OKRs & OBIs de Negócio \(1\)/ }));

    expect(screen.getByText('Reduzir o tempo de fechamento mensal')).toBeTruthy();
    expect(screen.getByText('Tempo de fechamento')).toBeTruthy();
    expect(screen.getByText('4 dias')).toBeTruthy();
    expect(screen.getByText('3 dias')).toBeTruthy();
    expect(screen.getByText('4 horas')).toBeTruthy();
  });

  it('volta para a aba de épicos ao clicar nela', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /OKRs & OBIs de Negócio/ }));
    fireEvent.click(screen.getByRole('button', { name: /Épicos & Features \(1\)/ }));

    expect(screen.getByText('Conciliação Inteligente')).toBeTruthy();
  });

  it('mostra estado vazio quando não há épicos nem OKRs', () => {
    renderView({ epics: [], okrs: [] });

    expect(screen.getByText(/Nenhum Épico estruturado ainda/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /OKRs & OBIs de Negócio \(0\)/ }));
    expect(screen.getByText(/Nenhum OKR definido/)).toBeTruthy();
  });
});

describe('DiscoveryToDoneView: kanban (Fase 3)', () => {
  it('a lista é a visualização padrão e o toggle muda para o kanban', () => {
    renderView();

    expect(screen.getByRole('button', { name: 'Lista' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('region', { name: /Coluna A fazer/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Kanban' }));

    expect(screen.getByRole('button', { name: 'Kanban' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: /Coluna A fazer/ })).toBeTruthy();
    expect(screen.getByRole('region', { name: /Coluna Em andamento/ })).toBeTruthy();
    expect(screen.getByRole('region', { name: /Coluna Concluído/ })).toBeTruthy();
  });

  it('o kanban mostra as mesmas histórias, agrupadas pelo status derivado das tasks', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: 'Kanban' }));

    // A história do fixture tem uma task concluída e uma a fazer → "Em andamento".
    const progress = screen.getByRole('region', { name: /Coluna Em andamento/ });
    expect(progress.textContent).toContain('Conciliar extrato automaticamente');
    expect(screen.getByRole('region', { name: /Coluna A fazer/ }).textContent).not.toContain('Conciliar extrato automaticamente');
  });

  it('voltar para Lista mostra os épicos de novo', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: 'Kanban' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lista' }));

    expect(screen.getByText('Conciliação Inteligente')).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Coluna A fazer/ })).toBeNull();
  });

  it('o toggle de visualização não aparece na aba de OKRs', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /OKRs & OBIs de Negócio/ }));

    expect(screen.queryByRole('button', { name: 'Kanban' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Lista' })).toBeNull();
  });

  it('o cartão expandido no kanban mostra a seção de refinamento', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: 'Kanban' }));
    fireEvent.click(screen.getByText(/Conciliar extrato automaticamente/));

    expect(screen.getByText(/Refinamento \(3Ws \+ Gherkin \+ testes\)/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Refinar história' })).toBeTruthy();
  });

  it('refinar e aplicar no kanban chama onApplyRefinement com o refinamento local', async () => {
    localStorage.clear();
    const onApplyRefinement = vi.fn();
    renderView({ onApplyRefinement });

    fireEvent.click(screen.getByRole('button', { name: 'Kanban' }));
    fireEvent.click(screen.getByText(/Conciliar extrato automaticamente/));
    fireEvent.click(screen.getByRole('button', { name: 'Refinar história' }));

    expect(await screen.findByText('Proposta de refinamento')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar refinamento' }));

    expect(onApplyRefinement).toHaveBeenCalledTimes(1);
    const [epicId, featId, storyId, refinement] = onApplyRefinement.mock.calls[0] as unknown as [string, string, string, { source: string; threeWs: { who: string } }];
    expect(epicId).toBe('epic-1');
    expect(featId).toBe('feat-1');
    expect(storyId).toBe('story-1');
    expect(refinement.source).toBe('local');
    expect(refinement.threeWs.who).toBe('analista financeiro');
  });
});

describe('DiscoveryToDoneView: épico, feature e história', () => {
  it('mostra feature com badge de domínio, RICE e esforço', () => {
    renderView();

    expect(screen.getByText('Conciliação automática')).toBeTruthy();
    expect(screen.getAllByText(/Checkout & Pagamentos/)).toHaveLength(2); // feature e história
    expect(screen.getByText(/RICE: 96/)).toBeTruthy();
    expect(screen.getByText(/Esforço: M/)).toBeTruthy();
  });

  it('colapsa e expande o épico ao clicar no cabeçalho', () => {
    renderView();

    fireEvent.click(screen.getByText('Conciliação Inteligente'));
    expect(screen.queryByText(/Reduzir 4 dias de trabalho manual por mês/)).toBeNull();

    fireEvent.click(screen.getByText('Conciliação Inteligente'));
    expect(screen.getByText(/Reduzir 4 dias de trabalho manual por mês/)).toBeTruthy();
  });

  it('expandir a história mostra INVEST, evidência, Gherkin e checklists', () => {
    renderView();
    expandStory();

    expect(screen.getByText('analista financeiro')).toBeTruthy();
    expect(screen.getByText(/Eu gasto 4 dias no Excel batendo extrato/)).toBeTruthy();
    expect(screen.getByText('Ana, analista financeira')).toBeTruthy();
    expect(screen.getByText(/Cenário: Divergência de centavos/)).toBeTruthy();
    expect(screen.getByText(/Dado que o extrato tem divergência de centavos/)).toBeTruthy();
    expect(screen.getByText('Problema e persona claramente identificados')).toBeTruthy();
    expect(screen.getByText('Testes unitários e de integração passando')).toBeTruthy();
  });

  it('copiar a história escreve o texto com Gherkin e mostra confirmação', () => {
    renderView();
    expandStory();

    fireEvent.click(screen.getByRole('button', { name: /^Copiar$/ }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toContain('Conciliar extrato automaticamente');
    expect(copied).toContain('Scenario: Divergência de centavos');
    expect(copied).toContain('Eu gasto 4 dias no Excel batendo extrato');
    expect(screen.getByRole('button', { name: /Copiada!/ })).toBeTruthy();
  });

  it('marcar um item de DoR chama o callback com épico, feature, história e item', () => {
    const { props } = renderView();
    expandStory();

    fireEvent.click(screen.getByLabelText('Problema e persona claramente identificados'));

    expect(props.onToggleChecklistItem).toHaveBeenCalledWith('epic-1', 'feat-1', 'story-1', 'dor', 'dor-1');
  });

  it('marcar um item de DoD chama o callback com o tipo dod', () => {
    const { props } = renderView();
    expandStory();

    fireEvent.click(screen.getByLabelText('Testes unitários e de integração passando'));

    expect(props.onToggleChecklistItem).toHaveBeenCalledWith('epic-1', 'feat-1', 'story-1', 'dod', 'dod-1');
  });

  it('clicar na task chama a troca de status para done', () => {
    const { props } = renderView();
    expandStory();

    const title = screen.getByText('Criar endpoint de conciliação');
    const toggleButton = title.closest('div')?.parentElement?.querySelector('button');
    expect(toggleButton).toBeTruthy();
    fireEvent.click(toggleButton!);

    expect(props.onUpdateTaskStatus).toHaveBeenCalledWith('epic-1', 'feat-1', 'story-1', 'task-1', 'done');
  });

  it('task concluída aparece riscada', () => {
    renderView();
    expandStory();

    const doneTitle = screen.getByText('Tela de revisão do lote');
    expect(doneTitle.closest('span')?.style.textDecoration).toBe('line-through');
  });
});

describe('DiscoveryToDoneView: modal de exportação (só Jira/GitHub/Linear — E6.2)', () => {
  it('abre no Jira e mostra o preview gerado a partir do projeto', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Push Delivery \(Jira\/GitHub\/Linear\)/ }));

    expect(screen.getByText('Push Delivery — Exportar Backlog')).toBeTruthy();
    const pre = document.querySelector('pre');
    expect(pre?.textContent).toContain('Conciliação Inteligente');
    expect(screen.getByText(/1 histórias e tasks mapeadas no backlog/)).toBeTruthy();
  });

  it('não oferece mais SPEC nem PRD no modal: essas exportações vivem na documentação', () => {
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /Push Delivery \(Jira\/GitHub\/Linear\)/ }));

    const modal = screen.getByText('Push Delivery — Exportar Backlog').closest('.glass-panel') as HTMLElement;
    expect(within(modal).queryByRole('button', { name: /SPEC.md/ })).toBeNull();
    expect(within(modal).queryByRole('button', { name: /PRD.md/ })).toBeNull();
    expect(within(modal).queryByRole('button', { name: /Baixar SPEC.md/ })).toBeNull();
    expect(within(modal).queryByRole('button', { name: /Baixar PRD.md/ })).toBeNull();
    expect(within(modal).getByRole('button', { name: /Jira Cloud/ })).toBeTruthy();
  });

  it('troca para GitHub e Linear mostrando o preview de cada um', () => {
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /Push Delivery \(Jira\/GitHub\/Linear\)/ }));

    fireEvent.click(screen.getByRole('button', { name: /GitHub Issues/ }));
    expect(document.querySelector('pre')?.textContent).toContain('Conciliar extrato automaticamente');

    fireEvent.click(screen.getByRole('button', { name: /^Linear$/ }));
    expect(document.querySelector('pre')?.textContent).toContain('Conciliar extrato automaticamente');
  });

  it('o botão Push Delivery abre o modal já na aba Jira', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Push Delivery \(Jira\/GitHub\/Linear\)/ }));

    expect(screen.getByText('Push Delivery — Exportar Backlog')).toBeTruthy();
    expect(document.querySelector('pre')?.textContent).toContain('Conciliação Inteligente');
    expect(screen.getByRole('button', { name: /Baixar Jira CSV/ })).toBeTruthy();
  });

  it('baixar o Jira CSV chama o download com o nome do projeto no arquivo', () => {
    const downloadSpy = vi.spyOn(exportService, 'downloadFile').mockImplementation(() => {});
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /Push Delivery \(Jira\/GitHub\/Linear\)/ }));

    fireEvent.click(screen.getByRole('button', { name: /Baixar Jira CSV/ }));

    expect(downloadSpy).toHaveBeenCalledWith(
      expect.stringContaining('Conciliação Inteligente'),
      'projeto-teste-jira-backlog.csv',
      'text/csv',
    );
  });

  it('copiar o Jira escreve o payload JSON na área de transferência e confirma', () => {
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /Push Delivery \(Jira\/GitHub\/Linear\)/ }));

    fireEvent.click(screen.getByRole('button', { name: /Copiar Payload Completo/ }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Conciliação Inteligente'));
    expect(screen.getByRole('button', { name: /Copiado para Área de Transferência!/ })).toBeTruthy();
  });

  it('o botão X fecha o modal', () => {
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /Push Delivery \(Jira\/GitHub\/Linear\)/ }));
    expect(screen.getByText('Push Delivery — Exportar Backlog')).toBeTruthy();

    const modal = screen.getByText('Push Delivery — Exportar Backlog').closest('.glass-panel') as HTMLElement;
    fireEvent.click(within(modal).getAllByRole('button')[0]);

    expect(screen.queryByText('Push Delivery — Exportar Backlog')).toBeNull();
  });
});

describe('DiscoveryToDoneView: atalhos para as casas canônicas (E6.2)', () => {
  it('o botão Ver PRD & SPEC.md navega para a documentação', () => {
    const { props } = renderView();

    fireEvent.click(screen.getByRole('button', { name: /Ver PRD & SPEC.md/ }));

    expect(props.onNavigateToDocumentation).toHaveBeenCalledTimes(1);
  });

  it('o botão Gerar SPEC & PRD do guia navega para a documentação', () => {
    const { props } = renderView({ epics: [], okrs: [] });

    fireEvent.click(screen.getByRole('button', { name: /Gerar SPEC & PRD/ }));

    expect(props.onNavigateToDocumentation).toHaveBeenCalledTimes(1);
  });

  it('o botão Ir para o Fatiador do guia navega para o refine', () => {
    const { props } = renderView({ epics: [], okrs: [] });

    fireEvent.click(screen.getByRole('button', { name: /Ir para o Fatiador \(SPIDR\)/ }));

    expect(props.onNavigateToRefine).toHaveBeenCalledTimes(1);
  });
});
