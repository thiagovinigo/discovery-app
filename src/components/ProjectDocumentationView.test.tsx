import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProjectDocumentationView } from './ProjectDocumentationView';
import { exportService } from '../services/exportService';
import type { DiscoveryProject, Epic, OKR } from '../types/discovery';

// Caracterização do comportamento atual da tela PRD & SPEC (E6.2): ela é a casa canônica das
// exportações de PRD e SPEC.md; estes testes provam o que ela exporta hoje.
const writeText = vi.fn().mockResolvedValue(undefined);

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
        userStories: [
          {
            id: 'story-1',
            featureId: 'feat-1',
            title: 'Conciliar extrato automaticamente',
            asA: 'analista financeiro',
            iWantTo: 'conciliar o extrato com um clique',
            soThat: 'eu não perca 4 dias no Excel',
            storyPoints: 3,
            domain: 'checkout',
            acceptanceCriteria: [
              { id: 'ac-1', scenario: 'Divergência de centavos', given: 'o extrato tem divergência', when: 'eu concilio o lote', then: 'o lote não é bloqueado' },
            ],
            tasks: [],
          },
        ],
      },
    ],
  },
];

const projectFixture: DiscoveryProject = {
  id: 'proj-1',
  name: 'Projeto Teste',
  description: 'Projeto de teste',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  sessions: [],
  okrs: [] as OKR[],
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
    risksAndMitigations: [{ risk: 'Atraso no lote', mitigation: 'Isolar exceções' }],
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

function renderView(extra: Partial<React.ComponentProps<typeof ProjectDocumentationView>> = {}) {
  return render(
    <ProjectDocumentationView
      project={projectFixture}
      prd={projectFixture.prd}
      leanCanvas={projectFixture.leanCanvas}
      decisionLog={projectFixture.decisionLog}
      {...extra}
    />,
  );
}

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  writeText.mockClear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ProjectDocumentationView: PRD Vivo é a casa da exportação de PRD', () => {
  it('a aba PRD mostra o documento e oferece baixar e copiar o PRD', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /PRD Vivo/ }));

    expect(screen.getByText('PRD Teste')).toBeTruthy();
    expect(screen.getByText('Fechamento manual demora demais')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Baixar PRD.md/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Copiar PRD Completo/ })).toBeTruthy();
  });

  it('baixar o PRD grava o arquivo PRD.md gerado a partir do projeto', () => {
    const downloadSpy = vi.spyOn(exportService, 'downloadFile').mockImplementation(() => {});
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /PRD Vivo/ }));

    fireEvent.click(screen.getByRole('button', { name: /Baixar PRD.md/ }));

    expect(downloadSpy).toHaveBeenCalledWith(
      expect.stringContaining('# PRD: PRD Teste'),
      'PRD.md',
      'text/markdown',
    );
  });

  it('copiar o PRD escreve o documento na área de transferência', () => {
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /PRD Vivo/ }));

    fireEvent.click(screen.getByRole('button', { name: /Copiar PRD Completo/ }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('# PRD: PRD Teste'));
  });
});

describe('ProjectDocumentationView: SPEC.md é a casa da exportação de SPEC', () => {
  it('a aba SPEC mostra o preview gerado a partir do projeto e oferece baixar e copiar', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /SPEC.md \(Para IA\)/ }));

    expect(screen.getByText('SPEC.md — Especificação Autônoma para Desenvolvimento por IA')).toBeTruthy();
    expect(document.querySelector('pre')?.textContent).toContain('SPEC.md — AI Autonomous');
    expect(document.querySelector('pre')?.textContent).toContain('Projeto Teste');
    expect(screen.getByRole('button', { name: /Baixar SPEC.md/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Copiar Prompt SPEC.md para IA/ })).toBeTruthy();
  });

  it('baixar a SPEC grava o arquivo SPEC.md gerado a partir do projeto', () => {
    const downloadSpy = vi.spyOn(exportService, 'downloadFile').mockImplementation(() => {});
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /SPEC.md \(Para IA\)/ }));

    fireEvent.click(screen.getByRole('button', { name: /Baixar SPEC.md/ }));

    expect(downloadSpy).toHaveBeenCalledWith(
      expect.stringContaining('SPEC.md — AI Autonomous'),
      'SPEC.md',
      'text/markdown',
    );
  });
});

describe('ProjectDocumentationView: aba padrão é o PRD (Fase 1)', () => {
  it('abre no PRD Vivo, não no resumo da reunião', () => {
    renderView();

    expect(screen.getByText('Problema Central Validado')).toBeTruthy();
    expect(screen.getByText('Fechamento manual demora demais')).toBeTruthy();
    expect(screen.queryByText(/Nenhuma reunião para resumir/)).toBeNull();
  });

  it('o resumo da reunião continua existindo como aba', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Resumo da Reunião/ }));

    expect(screen.getByText(/Nenhuma reunião para resumir/)).toBeTruthy();
  });
});

