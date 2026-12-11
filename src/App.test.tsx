import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App } from './App';
import { storageService } from './services/storageService';

// As telas são carregadas sob demanda (React.lazy, code-splitting do E13): a
// primeira abertura de cada tela aguarda a transformação do chunk, então os
// findBy/waitFor deste arquivo toleram até 5s e cada teste até 20s, sem
// afrouxar nenhuma asserção.
configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 20000 });

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('App: a tela fica na URL', () => {
  const createProject = async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));
    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: 'Meu produto' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));
  };

  it('ir para uma tela muda o hash da URL', async () => {
    await createProject();

    fireEvent.click(await screen.findByRole('button', { name: /Anotações/ }));

    expect(window.location.hash).toBe('#/notes');
    expect(await screen.findByLabelText('Nova anotação')).toBeTruthy();
  });

  it('abrir um link com o hash de uma tela cai direto nela', async () => {
    await createProject();
    await screen.findByRole('button', { name: /Anotações/ });
    cleanup();
    window.history.replaceState(null, '', '/#/agenda');

    render(<App />);

    expect(await screen.findByLabelText('Título da reunião')).toBeTruthy();
  });

  it('o botão voltar do navegador volta para a tela anterior', async () => {
    await createProject();
    fireEvent.click(await screen.findByRole('button', { name: /Anotações/ }));
    await screen.findByLabelText('Nova anotação');

    fireEvent.click(await screen.findByRole('button', { name: /Agenda de Reuniões/ }));
    await screen.findByLabelText('Título da reunião');

    window.location.hash = '#/notes';

    expect(await screen.findByLabelText('Nova anotação')).toBeTruthy();
  });
});

describe('App: começo limpo', () => {
  it('sem nenhum projeto, mostra a tela inicial com o convite para criar o primeiro (não fica em branco)', async () => {
    render(<App />);

    expect(await screen.findByText('Nenhum projeto cadastrado')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Criar Meu Primeiro Projeto/ })).toBeTruthy();
  });

  it('não traz projeto de exemplo nem oferece apagar tudo quando está vazio', async () => {
    render(<App />);
    await screen.findByText('Nenhum projeto cadastrado');

    expect(screen.queryByText(/Plataforma de Liquidação/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Apagar todos os projetos/ })).toBeNull();
    expect(storageService.getAllProjects()).toEqual([]);
  });

  it('criar o primeiro projeto entra nele e o persiste', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));

    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: 'Meu produto' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));

    await waitFor(() => expect(storageService.getAllProjects()).toHaveLength(1));
    expect(storageService.getAllProjects()[0].name).toBe('Meu produto');
    expect((await screen.findAllByText(/Meu produto/)).length).toBeGreaterThan(0);
    expect(screen.queryByText('Nenhum projeto cadastrado')).toBeNull();
  });
});

describe('App: agenda de reuniões', () => {
  it('marcar uma reunião e iniciá-la abre a sala já com tipo, pauta e objetivo', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));
    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: 'Meu produto' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));

    fireEvent.click(await screen.findByRole('button', { name: /Agenda de Reuniões/ }));
    fireEvent.change(await screen.findByLabelText('Título da reunião'), { target: { value: 'Kickoff' } });
    fireEvent.change(screen.getByLabelText('Tipo da conversa'), { target: { value: 'alignment' } });
    fireEvent.change(screen.getByLabelText('Data e hora'), { target: { value: '2099-03-10T14:00' } });
    fireEvent.change(screen.getByLabelText('Objetivo'), { target: { value: 'Fechar o escopo' } });
    fireEvent.change(screen.getByLabelText('Pauta (um item por linha)'), { target: { value: 'Prazo\nOrçamento' } });
    fireEvent.click(screen.getByRole('button', { name: 'Marcar reunião' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Iniciar reunião' }));

    expect(await screen.findByLabelText('Pauta da reunião')).toBeTruthy();
    expect(screen.getByText(/Fechar o escopo/)).toBeTruthy();
    await waitFor(() => {
      const project = storageService.getAllProjects()[0];
      expect(project.sessions[0]).toMatchObject({ title: 'Kickoff', type: 'alignment', agenda: ['Prazo', 'Orçamento'] });
      expect(project.scheduledMeetings![0].status).toBe('started');
    });
  }, 20000);
});

