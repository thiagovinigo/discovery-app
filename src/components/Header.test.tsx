import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Header } from './Header';
import { exportService } from '../services/exportService';
import type { DiscoveryProject } from '../types/discovery';

vi.mock('../services/exportService', () => ({
  exportService: {
    exportToMarkdown: vi.fn(() => '# Relatório de Discovery'),
    downloadFile: vi.fn(),
  },
}));

const downloadMock = vi.mocked(exportService.downloadFile);

function project(id: string, name: string): DiscoveryProject {
  return { id, name } as unknown as DiscoveryProject;
}

const projects = [project('p1', 'Projeto A'), project('p2', 'Projeto B')];

const baseProps: React.ComponentProps<typeof Header> = {
  projects,
  onNavigate: vi.fn(),
  onGoHome: vi.fn(),
  onSelectProject: vi.fn(),
  onCreateProject: vi.fn(),
  onOpenSettings: vi.fn(),
  isRecording: false,
  recordingDuration: 0,
};

function renderHeader(overrides: Partial<React.ComponentProps<typeof Header>> = {}) {
  const props = { ...baseProps, ...overrides };
  const utils = render(<Header {...props} />);
  return { ...utils, props };
}

beforeEach(() => {
  downloadMock.mockClear();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Header: modo gestão de projetos', () => {
  it('mostra o portal, a contagem de projetos e o botão de novo projeto', () => {
    renderHeader({ project: null, activeView: 'projects' });

    expect(screen.getByText('Discovery ao Done')).toBeTruthy();
    expect(screen.getByText('Portal de Gestão de Projetos')).toBeTruthy();
    expect(screen.getByText(/2/)).toBeTruthy();
    expect(screen.getByText('projetos cadastrados')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Novo Projeto/ })).toBeTruthy();
  });

  it('usa o singular quando há só um projeto', () => {
    renderHeader({ project: null, projects: [projects[0]] });

    expect(screen.getByText('projeto cadastrado')).toBeTruthy();
  });

  it('sem projeto ativo também cai no modo gestão', () => {
    renderHeader({ project: undefined, activeView: 'backlog' });

    expect(screen.getByText('Portal de Gestão de Projetos')).toBeTruthy();
  });

  it('o botão de configurações abre as configurações', () => {
    const { props } = renderHeader({ project: null });

    fireEvent.click(screen.getByTitle('Configurações da Chave de API Gemini'));

    expect(props.onOpenSettings).toHaveBeenCalledTimes(1);
  });
});

describe('Header: modal de novo projeto', () => {
  function openModal(overrides: Partial<React.ComponentProps<typeof Header>> = {}) {
    const rendered = renderHeader({ project: null, ...overrides });
    fireEvent.click(screen.getByRole('button', { name: /Novo Projeto/ }));
    expect(screen.getByText('Novo Projeto de Discovery')).toBeTruthy();
    return rendered;
  }

  it('o chip Fintech preenche nome, descrição e cria com o blueprint fintech_b2b', () => {
    const { props } = openModal();

    fireEvent.click(screen.getByRole('button', { name: /Fintech B2B/ }));

    expect(screen.getByPlaceholderText(/Ex: Checkout One-Click/)).toHaveValue(
      'Plataforma de Liquidação & Conciliação Inteligente',
    );
    fireEvent.click(screen.getByRole('button', { name: /Criar e Iniciar Jornada/ }));

    expect(props.onCreateProject).toHaveBeenCalledWith(
      'Plataforma de Liquidação & Conciliação Inteligente',
      expect.stringContaining('conciliação em tempo real'),
      'fintech_b2b',
    );
  });

  it('o chip Healthtech cria com o blueprint healthtech_clinical', () => {
    const { props } = openModal();

    fireEvent.click(screen.getByRole('button', { name: /Healthtech/ }));
    fireEvent.click(screen.getByRole('button', { name: /Criar e Iniciar Jornada/ }));

    expect(props.onCreateProject).toHaveBeenCalledWith(
      'Healthtech: Onboarding Clínico & Prontuário Ágil',
      expect.any(String),
      'healthtech_clinical',
    );
  });

  it('o chip de Consultoria de IA preenche o nome padrão do blueprint', () => {
    openModal();

    fireEvent.click(screen.getByRole('button', { name: /Consultoria Discovery de IA/ }));

    expect(screen.getByPlaceholderText(/Ex: Checkout One-Click/)).toHaveValue(
      'Discovery de IA e Automação — Diagnóstico Operacional',
    );
  });

  it('cria com nome e descrição digitados e blueprint em branco por padrão', () => {
    const { props } = openModal();

    fireEvent.change(screen.getByPlaceholderText(/Ex: Checkout One-Click/), { target: { value: 'Checkout One-Click' } });
    fireEvent.change(screen.getByPlaceholderText(/Ex: Entender gargalos/), { target: { value: 'Abandono no checkout' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Iniciar Jornada/ }));

    expect(props.onCreateProject).toHaveBeenCalledWith('Checkout One-Click', 'Abandono no checkout', 'blank');
  });

  it('não cria quando o nome está vazio', () => {
    const { props } = openModal();

    fireEvent.click(screen.getByRole('button', { name: /Criar e Iniciar Jornada/ }));

    expect(props.onCreateProject).not.toHaveBeenCalled();
  });

  it('o botão Cancelar fecha o modal sem criar', () => {
    const { props } = openModal();

    fireEvent.change(screen.getByPlaceholderText(/Ex: Checkout One-Click/), { target: { value: 'Rascunho' } });
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/ }));

    expect(screen.queryByText('Novo Projeto de Discovery')).toBeNull();
    expect(props.onCreateProject).not.toHaveBeenCalled();
  });
});

