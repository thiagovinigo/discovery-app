import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Sidebar } from './Sidebar';
import { APP_VIEWS } from '../state/useHashView';
import type { StageProgress } from '../services/nextStepService';

function renderSidebar(over: Partial<React.ComponentProps<typeof Sidebar>> = {}) {
  const onChange = vi.fn();
  const view = render(
    <Sidebar activeView="project_hub" onChange={onChange} transcriptCount={0} epicCount={0} sessionCount={0} projectName="Meu produto" {...over} />
  );
  return { onChange, ...view };
}

afterEach(() => {
  cleanup();
});

describe('Sidebar: as 5 áreas e o menu de apoio', () => {
  it('organiza o menu em Visão, Captura, Análise, Backlog e Entrega, mais Copiloto & Biblioteca', () => {
    const { container } = renderSidebar();

    const titles = [...container.querySelectorAll('.sidebar-group')].map(group => group.children[0].textContent);

    expect(titles).toEqual([
      'ETAPA 1Visão', 'ETAPA 2Captura', 'ETAPA 3Análise', 'ETAPA 4Backlog', 'ETAPA 5Entrega', 'APOIOCopiloto & Biblioteca'
    ]);
  });

  it('cada tela do app aparece uma única vez no menu: nada foi removido e nada se repete', () => {
    const { container } = renderSidebar();

    const shown = [...container.querySelectorAll('button[id^="nav-"]')].map(b => b.id.replace('nav-', ''));
    const expected = APP_VIEWS.filter(view => view !== 'projects');

    expect([...shown].sort()).toEqual([...expected].sort());
    expect(new Set(shown).size).toBe(shown.length);
  });

  it('coloca cada tela na área certa', () => {
    const { container } = renderSidebar();
    const groups = [...container.querySelectorAll('.sidebar-group')].map(group => ({
      title: group.children[0].textContent ?? '',
      views: [...group.querySelectorAll('button[id^="nav-"]')].map(b => b.id.replace('nav-', ''))
    }));
    const viewsOf = (name: string) => groups.find(g => g.title.endsWith(name))?.views;

    expect(viewsOf('Visão')).toEqual(['project_hub', 'stakeholders', 'notes']);
    expect(viewsOf('Captura')).toEqual(['agenda', 'live_room', 'meetings']);
    expect(viewsOf('Análise')).toEqual(['automation_discovery', 'brain_dashboard']);
    expect(viewsOf('Backlog')).toEqual(['backlog', 'refine']);
    expect(viewsOf('Entrega')).toEqual(['documentation', 'agent_studio']);
    expect(viewsOf('Copiloto & Biblioteca')).toEqual(['interview', 'copilot', 'knowledge_hub']);
  });

  it('clicar num item leva para a tela dele, e o item da tela atual fica marcado', () => {
    const { onChange } = renderSidebar({ activeView: 'notes' });

    fireEvent.click(screen.getByRole('button', { name: /Agenda de Reuniões/ }));

    expect(onChange).toHaveBeenCalledWith('agenda');
    expect(screen.getByRole('button', { name: /Anotações/ }).className).toContain('active');
  });

  it('mostra as contagens nos itens que têm algo', () => {
    renderSidebar({ epicCount: 4, sessionCount: 2, stakeholderCount: 3, noteCount: 5, upcomingMeetingCount: 1 });

    expect(within(screen.getByRole('button', { name: /Backlog & Histórias/ })).getByText('4')).toBeTruthy();
    expect(within(screen.getByRole('button', { name: /Stakeholders/ })).getByText('3')).toBeTruthy();
    expect(within(screen.getByRole('button', { name: /Anotações/ })).getByText('5')).toBeTruthy();
  });

  it('mostra o nome do projeto e não inventa um quando falta', () => {
    renderSidebar({ projectName: 'Meu produto' });
    expect(screen.getByText('Meu produto')).toBeTruthy();

    cleanup();
    renderSidebar({ projectName: undefined });
    expect(screen.getByText('Projeto sem nome')).toBeTruthy();
    expect(screen.queryByText(/Liquidação/)).toBeNull();
  });
});