describe('App: fechamento da reunião', () => {
  it('encerrar a reunião com o copiloto grava uma anotação #fechamento ligada à sala', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));
    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: 'Meu produto' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));

    fireEvent.click(await screen.findByRole('button', { name: /Gravação & Sala ao Vivo/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Iniciar primeira sessão/ }));
    // O fechamento vive na aba "Fechamento" da preparação da sala (Fase 1)
    fireEvent.click(await screen.findByRole('tab', { name: 'Fechamento' }));
    fireEvent.change(await screen.findByLabelText('O que ficou claro?'), { target: { value: 'Escopo fechado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar fechamento' }));

    await waitFor(() => {
      const project = storageService.getAllProjects()[0];
      expect(project.notes).toHaveLength(1);
      expect(project.notes![0]).toMatchObject({ tags: ['fechamento'], sessionId: project.sessions[0].id });
    });
    expect(await screen.findByRole('button', { name: 'Atualizar fechamento' })).toBeTruthy();
  });
});

describe('App: anotações', () => {
  it('anotar, buscar e transformar em decisão e em história do backlog', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));
    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: 'Meu produto' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));

    fireEvent.click(await screen.findByRole('button', { name: /Anotações/ }));
    fireEvent.change(await screen.findByLabelText('Nova anotação'), { target: { value: 'Adiar o lançamento\nO time pediu mais tempo.' } });
    fireEvent.change(screen.getByLabelText('Etiquetas'), { target: { value: 'prazo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar anotação' }));

    await waitFor(() => expect(storageService.getAllProjects()[0].notes).toHaveLength(1));
    fireEvent.click(await screen.findByRole('button', { name: 'Virar decisão' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Virar história' }));

    await waitFor(() => {
      const project = storageService.getAllProjects()[0];
      expect(project.decisionLog.map(d => d.decision)).toEqual(['Adiar o lançamento']);
      expect(project.epics.find(e => e.title === 'Anotações do projeto')?.features[0].userStories).toHaveLength(1);
    });
    expect(await screen.findByText('Virou decisão')).toBeTruthy();
    expect(screen.getByText('Virou história')).toBeTruthy();
  });
});

describe('App: copiloto entrevistador', () => {
  it('responder e confirmar grava no PRD e avança para a próxima pergunta', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));
    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: 'Meu produto' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));

    fireEvent.click(await screen.findByRole('button', { name: /Copiloto me entrevista/ }));
    fireEvent.change(await screen.findByLabelText('Sua resposta'), {
      target: { value: 'A recepção gasta duas horas por dia ligando para confirmar consultas e ainda assim um em cada cinco pacientes falta.' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar resposta' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(storageService.getAllProjects()[0].prd.problemStatement).toContain('duas horas por dia'));
    expect(await screen.findByText('Pergunta 2 de 10')).toBeTruthy();
  });
});

describe('App: roteamento por hash cobre todas as telas', () => {
  it('cada hash abre a sua tela e um hash desconhecido cai na tela inicial', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));
    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: 'Meu produto' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));
    await screen.findByText('Hub do Projeto & Fluxo do PO');

    const routes: Array<[string, 'text' | 'label' | 'region', string]> = [
      ['projects', 'text', 'Seus Projetos de Discovery & Delivery'],
      ['project_hub', 'text', 'Hub do Projeto & Fluxo do PO'],
      ['brain_dashboard', 'text', 'Segundo Cérebro: Centro de Inteligência Cognitiva'],
      ['live_room', 'text', 'Iniciar primeira sessão'],
      ['meetings', 'label', 'Histórico de reuniões'],
      ['backlog', 'text', 'Discovery ao Done Engine'],
      ['documentation', 'text', 'PRD Vivo'],
      ['refine', 'text', 'Caminho Feliz vs Exceções'],
      ['copilot', 'region', 'Chat com a IA'],
      ['po_space', 'region', 'Chat com a IA'],
      ['product_audit', 'text', 'Banca Especialista de Auditoria'],
      ['knowledge_hub', 'text', 'Acervo Ágil & IA: Frameworks, Escala e Métodos'],
      ['agent_studio', 'text', 'Central de Agentes Especialistas de IA & Material Git'],
      ['stakeholders', 'label', 'Cadastro de stakeholder'],
      ['interview', 'label', 'Sua resposta'],
      ['notes', 'label', 'Nova anotação'],
      ['agenda', 'label', 'Título da reunião'],
      ['automation_discovery', 'text', 'Oportunidades Ativas']
    ];
    for (const [view, kind, marker] of routes) {
      window.location.hash = `#/${view}`;
      const found =
        kind === 'text'
          ? await screen.findByText(marker)
          : kind === 'label'
            ? await screen.findByLabelText(marker)
            : await screen.findByRole('region', { name: marker });
      expect(found, `tela ${view} (marcador "${marker}")`).toBeTruthy();
      expect(window.location.hash).toBe(`#/${view}`);
    }

    window.location.hash = '#/tela_que_nao_existe';
    expect(await screen.findByText('Seus Projetos de Discovery & Delivery')).toBeTruthy();
  }, 20000);
});

