import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AttentionPanel } from './AttentionPanel';
import type { DiscoveryProject } from '../types/discovery';

afterEach(() => {
  cleanup();
});

function projectWithAttention(): DiscoveryProject {
  return {
    id: 'p1', name: 'P', description: '', createdAt: '2026-01-01', updatedAt: '2026-01-01',
    activeSessionId: 'sess-ativa',
    sessions: [
      {
        id: 'sess-ativa', title: 'Hoje', date: '09/12/2026', durationSeconds: 0, participants: [],
        rawTranscript: [], summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
        liveQuestions: [], painPoints: [], jtbds: [], mindMapNodes: [], mindMapEdges: [], userFlowSteps: []
      },
      {
        id: 'sess-1', title: 'Kickoff', date: '01/12/2026', durationSeconds: 0, participants: [],
        rawTranscript: [], summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
        liveQuestions: [{
          id: 'q1', question: 'Quando foi a última vez que isso aconteceu?', reason: 'Mom Test: fato recente vale mais.',
          category: 'mom_test', asked: false, timestamp: 'Agora'
        }],
        painPoints: [], jtbds: [], mindMapNodes: [], mindMapEdges: [], userFlowSteps: []
      }
    ],
    okrs: [],
    epics: [{
      id: 'e1', title: 'Relatórios', objective: 'Dar visibilidade', businessValue: '',
      status: 'discovery',
      validation: { status: 'validated', evidences: [] },
      features: [{
        id: 'f1', epicId: 'e1', title: 'Exportação', description: '', valueProposition: '', effort: 'S',
        validation: { status: 'validated', evidences: [] },
        userStories: [{
          id: 's1', featureId: 'f1', title: 'Exportar relatório em PDF', asA: 'diretor',
          iWantTo: 'exportar o relatório', soThat: 'enviar ao conselho',
          acceptanceCriteria: [], tasks: [],
          validation: { status: 'contested', evidences: [] }
        }]
      }]
    }],
    prd: {} as DiscoveryProject['prd'],
    leanCanvas: {} as DiscoveryProject['leanCanvas'],
    decisionLog: [{
      id: 'd1', date: '2026-12-01', decision: 'Usar checkout próprio', context: 'Taxa do gateway',
      driver: 'Financeiro', consequences: 'Mais trabalho de dev', status: 'revisiting'
    }]
  } as unknown as DiscoveryProject;
}

function renderPanel(project: DiscoveryProject) {
  const onNavigateToView = vi.fn();
  render(<AttentionPanel project={project} onNavigateToView={onNavigateToView} />);
  return onNavigateToView;
}

describe('AttentionPanel', () => {
  it('mostra os grupos com contagem e só os itens derivados do projeto', () => {
    renderPanel(projectWithAttention());

    expect(screen.getByRole('heading', { name: /O que precisa da sua atenção/ })).toBeTruthy();
    expect(screen.getByText('Histórias contestadas (1)')).toBeTruthy();
    expect(screen.getByText('Perguntas sem resposta (1)')).toBeTruthy();
    expect(screen.getByText('Decisões em aberto (1)')).toBeTruthy();
    expect(screen.queryByText(/Hipóteses sem validação/)).toBeNull();
    expect(screen.getByText('Exportar relatório em PDF')).toBeTruthy();
    expect(screen.getByText('Quando foi a última vez que isso aconteceu?')).toBeTruthy();
    expect(screen.getByText('Usar checkout próprio')).toBeTruthy();
  });

  it('cada item navega para a tela que sabe agir sobre ele', () => {
    const onNavigateToView = renderPanel(projectWithAttention());

    fireEvent.click(screen.getByRole('button', { name: /Exportar relatório em PDF/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('backlog');

    fireEvent.click(screen.getByRole('button', { name: /Quando foi a última vez que isso aconteceu/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('live_room');

    fireEvent.click(screen.getByRole('button', { name: /Usar checkout próprio/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('documentation');
  });

  it('quando não há nada, diz que está tudo em dia e não inventa itens', () => {
    const empty: DiscoveryProject = {
      id: 'p1', name: 'P', description: '', createdAt: '2026-01-01', updatedAt: '2026-01-01',
      sessions: [], okrs: [], epics: [], prd: {} as DiscoveryProject['prd'],
      leanCanvas: {} as DiscoveryProject['leanCanvas'], decisionLog: []
    } as unknown as DiscoveryProject;

    renderPanel(empty);

    expect(screen.getByText('Nada precisando da sua atenção no momento.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('item validado e decisão aprovada não aparecem', () => {
    const project = projectWithAttention();
    project.epics[0].features[0].userStories[0].validation = { status: 'validated', evidences: [] };
    project.decisionLog[0].status = 'approved';

    renderPanel(project);

    expect(screen.queryByText('Exportar relatório em PDF')).toBeNull();
    expect(screen.queryByText('Usar checkout próprio')).toBeNull();
    expect(screen.getByText('Quando foi a última vez que isso aconteceu?')).toBeTruthy();
  });
});
