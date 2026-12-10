import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AgentStudioView } from './AgentStudioView';
import { runStudioAgent } from '../services/studioAgentService';
import { githubCrawlerService } from '../services/githubCrawlerService';

vi.mock('../services/studioAgentService', () => ({ runStudioAgent: vi.fn() }));
vi.mock('../services/githubCrawlerService', () => ({
  githubCrawlerService: { crawlRepository: vi.fn() },
}));

const runMock = vi.mocked(runStudioAgent);
const crawlMock = vi.mocked(githubCrawlerService.crawlRepository);
const writeText = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  writeText.mockClear();
});

afterEach(() => {
  cleanup();
  runMock.mockReset();
  crawlMock.mockReset();
});

function runSynthesizer() {
  render(<AgentStudioView />);
  fireEvent.click(screen.getByText(/2\. Discovery \(JTBD\)/));
  fireEvent.click(screen.getByRole('button', { name: /Sintetizar JTBD & Dores/ }));
}

async function runAgentTab(cardText: RegExp, runButton: RegExp, result: { text: string; source: 'ai' | 'template' }) {
  runMock.mockResolvedValue(result);
  render(<AgentStudioView />);
  fireEvent.click(screen.getByText(cardText));
  fireEvent.click(screen.getByRole('button', { name: runButton }));
  expect(await screen.findByText(result.text)).toBeTruthy();
}

