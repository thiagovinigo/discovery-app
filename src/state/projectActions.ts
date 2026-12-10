import {
  addStakeholder,
  removeStakeholder,
  updateStakeholder
} from '../services/stakeholderService';
import type { StakeholderInput } from '../services/stakeholderService';
import { applyAnswer, skipStep } from '../services/interviewService';
import { addNote, promoteToDecision, promoteToStory, removeNote, updateNote } from '../services/noteService';
import type { NoteInput } from '../services/noteService';
import { cancelMeeting, removeMeeting, scheduleMeeting, startMeeting } from '../services/meetingService';
import type { MeetingInput } from '../services/meetingService';
import { saveClosing } from '../services/meetingCopilotService';
import type { ClosingAnswers } from '../services/meetingCopilotService';
import { storageService } from '../services/storageService';
import { getProjectBlueprint } from '../services/projectBlueprints';
import type { ProjectBlueprintId } from '../services/projectBlueprints';
import type { AppView } from '../components/Sidebar';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';

type NoticeType = 'error' | 'info' | 'success';

export interface ProjectActionsDeps {
  project: DiscoveryProject;
  /** Sala ativa, se houver. */
  session?: MeetingSession;
  /** Relê os projetos do armazenamento depois de uma gravação feita por um serviço. */
  refresh: () => void;
  /** Grava um projeto inteiro já alterado (usado pela entrevista, que é uma função pura). */
  saveProject: (project: DiscoveryProject) => void;
  showNotice: (type: NoticeType, text: string) => void;
  openLiveRoom: () => void;
}

const messageOf = (e: unknown, fallback: string): string => (e instanceof Error && e.message ? e.message : fallback);

/**
 * Ações do PO sobre o projeto ativo (stakeholders, entrevista, anotações, agenda e fechamento). Cada uma chama o serviço,
 * atualiza a tela e avisa o resultado. Não é um hook: o `App` a chama depois de garantir que existe um projeto.
 */
export function createProjectActions({ project, session, refresh, saveProject, showNotice, openLiveRoom }: ProjectActionsDeps) {
  const projectId = project.id;

  /** Executa a ação; se o serviço lançar erro, mostra a mensagem em vez de quebrar a tela. */
  const attempt = (fallbackError: string, action: () => void) => {
    try {
      action();
    } catch (e: unknown) {
      showNotice('error', messageOf(e, fallbackError));
    }
  };

  return {
    handleAddStakeholder: (input: StakeholderInput) =>
      attempt('Não foi possível cadastrar o stakeholder.', () => {
        addStakeholder(projectId, input);
        refresh();
        showNotice('success', `${input.name} foi cadastrado(a) como stakeholder.`);
      }),

    handleUpdateStakeholder: (stakeholderId: string, changes: Partial<StakeholderInput>) =>
      attempt('Não foi possível atualizar o stakeholder.', () => {
        updateStakeholder(projectId, stakeholderId, changes);
        refresh();
        showNotice('success', 'Stakeholder atualizado.');
      }),

    handleRemoveStakeholder: (stakeholderId: string) => {
      removeStakeholder(projectId, stakeholderId);
      refresh();
      showNotice('info', 'Stakeholder removido.');
    },

    handleInterviewConfirm: (stepId: string, answer: string) => {
      saveProject(applyAnswer(project, stepId, answer));
      showNotice('success', 'Resposta salva no projeto.');
    },

    handleInterviewSkip: (stepId: string) => {
      saveProject(skipStep(project, stepId));
    },

    handleAddNote: (input: NoteInput) =>
      attempt('Não foi possível salvar a anotação.', () => {
        addNote(projectId, input);
        refresh();
        showNotice('success', 'Anotação salva.');
      }),

    handleUpdateNote: (noteId: string, changes: Pick<NoteInput, 'text' | 'tags'>) =>
      attempt('Não foi possível editar a anotação.', () => {
        updateNote(projectId, noteId, changes);
        refresh();
      }),

    handleRemoveNote: (noteId: string) => {
      removeNote(projectId, noteId);
      refresh();
      showNotice('info', 'Anotação excluída.');
    },

    handlePromoteNoteToDecision: (noteId: string) => {
      promoteToDecision(projectId, noteId);
      refresh();
      showNotice('success', 'Anotação registrada no Decision Log (PRD Vivo).');
    },

    handlePromoteNoteToStory: (noteId: string) => {
      promoteToStory(projectId, noteId);
      refresh();
      showNotice('success', 'História criada no épico "Anotações do projeto" do Backlog.');
    },

    handleScheduleMeeting: (input: MeetingInput) =>
      attempt('Não foi possível marcar a reunião.', () => {
        scheduleMeeting(projectId, input);
        refresh();
        showNotice('success', `Reunião "${input.title.trim()}" marcada.`);
      }),

    handleStartMeeting: (meetingId: string) => {
      const started = startMeeting(projectId, meetingId);
      refresh();
      if (!started) {
        showNotice('error', 'Não foi possível iniciar esta reunião.');
        return;
      }
      openLiveRoom();
      showNotice('success', `Sala "${started.title}" aberta com a pauta e os participantes da agenda.`);
    },

    handleCancelMeeting: (meetingId: string) => {
      cancelMeeting(projectId, meetingId);
      refresh();
      showNotice('info', 'Reunião cancelada.');
    },

    handleRemoveMeeting: (meetingId: string) => {
      removeMeeting(projectId, meetingId);
      refresh();
    },

    handleSaveClosing: (answers: ClosingAnswers) => {
      if (!session) return;
      attempt('Não foi possível salvar o fechamento.', () => {
        saveClosing(projectId, session, answers);
        refresh();
        showNotice('success', 'Fechamento da reunião salvo em Anotações.');
      });
    }
  };
}