describe('ProjectDocumentationView: QA.md, arq.md e security.md (Fase 4)', () => {
  it.each([
    ['QA.md', '# QA.md', 'Baixar qa.md', 'Copiar QA.md'],
    ['arq.md', '# ARQ.md', 'Baixar arq.md', 'Copiar arq.md'],
    ['security.md', '# SECURITY.md', 'Baixar security.md', 'Copiar security.md'],
  ] as const)('a aba %s mostra o preview gerado a partir do projeto e oferece baixar e copiar', (tab, heading, downloadLabel, copyLabel) => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${tab}$`) }));

    expect(document.querySelector('pre')?.textContent).toContain(heading);
    expect(document.querySelector('pre')?.textContent).toContain('Projeto Teste');
    expect(screen.getByRole('button', { name: downloadLabel })).toBeTruthy();
    expect(screen.getByRole('button', { name: copyLabel })).toBeTruthy();
  });

  it('a aba QA.md consolida o critério Gherkin da história do projeto', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /^QA.md$/ }));

    expect(document.querySelector('pre')?.textContent).toContain('Cenário: Divergência de centavos');
    expect(document.querySelector('pre')?.textContent).toContain('Conciliar extrato automaticamente');
  });

  it('baixar cada doc grava o arquivo com o nome certo', () => {
    const downloadSpy = vi.spyOn(exportService, 'downloadFile').mockImplementation(() => {});
    renderView();

    for (const [tab, heading, filename] of [
      ['QA.md', '# QA.md', 'qa.md'],
      ['arq.md', '# ARQ.md', 'arq.md'],
      ['security.md', '# SECURITY.md', 'security.md'],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${tab}$`) }));
      fireEvent.click(screen.getByRole('button', { name: `Baixar ${filename}` }));

      expect(downloadSpy).toHaveBeenCalledWith(expect.stringContaining(heading), filename, 'text/markdown');
    }
  });

  it('copiar o qa.md escreve o documento na área de transferência', () => {
    renderView();
    fireEvent.click(screen.getByRole('button', { name: /^QA.md$/ }));

    fireEvent.click(screen.getByRole('button', { name: /Copiar QA.md/ }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('# QA.md'));
  });
});

describe('ProjectDocumentationView: estados vazios com ação clara', () => {
  it('sem sessão, o resumo diz o que falta e oferece ir para a Sala ao Vivo', () => {
    const onNavigateToLiveRoom = vi.fn();
    renderView({ onNavigateToLiveRoom });

    fireEvent.click(screen.getByRole('button', { name: /Resumo da Reunião/ }));

    expect(screen.getByText('Nenhuma reunião para resumir')).toBeTruthy();
    expect(screen.getByText(/sem reunião gravada, não há falas, dores nem decisões para documentar/)).toBeTruthy();
    expect(screen.getByText(/Depois de gravar, a IA cria as perguntas, o mapa mental e as telas do protótipo/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ir para a Sala ao Vivo/ }));
    expect(onNavigateToLiveRoom).toHaveBeenCalled();
  });

  it('sem personas, a aba explica a origem e oferece ir para a Sala ao Vivo', () => {
    const onNavigateToLiveRoom = vi.fn();
    renderView({ onNavigateToLiveRoom });

    fireEvent.click(screen.getByRole('button', { name: /Personas Vivas/ }));

    expect(screen.getByText(/Nenhuma persona mapeada ainda/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ir para a Sala ao Vivo/ }));
    expect(onNavigateToLiveRoom).toHaveBeenCalled();
  });

  it('sem decisões, o Decision Log diz o que falta e oferece ir para as Anotações', () => {
    const onNavigateToNotes = vi.fn();
    renderView({ onNavigateToNotes });

    fireEvent.click(screen.getByRole('button', { name: /Decision Log/ }));

    expect(screen.getByText('Nenhuma decisão registrada ainda')).toBeTruthy();
    expect(screen.getByText(/Decisões nascem das anotações/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Ir para as Anotações/ }));
    expect(onNavigateToNotes).toHaveBeenCalled();
  });

  it('sem os callbacks de navegação, os estados vazios não mostram botão que não leva a lugar nenhum', () => {
    renderView();

    fireEvent.click(screen.getByRole('button', { name: /Resumo da Reunião/ }));
    expect(screen.queryByRole('button', { name: /Ir para a Sala ao Vivo/ })).toBeNull();
  });
});