describe('Sidebar: saída única e rótulos claros (Fase 1)', () => {
  it('não duplica a saída para Gestão de Projetos: ela vive só no cabeçalho', () => {
    renderSidebar();

    expect(screen.queryByRole('button', { name: /Gestão de Projetos/ })).toBeNull();
    expect(screen.getByText('Meu produto')).toBeTruthy();
  });

  it('o item do segundo cérebro não carrega a sigla C.O.D.E. no menu', () => {
    renderSidebar();

    expect(screen.getByRole('button', { name: 'Segundo Cérebro' })).toBeTruthy();
    expect(screen.queryByText(/C\.O\.D\.E\./)).toBeNull();
  });
});

describe('Sidebar: progresso das 5 etapas (stageProgress)', () => {
  const progressFixture: StageProgress[] = [
    { id: 'visao', label: 'Visão', status: 'done', detail: '2 stakeholders · proposta de valor preenchida' },
    { id: 'captura', label: 'Captura', status: 'current', detail: 'Nenhuma fala capturada' },
    { id: 'analise', label: 'Análise', status: 'todo', detail: 'Nenhum nó no mapa mental' },
    { id: 'backlog', label: 'Backlog', status: 'todo', detail: 'Nenhuma história' },
    { id: 'entrega', label: 'Entrega', status: 'todo', detail: 'Nenhuma história refinada ou pronta' }
  ];

  it('sem a prop, não mostra nenhum marcador de progresso e se comporta como antes', () => {
    renderSidebar();

    expect(screen.queryByText(/você está aqui/i)).toBeNull();
    expect(screen.queryByText('✓')).toBeNull();
    expect(screen.queryByText(/Nenhuma fala capturada/)).toBeNull();
  });

  it('marca a etapa concluída com ✓ e mostra onde o PO está', () => {
    const { container } = renderSidebar({ stageProgress: progressFixture });

    const visao = container.querySelectorAll('.sidebar-group')[0];
    expect(within(visao as HTMLElement).getByText('✓')).toBeTruthy();
    expect(within(visao as HTMLElement).getByText(/2 stakeholders · proposta de valor preenchida/)).toBeTruthy();
  });

  it('marca a etapa atual com "você está aqui" e mostra o que falta nela', () => {
    const { container } = renderSidebar({ stageProgress: progressFixture });

    const captura = container.querySelectorAll('.sidebar-group')[1];
    expect(within(captura as HTMLElement).getByText(/você está aqui/i)).toBeTruthy();
    expect(within(captura as HTMLElement).getByText(/Nenhuma fala capturada/)).toBeTruthy();
  });

  it('esmaece as etapas a fazer e mostra o detalhe delas', () => {
    const { container } = renderSidebar({ stageProgress: progressFixture });

    const groups = container.querySelectorAll('.sidebar-group');
    expect((groups[2] as HTMLElement).style.opacity).toBe('0.55');
    expect((groups[4] as HTMLElement).style.opacity).toBe('0.55');
    expect(within(groups[3] as HTMLElement).getByText(/Nenhuma história/)).toBeTruthy();
    // A etapa atual não é esmaecida
    expect((groups[1] as HTMLElement).style.opacity).toBe('');
  });

  it('o grupo de apoio não recebe marcador de progresso', () => {
    const { container } = renderSidebar({ stageProgress: progressFixture });

    const apoio = container.querySelectorAll('.sidebar-group')[5];
    expect(within(apoio as HTMLElement).queryByText(/você está aqui/i)).toBeNull();
    expect(within(apoio as HTMLElement).queryByText('✓')).toBeNull();
    expect((apoio as HTMLElement).style.opacity).toBe('');
  });
});
