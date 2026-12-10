import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storageService } from '../services/storageService';
import { appendSegment } from '../services/sessionService';
import { createProjectActions, createProjectSelectionActions } from './projectActions';
import type { ProjectBlueprintId } from '../services/projectBlueprints';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';

let projectId: string;
const load = (): DiscoveryProject => storageService.getAllProjects().find(p => p.id === projectId)!;

function setup(session?: MeetingSession) {
  const deps = {
    project: load(),
    session,
    refresh: vi.fn(),
    saveProject: vi.fn(),
    showNotice: vi.fn(),
    openLiveRoom: vi.fn()
  };
  return { deps, actions: createProjectActions(deps) };
}

beforeEach(() => {
  localStorage.clear();
  projectId = storageService.createNewProject('Projeto', 'Descrição').id;
});

describe('createProjectActions: stakeholders', () => {
  it('cadastrar grava, atualiza a tela e avisa', () => {
    const { actions, deps } = setup();

    actions.handleAddStakeholder({ name: 'Ana', role: 'decisor', interest: 'alto', influence: 'alto' });

    expect(load().stakeholders).toHaveLength(1);
    expect(deps.refresh).toHaveBeenCalledTimes(1);
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Ana'));
  });

  it('nome vazio mostra o erro e não atualiza a tela', () => {
    const { actions, deps } = setup();

    actions.handleAddStakeholder({ name: ' ', role: 'outro', interest: 'medio', influence: 'medio' });

    expect(deps.showNotice).toHaveBeenCalledWith('error', expect.stringMatching(/nome/i));
    expect(deps.refresh).not.toHaveBeenCalled();
    expect(load().stakeholders).toEqual([]);
  });
});

describe('createProjectActions: entrevista', () => {
  it('pular uma pergunta salva o projeto com a etapa marcada', () => {
    const { actions, deps } = setup();

    actions.handleInterviewSkip('problem');

    const saved = deps.saveProject.mock.calls[0][0] as DiscoveryProject;
    expect(saved.interview?.skipped).toEqual(['problem']);
  });

  it('confirmar uma resposta salva o PRD e avisa', () => {
    const { actions, deps } = setup();

    actions.handleInterviewConfirm('problem', 'Faltas sem aviso');

    expect((deps.saveProject.mock.calls[0][0] as DiscoveryProject).prd.problemStatement).toBe('Faltas sem aviso');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.any(String));
  });
});

describe('createProjectActions: reuniões', () => {
  it('iniciar uma reunião que não existe mostra erro e não abre a sala', () => {
    const { actions, deps } = setup();

    actions.handleStartMeeting('nao-existe');

    expect(deps.showNotice).toHaveBeenCalledWith('error', expect.any(String));
    expect(deps.openLiveRoom).not.toHaveBeenCalled();
  });

  it('marcar e iniciar abre a sala', () => {
    const { actions, deps } = setup();
    actions.handleScheduleMeeting({ title: 'Kickoff', type: 'alignment', startsAt: '2099-03-10T14:00' });
    const meetingId = load().scheduledMeetings![0].id;

    actions.handleStartMeeting(meetingId);

    expect(deps.openLiveRoom).toHaveBeenCalledTimes(1);
    expect(load().sessions[0].title).toBe('Kickoff');
  });

  it('fechamento sem sala ativa não faz nada; sem respostas mostra erro', () => {
    const none = setup();
    none.actions.handleSaveClosing({ clear: 'x', open: '', nextAction: '' });
    expect(none.deps.showNotice).not.toHaveBeenCalled();

    const session = storageService.createNewSession(projectId, 'Sala');
    const withSession = setup(session);
    withSession.actions.handleSaveClosing({ clear: ' ', open: '', nextAction: '' });
    expect(withSession.deps.showNotice).toHaveBeenCalledWith('error', expect.stringMatching(/ao menos uma/i));
  });
});

describe('createProjectActions: anotações', () => {
  it('anotar e promover a decisão e a história atualiza a tela a cada passo', () => {
    const { actions, deps } = setup();

    actions.handleAddNote({ text: 'Adiar o lançamento', tags: [] });
    const noteId = load().notes![0].id;
    actions.handlePromoteNoteToDecision(noteId);
    actions.handlePromoteNoteToStory(noteId);

    expect(load().decisionLog).toHaveLength(1);
    expect(load().epics.some(e => e.title === 'Anotações do projeto')).toBe(true);
    expect(deps.refresh).toHaveBeenCalledTimes(3);
  });
});

