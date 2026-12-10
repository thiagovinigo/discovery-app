import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RefineView } from './RefineView';
import { runAgent } from '../services/agentService';
import type { DiscoveryProject, Epic } from '../types/discovery';

// Caracterização do comportamento atual do Fatiador (E6.2): o `refine` é a casa canônica do SPIDR;
// estes testes provam o que ele faz hoje, antes de receber o método SPIDR do Studio e os redirecionamentos.
vi.mock('../services/agentService', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/agentService')>();
  return { ...actual, runAgent: vi.fn() };
});

const runMock = vi.mocked(runAgent);

const epicsFixture: Epic[] = [
  {
    id: 'epic-1',
    title: 'Conciliação Inteligente',
    objective: 'Eliminar o trabalho manual',
    businessValue: 'Tempo liberado',
    status: 'ready_for_dev',
    features: [
      {
        id: 'feat-1',
        epicId: 'epic-1',
        title: 'Conciliação automática',
        description: 'Concilia extratos',
        valueProposition: 'Tempo liberado',
        effort: 'M',
        domain: 'checkout',
        riceScore: { reach: 200, impact: 3, confidence: 80, effort: 5, total: 96 },
        userStories: [
          {
            id: 'story-1',
            featureId: 'feat-1',
            title: 'Conciliar extrato automaticamente',
            asA: 'analista financeiro',
            iWantTo: 'conciliar o extrato com um clique',
            soThat: 'eu não perca 4 dias no Excel',
            storyPoints: 8,
            domain: 'checkout',
            acceptanceCriteria: [
              { id: 'ac-1', scenario: 'Divergência de centavos', given: 'o extrato tem divergência', when: 'eu concilio o lote', then: 'o lote não é bloqueado' },
            ],
            tasks: [{ id: 'task-1', title: 'Criar endpoint', type: 'backend', status: 'todo', estimatedHours: 6 }],
          },
        ],
      },
    ],
  },
];

const projectFixture = {
  id: 'proj-1',
  name: 'Projeto Teste',
  epics: epicsFixture,
} as unknown as DiscoveryProject;

function renderView(overrides: Partial<React.ComponentProps<typeof RefineView>> = {}) {
  const props: React.ComponentProps<typeof RefineView> = {
    project: projectFixture,
    onGoToBacklog: vi.fn(),
    ...overrides,
  };
  const utils = render(<RefineView {...props} />);
  return { ...utils, props };
}

beforeEach(() => {
  runMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('RefineView: fatiador vertical (casa do SPIDR)', () => {
  it('mostra o título, a história do backlog no seletor e as 4 estratégias', () => {
    renderView();

    expect(screen.getByText('Refinamento & Fatiamento de Backlog')).toBeTruthy();
    expect(screen.getByText('Fatiador Vertical de Histórias')).toBeTruthy();
    expect(screen.getByDisplayValue(/Conciliar extrato automaticamente/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Caminho Feliz vs Exceções/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Fatiamento CRUD/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Regras Básicas vs Avançadas/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Variações de Dados/ })).toBeTruthy();
  });

  it('fatiar a história selecionada envia o texto dela à IA e mostra o resultado', async () => {
    runMock.mockResolvedValue({ text: '### Fatia 1: Conciliar lote válido' });
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Fatiar em Histórias INVEST Menores/ }));

    expect(await screen.findByText('### Fatia 1: Conciliar lote válido')).toBeTruthy();
    const prompt = (runMock.mock.calls[0][0] as { prompt: string }).prompt;
    expect(prompt).toContain('Conciliar extrato automaticamente');
    expect(prompt).toContain('analista financeiro');
    expect(prompt).toContain('Divergência de centavos');
  });

  it('a estratégia escolhida muda a instrução enviada à IA', async () => {
    runMock.mockResolvedValue({ text: 'ok' });
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Fatiamento CRUD/ }));
    fireEvent.click(screen.getByRole('button', { name: /Fatiar em Histórias INVEST Menores/ }));

    await screen.findByText('ok');
    const prompt = (runMock.mock.calls[0][0] as { prompt: string }).prompt;
    expect(prompt).toContain('Operações Incrementais');
  });

  it('a estratégia SPIDR (vinda do Studio) instrui a IA com o método de Mike Cohn', async () => {
    runMock.mockResolvedValue({ text: 'ok' });
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /SPIDR \(Paths, Rules, Data\)/ }));
    fireEvent.click(screen.getByRole('button', { name: /Fatiar em Histórias INVEST Menores/ }));

    await screen.findByText('ok');
    const prompt = (runMock.mock.calls[0][0] as { prompt: string }).prompt;
    expect(prompt).toContain('Método SPIDR');
    expect(prompt).toContain('Mike Cohn');
  });

  it('aceita texto digitado em vez da história do backlog', async () => {
    runMock.mockResolvedValue({ text: 'ok' });
    renderView();

    fireEvent.change(screen.getByPlaceholderText(/Como cliente, quero ver o status/), {
      target: { value: 'Como lojista, quero ver meu repasse' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Fatiar em Histórias INVEST Menores/ }));

    await screen.findByText('ok');
    const prompt = (runMock.mock.calls[0][0] as { prompt: string }).prompt;
    expect(prompt).toContain('Como lojista, quero ver meu repasse');
  });

  it('sem histórias, oferece gerar o backlog', () => {
    const { props } = renderView({ project: { ...projectFixture, epics: [] } });

    expect(screen.getByText(/Nenhuma história cadastrada no backlog ainda/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /gerar o backlog com IA/ }));
    expect(props.onGoToBacklog).toHaveBeenCalledTimes(1);
  });

  it('mostra o erro da IA sem quebrar a tela', async () => {
    runMock.mockResolvedValue({ text: '', error: 'IA indisponível' });
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Fatiar em Histórias INVEST Menores/ }));

    expect(await screen.findByText('IA indisponível')).toBeTruthy();
  });
});

describe('RefineView: auditoria INVEST', () => {
  it('a aba INVEST lista as histórias com os indicadores de qualidade', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Auditoria INVEST \(1\)/ }));

    expect(screen.getByText('Checklist de Qualidade INVEST para o Backlog')).toBeTruthy();
    expect(screen.getByText('Conciliar extrato automaticamente')).toBeTruthy();
    expect(screen.getByText(/Testable: 1 critérios BDD/)).toBeTruthy();
    expect(screen.getByText(/Muito grande para 1 sprint/)).toBeTruthy();
  });
});