describe('AgentStudioView: aviso de texto de exemplo (E5.5)', () => {
  it('avisa que o resultado é um exemplo quando não veio da IA', async () => {
    runMock.mockResolvedValue({ text: 'Síntese de exemplo', source: 'template' });

    runSynthesizer();

    expect(await screen.findByText('Síntese de exemplo')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Exemplo ilustrativo');
  });

  it('não mostra o aviso quando a resposta veio da IA', async () => {
    runMock.mockResolvedValue({ text: 'Síntese da IA', source: 'ai' });

    runSynthesizer();

    expect(await screen.findByText('Síntese da IA')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('pede ao serviço o agente certo, com o texto digitado', async () => {
    runMock.mockResolvedValue({ text: 'ok', source: 'ai' });

    runSynthesizer();

    await screen.findByText('ok');
    expect(runMock).toHaveBeenCalledWith('synthesizer', expect.stringContaining('4 dias no Excel'));
  });
});

describe('AgentStudioView: diretório e troca de abas (E6.2: só 3 agentes)', () => {
  it('mostra os 3 agentes restantes e abre o crawler por padrão', () => {
    render(<AgentStudioView />);

    expect(screen.getByText('Central de Agentes Especialistas de IA & Material Git')).toBeTruthy();
    expect(screen.getByText('3 Agentes Ativos')).toBeTruthy();
    expect(screen.getByText(/1\. Material do Git/)).toBeTruthy();
    expect(screen.getByText(/2\. Discovery \(JTBD\)/)).toBeTruthy();
    expect(screen.getByText(/3\. Agile Coach/)).toBeTruthy();
    expect(screen.getByText('Varredura Automática de Repositórios do GitHub')).toBeTruthy();
  });

  it('não mostra mais os agentes duplicados (SPIDR, SPEC, Jira)', () => {
    render(<AgentStudioView />);

    expect(screen.queryByText(/Story Slicer/)).toBeNull();
    expect(screen.queryByText(/Tech Architect/)).toBeNull();
    expect(screen.queryByText(/Jira & DevOps/)).toBeNull();
    expect(screen.queryByText(/Fatiar Épico em Histórias BDD/)).toBeNull();
    expect(screen.queryByText(/Gerar Especificação Técnica/)).toBeNull();
    expect(screen.queryByText(/Gerar Payload Jira JSON/)).toBeNull();
  });

  it('clicar no card do Agile Coach abre o painel do coach', () => {
    render(<AgentStudioView />);

    fireEvent.click(screen.getByText(/3\. Agile Coach/));

    expect(screen.getByText('Descreva o Desafio da Equipe ou Projeto')).toBeTruthy();
    expect(screen.queryByText('Varredura Automática de Repositórios do GitHub')).toBeNull();
  });
});

describe('AgentStudioView: fluxos que mudaram de lugar (E6.2)', () => {
  it('mostra os atalhos para as casas canônicas de SPIDR, Jira e SPEC/PRD', () => {
    render(<AgentStudioView />);

    expect(screen.getByText('Fatiar histórias (SPIDR)')).toBeTruthy();
    expect(screen.getByText('Exportar para Jira')).toBeTruthy();
    expect(screen.getByText('Gerar SPEC.md e PRD')).toBeTruthy();
  });

  it('o atalho do fatiador navega para o refine', () => {
    const onNavigateToRefine = vi.fn();
    render(<AgentStudioView onNavigateToRefine={onNavigateToRefine} />);

    fireEvent.click(screen.getByRole('button', { name: /Ir para o Fatiador/ }));

    expect(onNavigateToRefine).toHaveBeenCalledTimes(1);
  });

  it('o atalho do Jira navega para o backlog', () => {
    const onNavigateToBacklog = vi.fn();
    render(<AgentStudioView onNavigateToBacklog={onNavigateToBacklog} />);

    fireEvent.click(screen.getByRole('button', { name: /Ir para o Backlog/ }));

    expect(onNavigateToBacklog).toHaveBeenCalledTimes(1);
  });

  it('o atalho de SPEC/PRD navega para a documentação', () => {
    const onNavigateToDocumentation = vi.fn();
    render(<AgentStudioView onNavigateToDocumentation={onNavigateToDocumentation} />);

    fireEvent.click(screen.getByRole('button', { name: /Ir para PRD & SPEC/ }));

    expect(onNavigateToDocumentation).toHaveBeenCalledTimes(1);
  });
});

describe('AgentStudioView: agentes de texto', () => {
  it('coach: mostra a prescrição e o aviso de exemplo quando veio do template', async () => {
    await runAgentTab(/3\. Agile Coach/, /Diagnosticar e Prescrever Método/, { text: 'Prescrição do coach', source: 'template' });

    expect(runMock).toHaveBeenCalledWith('coach', expect.stringContaining('6 squads'));
    expect(screen.getByRole('status').textContent).toContain('Exemplo ilustrativo');
  });

  it('synthesizer: mostra a síntese sem aviso quando veio da IA', async () => {
    await runAgentTab(/2\. Discovery \(JTBD\)/, /Sintetizar JTBD & Dores/, { text: 'Síntese da IA', source: 'ai' });

    expect(runMock).toHaveBeenCalledWith('synthesizer', expect.stringContaining('4 dias no Excel'));
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('AgentStudioView: crawler do GitHub', () => {
  it('executa a varredura, mostra logs e estatísticas', async () => {
    crawlMock.mockImplementation(async (url, onLog) => {
      onLog({ timestamp: '10:00:00', type: 'file', message: 'lido README.md' });
      onLog({ timestamp: '10:00:01', type: 'success', message: 'varredura concluída' });
      return { repositoryUrl: url, filesScanned: 12, practicesExtracted: 5, newPractices: [], logs: [] };
    });
    const onNewPracticesAdded = vi.fn();
    render(<AgentStudioView onNewPracticesAdded={onNewPracticesAdded} />);

    fireEvent.click(screen.getByRole('button', { name: /Executar Varredura/ }));

    expect(await screen.findByText('lido README.md')).toBeTruthy();
    expect(screen.getByText('varredura concluída')).toBeTruthy();
    expect(await screen.findByText('12 arquivos lidos')).toBeTruthy();
    expect(screen.getByText('5 práticas indexadas')).toBeTruthy();
    expect(onNewPracticesAdded).toHaveBeenCalledWith(5);
    expect(crawlMock).toHaveBeenCalledWith(
      'https://github.com/thiagovinigo/agile-coach-ai.git',
      expect.any(Function),
    );
  });

  it('o botão de repositório rápido troca a URL e a varredura usa a nova URL', async () => {
    crawlMock.mockResolvedValue({ repositoryUrl: 'https://github.com/discovery-ao-done/financial-specs.git', filesScanned: 1, practicesExtracted: 0, newPractices: [], logs: [] });
    render(<AgentStudioView />);

    fireEvent.click(screen.getByRole('button', { name: /financial-specs/ }));
    fireEvent.click(screen.getByRole('button', { name: /Executar Varredura/ }));

    await screen.findByText('1 arquivos lidos');
    expect(crawlMock).toHaveBeenCalledWith(
      'https://github.com/discovery-ao-done/financial-specs.git',
      expect.any(Function),
    );
  });

  it('ao concluir, oferece ir ao acervo de práticas', async () => {
    crawlMock.mockResolvedValue({ repositoryUrl: 'https://github.com/thiagovinigo/agile-coach-ai.git', filesScanned: 3, practicesExtracted: 2, newPractices: [], logs: [] });
    const onNavigateToKnowledgeHub = vi.fn();
    render(<AgentStudioView onNavigateToKnowledgeHub={onNavigateToKnowledgeHub} />);

    fireEvent.click(screen.getByRole('button', { name: /Executar Varredura/ }));

    fireEvent.click(await screen.findByRole('button', { name: /Ver Práticas no Acervo/ }));
    expect(onNavigateToKnowledgeHub).toHaveBeenCalledTimes(1);
  });
});