describe('createProjectSelectionActions: seleção e ciclo de vida do projeto', () => {
  const setupSelection = () => {
    const deps = {
      select: vi.fn((id: string) => {
        storageService.setActiveProjectId(id);
      }),
      create: vi.fn((name: string, description: string, blueprintId?: ProjectBlueprintId) =>
        storageService.createNewProject(name, description, blueprintId)
      ),
      importFromJson: vi.fn((json: string) => storageService.importProject(json)),
      remove: vi.fn((id: string) => {
        storageService.deleteProject(id);
      }),
      clearAll: vi.fn(() => {
        storageService.clearAllProjects();
      }),
      refresh: vi.fn(),
      setActiveView: vi.fn(),
      showNotice: vi.fn()
    };
    return { deps, actions: createProjectSelectionActions(deps) };
  };

  it('selecionar troca o projeto ativo no armazenamento', () => {
    const { actions, deps } = setupSelection();

    actions.handleSelectProject(projectId);

    expect(deps.select).toHaveBeenCalledWith(projectId);
    expect(storageService.getActiveProjectId()).toBe(projectId);
  });

  it('abrir entra no hub por padrão', () => {
    const { actions, deps } = setupSelection();

    actions.handleOpenProject(projectId);

    expect(deps.select).toHaveBeenCalledWith(projectId);
    expect(deps.setActiveView).toHaveBeenCalledWith('project_hub');
  });

  it('abrir a sala com falas na sessão atual cria uma sessão nova antes de entrar', () => {
    const session = storageService.createNewSession(projectId, 'Sala');
    appendSegment(projectId, session.id, {
      id: 'seg-1',
      speaker: 'Usuário / Stakeholder',
      text: 'A recepção liga o dia todo.',
      timestamp: '10:00',
      isFinal: true
    });
    const { actions, deps } = setupSelection();

    actions.handleOpenProject(projectId, 'live_room');

    expect(storageService.getAllProjects()[0].sessions).toHaveLength(2);
    expect(deps.refresh).toHaveBeenCalled();
    expect(deps.setActiveView).toHaveBeenCalledWith('live_room');
  });

  it('abrir a sala sem falas não cria sessão nova', () => {
    storageService.createNewSession(projectId, 'Sala');
    const { actions, deps } = setupSelection();

    actions.handleOpenProject(projectId, 'live_room');

    expect(storageService.getAllProjects()[0].sessions).toHaveLength(1);
    expect(deps.refresh).not.toHaveBeenCalled();
    expect(deps.setActiveView).toHaveBeenCalledWith('live_room');
  });

  it('criar entra no hub e avisa; com blueprint de automação entra no discovery de IA', () => {
    const { actions, deps } = setupSelection();

    actions.handleCreateProject('Novo', 'Desc');
    expect(deps.setActiveView).toHaveBeenCalledWith('project_hub');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Novo'));

    actions.handleCreateProject('Auto', 'Desc', 'ai_automation_discovery');
    expect(deps.setActiveView).toHaveBeenCalledWith('automation_discovery');
  });

  it('importar JSON válido avisa sucesso; inválido mostra o erro sem criar nada', () => {
    const { actions, deps } = setupSelection();
    const exported = JSON.stringify(load());

    actions.handleImportProjectJson(exported);
    expect(storageService.getAllProjects()).toHaveLength(2);
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('importado'));

    actions.handleImportProjectJson('{nao-json');
    expect(deps.showNotice).toHaveBeenCalledWith('error', expect.stringMatching(/JSON/));
    expect(storageService.getAllProjects()).toHaveLength(2);
  });

  it('excluir remove o projeto e avisa', () => {
    const { actions, deps } = setupSelection();

    actions.handleDeleteProject(projectId);

    expect(storageService.getAllProjects()).toEqual([]);
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('excluído'));
  });

  it('apagar tudo limpa, volta para a tela inicial e avisa', () => {
    const { actions, deps } = setupSelection();

    actions.handleClearAllProjects();

    expect(storageService.getAllProjects()).toEqual([]);
    expect(deps.setActiveView).toHaveBeenCalledWith('projects');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('apagados'));
  });
});