describe('Header: modo área de trabalho', () => {
  it('mostra o seletor com o projeto ativo e troca ao selecionar outro', () => {
    const { props } = renderHeader({ project: projects[0], activeView: 'backlog' });

    const select = screen.getByDisplayValue('Projeto A');
    expect(select).toHaveValue('p1');
    fireEvent.change(select, { target: { value: 'p2' } });

    expect(props.onSelectProject).toHaveBeenCalledWith('p2');
  });

  it('mostra SALA PRONTA quando não está gravando', () => {
    renderHeader({ project: projects[0], activeView: 'backlog', isRecording: false });

    expect(screen.getByText('SALA PRONTA')).toBeTruthy();
  });

  it('mostra o tempo de gravação formatado quando está gravando', () => {
    renderHeader({ project: projects[0], activeView: 'backlog', isRecording: true, recordingDuration: 65 });

    expect(screen.getByText(/ESCUTANDO AO VIVO: 01:05/)).toBeTruthy();
  });

  it('o botão voltar navega para a gestão de projetos', () => {
    const { props } = renderHeader({ project: projects[0], activeView: 'backlog' });

    fireEvent.click(screen.getByRole('button', { name: /Gestão de Projetos/ }));

    expect(props.onNavigate).toHaveBeenCalledWith('projects');
  });

  it('sem onNavigate, o botão voltar usa onGoHome', () => {
    const { props } = renderHeader({ project: projects[0], activeView: 'backlog', onNavigate: undefined });

    fireEvent.click(screen.getByRole('button', { name: /Gestão de Projetos/ }));

    expect(props.onGoHome).toHaveBeenCalledTimes(1);
  });

  it('o botão Novo Projeto da área de trabalho abre o mesmo modal', () => {
    renderHeader({ project: projects[0], activeView: 'backlog' });

    fireEvent.click(screen.getByRole('button', { name: 'Novo Projeto' }));

    expect(screen.getByText('Novo Projeto de Discovery')).toBeTruthy();
  });
});

describe('Header: menu de exportação (Jira só no backlog — E6.2)', () => {
  it('o item de Jira navega para o backlog em vez de baixar CSV aqui', () => {
    const { props } = renderHeader({ project: projects[0], activeView: 'backlog' });

    fireEvent.click(screen.getByRole('button', { name: /Exportar/ }));
    fireEvent.click(screen.getByRole('button', { name: /Exportar para Jira \(no Backlog\)/ }));

    expect(props.onNavigate).toHaveBeenCalledWith('backlog');
    expect(downloadMock).not.toHaveBeenCalled();
  });

  it('não oferece mais o download direto de Jira CSV no menu', () => {
    renderHeader({ project: projects[0], activeView: 'backlog' });

    fireEvent.click(screen.getByRole('button', { name: /Exportar/ }));

    expect(screen.queryByRole('button', { name: /Jira Cloud \(CSV\)/ })).toBeNull();
  });

  it('exporta o relatório Markdown com o nome do projeto no arquivo', () => {
    renderHeader({ project: projects[0], activeView: 'backlog' });

    fireEvent.click(screen.getByRole('button', { name: /Exportar/ }));
    fireEvent.click(screen.getByRole('button', { name: /Relatório de Discovery/ }));

    expect(downloadMock).toHaveBeenCalledWith(
      '# Relatório de Discovery',
      'projeto_a_discovery.md',
      'text/markdown',
    );
  });
});
