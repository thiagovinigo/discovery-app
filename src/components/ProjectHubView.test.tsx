import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProjectHubView } from './ProjectHubView';
import { storageService } from '../services/storageService';
import type { DiscoveryProject } from '../types/discovery';

let project: DiscoveryProject;

beforeEach(() => {
  localStorage.clear();
  project = storageService.createNewProject('Meu app', 'Ajudar clínicas a confirmar consultas');
});

afterEach(() => {
  cleanup();
});

function renderHub(current: DiscoveryProject = project) {
  const onUpdate = vi.fn();
  render(<ProjectHubView project={current} onUpdateProject={onUpdate} onNavigateToView={vi.fn()} />);
  return onUpdate;
}

describe('ProjectHubView: projeto novo (E9.0b)', () => {
  it('não mostra número, meta nem público que o usuário não escreveu', () => {
    renderHub();

    for (const fictional of [/160h/, /R\$ 24\.000/, /12\.4x/, /92%/, /Calculadora de ROI/i, /liquidação/i, /lojistas/i, /CFOs/]) {
      expect(screen.queryByText(fictional)).toBeNull();
    }
  });

  it('mostra o nome e a descrição que o usuário informou', () => {
    renderHub();

    expect(screen.getByText('Meu app')).toBeTruthy();
    expect(screen.getByText('Ajudar clínicas a confirmar consultas')).toBeTruthy();
  });

  it('indica o que ainda falta informar, em vez de texto de preenchimento', () => {
    renderHub();

    expect(screen.getAllByText(/Ainda não informado/).length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText('Proposta única de valor.')).toBeNull();
    expect(screen.queryByText('Personas e segmentos identificados.')).toBeNull();
  });

  it('os campos de edição começam vazios', () => {
    renderHub();
    fireEvent.click(screen.getByRole('button', { name: /Editar Detalhes do Produto/ }));

    expect((screen.getByLabelText('Proposta Única de Valor') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('North Star Metric') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('Público Alvo') as HTMLInputElement).value).toBe('');
  });
});

describe('ProjectHubView: painel de atenção', () => {
  function projectWithAttention(): DiscoveryProject {
    return {
      ...project,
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
      decisionLog: [{
        id: 'd1', date: '2026-12-01', decision: 'Usar checkout próprio', context: 'Taxa do gateway',
        driver: 'Financeiro', consequences: 'Mais trabalho de dev', status: 'revisiting'
      }]
    };
  }

  it('mostra o painel com os itens que precisam de atenção e o link navega', () => {
    const onNavigateToView = vi.fn();
    render(<ProjectHubView project={projectWithAttention()} onUpdateProject={vi.fn()} onNavigateToView={onNavigateToView} />);

    expect(screen.getByRole('heading', { name: /O que precisa da sua atenção/ })).toBeTruthy();
    expect(screen.getByText('Exportar relatório em PDF')).toBeTruthy();
    expect(screen.getByText('Quando foi a última vez que isso aconteceu?')).toBeTruthy();
    expect(screen.getByText('Usar checkout próprio')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Usar checkout próprio/ }));
    expect(onNavigateToView).toHaveBeenCalledWith('documentation');
  });

  it('sem nada pendente, mostra que está tudo em dia', () => {
    renderHub();

    expect(screen.getByText('Nada precisando da sua atenção no momento.')).toBeTruthy();
    expect(screen.queryByText('Exportar relatório em PDF')).toBeNull();
  });
});

describe('ProjectHubView: edição', () => {
  it('salva a proposta de valor, a North Star e o público informados', () => {
    const onUpdate = renderHub();
    fireEvent.click(screen.getByRole('button', { name: /Editar Detalhes do Produto/ }));

    fireEvent.change(screen.getByLabelText('Proposta Única de Valor'), { target: { value: 'Menos faltas nas consultas' } });
    fireEvent.change(screen.getByLabelText('North Star Metric'), { target: { value: 'Taxa de comparecimento' } });
    fireEvent.change(screen.getByLabelText('Público Alvo'), { target: { value: 'Recepcionistas de clínicas' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/ }));

    const saved = onUpdate.mock.calls[0][0] as DiscoveryProject;
    expect(saved.prd.valueProposition).toBe('Menos faltas nas consultas');
    expect(saved.prd.northStarMetric).toBe('Taxa de comparecimento');
    expect(saved.prd.targetAudience).toBe('Recepcionistas de clínicas');
  });

  it('a North Star salva volta a aparecer quando o projeto é reaberto', () => {
    renderHub({ ...project, prd: { ...project.prd, northStarMetric: 'Taxa de comparecimento' } });

    expect(screen.getByText('Taxa de comparecimento')).toBeTruthy();
  });
});