describe('App: handlers de projeto na tela inicial', () => {
  const createProjectNamed = async (name: string, first = false) => {
    if (first) {
      fireEvent.click(await screen.findByRole('button', { name: /Criar Meu Primeiro Projeto/ }));
    } else {
      // O botão do cabeçalho também se chama "Novo Projeto": o do hero tem id próprio
      fireEvent.click(document.getElementById('btn-hero-new-project')!);
    }
    fireEvent.change(screen.getByLabelText(/Nome do Projeto/), { target: { value: name } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Começar Trabalho/ }));
    await screen.findByText('Hub do Projeto & Fluxo do PO');
  };

  const goToProjects = async () => {
    window.location.hash = '#/';
    await screen.findByText('Seus Projetos de Discovery & Delivery');
  };

  it('abrir outro projeto na tela inicial troca o projeto ativo e entra no hub dele', async () => {
    render(<App />);
    await createProjectNamed('Projeto A', true);
    await goToProjects();
    await createProjectNamed('Projeto B');
    expect(storageService.getActiveProject()?.name).toBe('Projeto B');

    await goToProjects();
    const idA = storageService.getAllProjects().find(p => p.name === 'Projeto A')!.id;
    const cardA = document.getElementById(`project-card-${idA}`);
    expect(cardA).not.toBeNull();
    fireEvent.click(within(cardA!).getByRole('button', { name: /Entrar no Projeto/ }));

    expect(storageService.getActiveProject()?.name).toBe('Projeto A');
    expect(await screen.findByText('Hub do Projeto & Fluxo do PO')).toBeTruthy();
  });

  it('excluir um projeto o remove e a tela inicial volta a ficar vazia', async () => {
    render(<App />);
    await createProjectNamed('Projeto A', true);
    await goToProjects();

    const idA = storageService.getAllProjects().find(p => p.name === 'Projeto A')!.id;
    const cardA = document.getElementById(`project-card-${idA}`)!;
    fireEvent.click(within(cardA).getByTitle('Excluir este projeto'));
    fireEvent.click(within(cardA).getByRole('button', { name: 'Confirmar exclusão' }));

    expect(storageService.getAllProjects()).toEqual([]);
    expect(await screen.findByText('Nenhum projeto cadastrado')).toBeTruthy();
  });

  it('apagar todos os projetos limpa tudo e volta a tela inicial vazia', async () => {
    render(<App />);
    await createProjectNamed('Projeto A', true);
    await goToProjects();
    await createProjectNamed('Projeto B');
    await goToProjects();

    fireEvent.click(screen.getByRole('button', { name: 'Apagar todos os projetos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar limpeza total' }));

    expect(storageService.getAllProjects()).toEqual([]);
    expect(await screen.findByText('Nenhum projeto cadastrado')).toBeTruthy();
  });

  it('importar um JSON válido cria a cópia importada na lista', async () => {
    render(<App />);
    await createProjectNamed('Meu produto', true);
    const exported = JSON.stringify(storageService.getAllProjects()[0]);
    await goToProjects();

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([exported], 'backup.json', { type: 'application/json' })] } });

    await waitFor(() => expect(storageService.getAllProjects()).toHaveLength(2));
    expect(storageService.getAllProjects().some(p => p.name === 'Meu produto (importado)')).toBe(true);
  });
});

describe('App: migração de mapa legado', () => {
  it('mapa antigo com nós soltos ganha estrutura em árvore ao abrir o app', async () => {
    const project = storageService.createNewProject('Meu produto', 'Desc');
    const session = storageService.createNewSession(project.id, 'Sala');
    storageService.updateProject(project.id, p => ({
      ...p,
      sessions: p.sessions.map(s =>
        s.id === session.id
          ? {
              ...s,
              mindMapNodes: [
                { id: 'root', type: 'root', label: project.name, x: 0, y: 0 },
                { id: 'legado-1', type: 'topic', label: 'Preço', x: 10, y: 10 }
              ]
            }
          : s
      )
    }));

    render(<App />);
    await screen.findByText('Seus Projetos de Discovery & Delivery');

    window.location.hash = '#/project_hub';
    await screen.findByText('Hub do Projeto & Fluxo do PO');

    await waitFor(() => {
      const nodes = storageService.getAllProjects()[0].sessions[0].mindMapNodes;
      expect(nodes.filter(n => n.type !== 'root' && !n.parentId)).toEqual([]);
    });
  });
});
