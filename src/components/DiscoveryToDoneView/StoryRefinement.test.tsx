import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StoryRefinementPanel } from './StoryRefinement';
import { refineStory } from '../../services/storyRefinementService';
import type { StoryRefinement, UserStory } from '../../types/discovery';

vi.mock('../../services/storyRefinementService', async importOriginal => {
  const actual = await importOriginal<typeof import('../../services/storyRefinementService')>();
  return { ...actual, refineStory: vi.fn() };
});

const refineStoryMock = vi.mocked(refineStory);

beforeEach(() => {
  localStorage.clear();
  refineStoryMock.mockReset();
  // Por padrão, o mock delega ao comportamento real (regras locais, sem chave).
  refineStoryMock.mockImplementation(async (story, project) => {
    const actual = await vi.importActual<typeof import('../../services/storyRefinementService')>('../../services/storyRefinementService');
    return actual.refineStory(story, project);
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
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
  tasks: [],
  evidenceQuote: {
    speaker: 'Ana, analista financeira',
    text: 'Eu gasto 4 dias no Excel batendo extrato.',
    sessionTitle: 'Entrevista 1',
    timestamp: '12:34'
  },
  ...overrides
});

const refinementFixture = (overrides: Partial<StoryRefinement> = {}): StoryRefinement => ({
  threeWs: { who: 'analista financeiro', what: 'conciliar o extrato com um clique', why: 'não perder 4 dias no Excel' },
  acceptanceCriteria: [
    { id: 'ac-1', scenario: 'Divergência de centavos', given: 'o extrato tem divergência de centavos', when: 'eu concilio o lote', then: 'o lote não é bloqueado' }
  ],
  testScenarios: ['Validar "Divergência de centavos": dado que o extrato tem divergência de centavos, quando eu concilio o lote, então o lote não é bloqueado.'],
  source: 'local',
  refinedAt: '2026-12-10T10:00:00.000Z',
  ...overrides
});

function renderPanel(overrides: Partial<React.ComponentProps<typeof StoryRefinementPanel>> = {}) {
  const props: React.ComponentProps<typeof StoryRefinementPanel> = {
    story: storyFixture(),
    epicId: 'epic-1',
    featureId: 'feat-1',
    onApplyRefinement: vi.fn(),
    ...overrides
  };
  const utils = render(<StoryRefinementPanel {...props} />);
  return { ...utils, props };
}

describe('StoryRefinementPanel: refinamento aplicado', () => {
  it('mostra 3Ws, critérios, cenários e a origem do refinamento aplicado', () => {
    renderPanel({ story: storyFixture({ refinement: refinementFixture() }) });

    expect(screen.getByText('Refinamento aplicado')).toBeTruthy();
    expect(screen.getByText(/Gerado por regras locais/)).toBeTruthy();
    expect(screen.getByText('analista financeiro')).toBeTruthy();
    expect(screen.getByText('Cenário: Divergência de centavos')).toBeTruthy();
    expect(screen.getByText(/Validar "Divergência de centavos"/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Refinar novamente' })).toBeTruthy();
  });

  it('campo refinado vazio mostra "Não informado", nunca inventado', () => {
    renderPanel({
      story: storyFixture({
        refinement: refinementFixture({
          threeWs: { who: 'analista financeiro', what: '', why: '' },
          acceptanceCriteria: [],
          testScenarios: []
        })
      })
    });

    expect(screen.getAllByText('Não informado').length).toBeGreaterThan(0);
    expect(screen.getByText(/Critérios de aceite: Não informado/)).toBeTruthy();
    expect(screen.getByText(/Cenários de teste: Não informado/)).toBeTruthy();
  });
});

describe('StoryRefinementPanel: proposta (o PO aplica ou descarta)', () => {
  it('sem refinamento, "Refinar história" gera a proposta local e "Aplicar" chama o callback', async () => {
    const { props } = renderPanel();

    expect(screen.getByText(/Sem refinamento aplicado/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Refinar história' }));

    expect(await screen.findByText('Proposta de refinamento')).toBeTruthy();
    expect(screen.getByText(/Gerado por regras locais/)).toBeTruthy();
    expect(screen.getByText('analista financeiro')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar refinamento' }));
    expect(props.onApplyRefinement).toHaveBeenCalledTimes(1);
    const [epicId, featId, storyId, refinement] = (props.onApplyRefinement as ReturnType<typeof vi.fn>).mock.calls[0] as unknown as [string, string, string, StoryRefinement];
    expect(epicId).toBe('epic-1');
    expect(featId).toBe('feat-1');
    expect(storyId).toBe('story-1');
    expect(refinement.source).toBe('local');
    expect(refinement.threeWs.who).toBe('analista financeiro');
    // A proposta some depois de aplicada.
    expect(screen.queryByText('Proposta de refinamento')).toBeNull();
  });

  it('"Descartar" dispensa a proposta sem aplicar nada', async () => {
    const { props } = renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Refinar história' }));
    expect(await screen.findByText('Proposta de refinamento')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(props.onApplyRefinement).not.toHaveBeenCalled();
    expect(screen.queryByText('Proposta de refinamento')).toBeNull();
  });

  it('sem dados para refinar, avisa e não oferece "Aplicar"', async () => {
    renderPanel({
      story: storyFixture({ asA: '', iWantTo: '', soThat: '', acceptanceCriteria: [], evidenceQuote: undefined })
    });

    fireEvent.click(screen.getByRole('button', { name: 'Refinar história' }));
    expect(await screen.findByText(/Sem dados para refinar/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Aplicar refinamento' })).toBeNull();
  });

  it('com chave, a proposta da IA mostra a origem IA', async () => {
    refineStoryMock.mockResolvedValue({
      refinement: refinementFixture({ source: 'ai' }),
      aiAttempted: true,
      aiFailed: false
    });
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Refinar história' }));
    expect(await screen.findByText('Proposta de refinamento')).toBeTruthy();
    expect(screen.getByText(/Gerado pela IA/)).toBeTruthy();
  });

  it('quando a IA falha, a proposta local avisa da falha', async () => {
    refineStoryMock.mockResolvedValue({
      refinement: refinementFixture({ source: 'local' }),
      aiAttempted: true,
      aiFailed: true
    });
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Refinar história' }));
    expect(await screen.findByText(/A IA falhou; proposta gerada por regras locais/)).toBeTruthy();
  });
});