export interface ProjectSelectionActionsDeps {
  /** Troca o projeto ativo (do `useProjects`). */
  select: (projectId: string) => void;
  /** Cria o projeto (do `useProjects`) e devolve o criado. */
  create: (name: string, description: string, blueprintId?: ProjectBlueprintId) => DiscoveryProject;
  /** Importa um projeto exportado em JSON (do `useProjects`); lança erro se for inválido. */
  importFromJson: (jsonString: string) => DiscoveryProject;
  /** Exclui o projeto (do `useProjects`). */
  remove: (projectId: string) => void;
  /** Apaga todos os projetos (do `useProjects`). */
  clearAll: () => void;
  /** Relê os projetos do armazenamento (do `useProjects`). */
  refresh: () => void;
  /** Troca a tela ativa (o hash da URL). */
  setActiveView: (view: AppView) => void;
  showNotice: (type: NoticeType, text: string) => void;
}

/**
 * Seleção e ciclo de vida dos projetos (abrir, criar, importar, excluir, apagar tudo). Vive aqui porque a tela
 * vazia também usa estes handlers, antes de existir um projeto ativo. Não é um hook.
 */
export function createProjectSelectionActions({
  select,
  create,
  importFromJson,
  remove,
  clearAll,
  refresh,
  setActiveView,
  showNotice
}: ProjectSelectionActionsDeps) {
  return {
    handleSelectProject: (projectId: string) => {
      select(projectId);
    },

    handleOpenProject: (projectId: string, targetView: AppView = 'project_hub') => {
      select(projectId);
      if (targetView === 'live_room') {
        // Se já houver falas na sessão atual, ou se o usuário quiser nova reunião, deixamos preparado
        const proj = storageService.getActiveProject();
        const current = proj?.sessions.find(s => s.id === proj.activeSessionId) || proj?.sessions[0];
        if (proj && current && current.rawTranscript.length > 0) {
          // Cria nova sessão para nova reunião se a anterior já foi encerrada com falas
          storageService.createNewSession(proj.id);
          refresh();
        }
      }
      setActiveView(targetView);
    },

    handleCreateProject: (name: string, description: string, blueprintId?: ProjectBlueprintId) => {
      const newProj = create(name, description, blueprintId);
      setActiveView(blueprintId && blueprintId !== 'blank' ? getProjectBlueprint(blueprintId).recommendedEntryView : 'project_hub');
      showNotice('success', `Projeto "${newProj.name}" criado com sucesso!`);
    },

    handleImportProjectJson: (jsonString: string) => {
      try {
        const imported = importFromJson(jsonString);
        showNotice('success', `Projeto "${imported.name}" importado com sucesso!`);
      } catch (err: any) {
        showNotice('error', err?.message || 'Erro ao importar projeto.');
      }
    },

    handleDeleteProject: (projectId: string) => {
      remove(projectId);
      showNotice('info', 'Projeto excluído com sucesso.');
    },

    handleClearAllProjects: () => {
      clearAll();
      setActiveView('projects');
      showNotice('success', 'Todos os projetos foram apagados. Crie o seu para começar do zero.');
    }
  };
}
