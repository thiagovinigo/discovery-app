import {
  closeMeeting,
  editMindMap,
  markQuestionAsked,
  proposeFocusQuestions,
  refreshJourney,
  refreshMindMap,
  refreshStoryMap,
  setSessionFocus
} from '../services/sessionService';
import { setAssistantEnabled, setSessionType, runAssistant } from '../services/assistantService';
import type { MeetingType, TranscriptSegment } from '../types/discovery';
import type { DiscoveryProject, MeetingSession, StoryMapRelease } from '../types/discovery';
import { storageService } from '../services/storageService';
import { generateClosingReview } from '../services/backlogGeneration';
import { proposeStoryMapToBacklog } from '../services/storyMapService';
import { proposeMindMapNodeToBacklog } from '../services/mindMapService';
import { buildOfflinePrototype, generatePrototypeWithAI, appendPrototypeVersion, ensurePrototypeVersions, restorePrototypeVersion } from '../services/prototypeService';
import { dedupeProposalsAgainstPending, proposePrototypeChangesToBacklog, regenerateStaleScreen } from '../services/prototypeBacklogSyncService';
import type { ChatEditProposal } from '../services/prototypeChatService';
import { applySuggestions, assignSpeaker, suggestSpeakers } from '../services/speakerService';
import { generateMinutesWithAI, withMinutes } from '../services/minutesService';
import { generateJourneyWithAI } from '../services/journeyService';
import { syncStoryMap } from '../services/storyMapService';
import type { PendingReview } from './pendingReviewStore';
import type { RightTab } from '../components/LiveRoomView';
import type { NoticeType } from './useNotices';

export interface SessionActionsDeps {
  project: DiscoveryProject;
  /** Sala ativa, se houver. */
  session?: MeetingSession;
  /** Pacote de revisão pendente, para não propor ao backlog o que já está lá (Fase 4). */
  pendingReview?: PendingReview | null;
  /** Relê os projetos do armazenamento depois de uma gravação feita por um serviço. */
  refresh: () => void;
  /** Grava um projeto inteiro já alterado. */
  saveProject: (project: DiscoveryProject) => void;
  showNotice: (type: NoticeType, text: string) => void;
  setPendingReview: (next: PendingReview | null) => void;
  openBacklog: () => void;
  setActiveRightTab: (tab: RightTab) => void;
  /** True enquanto a gravação está ligada; encerrar a reunião para a gravação antes de fechar. */
  isRecording: boolean;
  stopRecording: () => void;
  setAssistantBusy: (busy: boolean) => void;
  setGeneratingPrototype: (busy: boolean) => void;
}

/**
 * Número da próxima versão do protótipo da sessão (1 se ainda não há nenhuma; migração do
 * protótipo legado conta como v1, então regenerar depois dela cria a v2).
 */
function nextPrototypeVersionNumber(session: MeetingSession): number {
  const versions = ensurePrototypeVersions(session).prototypeVersions ?? [];
  return versions.length === 0 ? 1 : Math.max(...versions.map(v => v.version)) + 1;
}

/**
 * Ações da Sala ao Vivo sobre a sessão ativa (tipo, foco, assistente, ciclo de vida da sala,
 * mapa mental, jornada, story map, ata e protótipo). Cada uma chama o serviço, atualiza a tela
 * e avisa o resultado. Não é um hook: o `App` a chama depois de garantir que existe um projeto,
 * no mesmo padrão de `createProjectActions` e `createBacklogActions`.
 */
export function createSessionActions({
  project,
  session,
  pendingReview,
  refresh,
  saveProject,
  showNotice,
  setPendingReview,
  openBacklog,
  setActiveRightTab,
  isRecording,
  stopRecording,
  setAssistantBusy,
  setGeneratingPrototype
}: SessionActionsDeps) {
  const projectId = project.id;
  const currentSession = session;

  const handleEditSession = (edit: (session: MeetingSession) => MeetingSession) => {
    if (!currentSession) return;
    editMindMap(projectId, currentSession.id, edit);
    refresh();
  };

  return {
    handleMarkQuestionAsked: (questionId: string) => {
      if (!currentSession) return;
      const updated = markQuestionAsked(projectId, currentSession.id, questionId);
      if (updated) refresh();
    },

    /** Marca a próxima pergunta pendente do prompter; devolve true se marcou alguma. */
    handleMarkNextQuestion: (): boolean => {
      const unasked = currentSession?.liveQuestions.find(q => !q.asked);
      if (!unasked) return false;
      const updated = markQuestionAsked(projectId, currentSession!.id, unasked.id);
      if (updated) refresh();
      return true;
    },

    handleChangeSessionType: (sessionId: string, type: MeetingType) => {
      setSessionType(projectId, sessionId, type);
      refresh();
    },

    /** Foco da sessão (E7.3): salvar muda as próximas perguntas e a análise, sem apagar as anteriores. */
    handleChangeSessionFocus: (sessionId: string, focus: string) => {
      setSessionFocus(projectId, sessionId, focus);
      refresh();
      showNotice('success', focus.trim() ? 'Foco da sessão atualizado.' : 'Foco da sessão removido.');
    },

    /** Botão "Propor novas perguntas": perguntas do foco atual entram no topo da lista. */
    handleProposeFocusQuestions: (sessionId: string) => {
      const before = currentSession?.liveQuestions.length ?? 0;
      const updated = proposeFocusQuestions(projectId, sessionId);
      refresh();
      const after = updated?.sessions.find(s => s.id === sessionId)?.liveQuestions.length ?? before;
      const added = after - before;
      showNotice(
        added > 0 ? 'success' : 'info',
        added > 0 ? `${added} pergunta(s) sobre o foco adicionada(s).` : 'As perguntas sobre esse foco já estão na lista.'
      );
    },

    handleToggleAssistant: (sessionId: string, enabled: boolean) => {
      setAssistantEnabled(projectId, sessionId, enabled);
      refresh();
      showNotice('info', enabled ? 'Assistente ligado: ele acompanha cada fala nova.' : 'Assistente desligado.');
    },

    handleRunAssistantNow: async (sessionId: string) => {
      setAssistantBusy(true);
      try {
        const updated = await runAssistant(projectId, sessionId, { force: true });
        if (updated) refresh();
        else showNotice('info', 'Não há falas para o assistente analisar ainda.');
      } finally {
        setAssistantBusy(false);
      }
    },

    handleStartFirstSession: () => {
      storageService.createNewSession(projectId);
      refresh();
    },

    handleClearCurrentSessionTranscript: () => {
      if (!currentSession) return;
      const updatedSession: MeetingSession = {
        ...currentSession,
        rawTranscript: [],
        painPoints: [],
        jtbds: [],
        liveQuestions: [],
        mindMapNodes: currentSession.mindMapNodes.filter(n => n.type === 'root'),
        mindMapEdges: []
      };
      const updatedProj: DiscoveryProject = {
        ...project,
        sessions: project.sessions.map(s => (s.id === currentSession.id ? updatedSession : s))
      };
      saveProject(updatedProj);
      showNotice('info', 'Falas e tópicos desta reunião foram limpos com sucesso.');
    },

    handleSelectSession: (sessionId: string) => {
      const updated = { ...project, activeSessionId: sessionId };
      saveProject(updated);
    },

    handleCreateSession: (title: string, participants: string[]) => {
      const created = storageService.createNewSession(projectId, title, participants);
      refresh();
      showNotice('success', `Sala "${created.title}" criada e ativa!`);
    },

    handleRenameSession: (sessionId: string, newTitle: string) => {
      const updatedSessions = project.sessions.map(s => (s.id === sessionId ? { ...s, title: newTitle } : s));
      const updatedProj = { ...project, sessions: updatedSessions };
      saveProject(updatedProj);
      showNotice('success', `Sala renomeada para "${newTitle}".`);
    },

    handleEditSession,

    handleRefreshMap: () => {
      if (!currentSession) return;
      refreshMindMap(projectId, currentSession.id);
      refresh();
      showNotice('success', 'Mapa mental atualizado com o que foi dito até agora.');
    },

    handleAssignSpeaker: (segmentId: string, stakeholderId: string | undefined) =>
      handleEditSession(s => assignSpeaker(s, segmentId, stakeholderId)),

    handleApplySpeakerSuggestions: () => {
      const stakeholders = project.stakeholders ?? [];
      handleEditSession(s => applySuggestions(s, suggestSpeakers(s, stakeholders)));
      showNotice('success', 'Falas identificadas pelo que foi dito. Confira e ajuste se algo estiver errado.');
    },

    handleGenerateMinutes: () => {
      handleEditSession(s => withMinutes(s, project.stakeholders ?? []));
      showNotice('success', 'Ata gerada a partir da conversa.');
    },

    handleGenerateMinutesAI: async () => {
      if (!currentSession) return;
      const enriched = await generateMinutesWithAI(currentSession, project.stakeholders ?? []);
      handleEditSession(s => ({ ...s, minutes: enriched }));
      showNotice('success', 'Ata enriquecida com decisões, ações e prazos!');
    },

    // Encerra: para a gravação, refaz mapa e jornada com tudo o que foi dito, gera a ata e, por fim, gera
    // automaticamente o pacote de propostas do backlog (E8.4). A geração nunca falha o encerramento: sem falas,
    // sem chave de IA, com falha, sem nada novo ou com pacote já pendente, simplesmente não há pacote novo.
    handleEndMeeting: async () => {
      if (!currentSession) return;
      if (isRecording) stopRecording();
      closeMeeting(projectId, currentSession.id);
      refresh();
      setActiveRightTab('minutes');
      showNotice('success', 'Reunião encerrada: mapa, jornada, story map e ata atualizados. Revise e gere o backlog se fizer sentido.');
      const review = await generateClosingReview(projectId, currentSession.id);
      if (review) {
        setPendingReview(review);
        showNotice('info', `${review.proposals.length} proposta(s) para o backlog gerada(s) automaticamente. Revise na tela de Backlog.`);
      }
    },

    handleRefreshJourney: () => {
      if (!currentSession) return;
      refreshJourney(projectId, currentSession.id);
      refresh();
      showNotice('success', 'Jornada e Story Map atualizados com a sequência contada até agora.');
    },

    handleRefreshJourneyAI: async () => {
      if (!currentSession) return;
      const withAiJourney = await generateJourneyWithAI(currentSession, project.stakeholders ?? []);
      handleEditSession(() => syncStoryMap(withAiJourney));
      showNotice('success', 'Jornada e Story Map enriquecidos com IA!');
    },

    handleRefreshStoryMap: () => {
      if (!currentSession) return;
      refreshStoryMap(projectId, currentSession.id);
      refresh();
      showNotice('success', 'User Story Map atualizado a partir da jornada, dores e JTBDs.');
    },

    handleProposeStoryMapToBacklog: (release: StoryMapRelease | 'all') => {
      if (!currentSession) return;
      const proposals = proposeStoryMapToBacklog(project, currentSession, release);
      if (proposals.length === 0) {
        showNotice('info', 'Nenhuma proposta nova para enviar: as histórias já estão no backlog ou não há cartões nesta faixa.');
        return;
      }
      setPendingReview({
        projectId,
        sessionId: currentSession.id,
        type: currentSession.type,
        source: 'offline',
        proposals
      });
      openBacklog();
      showNotice('success', `${proposals.length} propostas do Story Map enviadas para revisão do backlog!`);
    },

    handleProposeMindMapNodeToBacklog: (nodeId: string) => {
      if (!currentSession) return;
      const proposals = proposeMindMapNodeToBacklog(project, currentSession, nodeId);
      if (proposals.length === 0) {
        showNotice('info', 'Este nó do Mapa Mental já consta no backlog.');
        return;
      }
      setPendingReview({
        projectId,
        sessionId: currentSession.id,
        type: currentSession.type,
        source: 'offline',
        proposals
      });
      openBacklog();
      showNotice('success', 'Nó do Mapa Mental transformado em proposta de História BDD! Revise e aplique ao backlog.');
    },

    handleGenerateOfflinePrototype: () => {
      if (!currentSession) return;
      const proto = buildOfflinePrototype(currentSession, project.name);
      // O número é calculado dentro da edição, sobre a sessão fresca do storage (o mesmo padrão do
      // `handleApplyPrototypeChatEdit`): a sessão capturada na criação das ações pode estar desatualizada.
      let nextVersion = 1;
      handleEditSession(s => {
        nextVersion = nextPrototypeVersionNumber(s);
        return appendPrototypeVersion(s, proto, 'geração inicial');
      });
      showNotice('success', `Wireframe navegável (baixa fidelidade, sem IA) atualizado (versão ${nextVersion}).`);
    },

    handleGenerateAIPrototype: async () => {
      if (!currentSession) return;
      setGeneratingPrototype(true);
      try {
        const proto = await generatePrototypeWithAI(currentSession, project);
        let nextVersion = 1;
        handleEditSession(s => {
          nextVersion = nextPrototypeVersionNumber(s);
          return appendPrototypeVersion(s, proto, 'geração inicial');
        });
        showNotice(
          'success',
          proto.source === 'ai'
            ? `Protótipo HTML de alta fidelidade gerado com IA! (versão ${nextVersion})`
            : `Sem chave de IA configurada: wireframe de baixa fidelidade atualizado (versão ${nextVersion}).`
        );
      } finally {
        setGeneratingPrototype(false);
      }
    },

    /**
     * Restaura uma versão antiga do protótipo criando uma NOVA versão com o conteúdo dela
     * (nunca apaga nem sobrescreve nenhuma anterior). Versão inexistente só avisa.
     */
    handleRestorePrototypeVersion: (versionNumber: number) => {
      if (!currentSession) return;
      const versions = ensurePrototypeVersions(currentSession).prototypeVersions ?? [];
      if (!versions.some(v => v.version === versionNumber)) {
        showNotice('info', `Versão v${versionNumber} não encontrada.`);
        return;
      }
      let nextVersion = 1;
      handleEditSession(s => {
        nextVersion = nextPrototypeVersionNumber(s);
        return restorePrototypeVersion(s, versionNumber);
      });
      showNotice('success', `Versão v${versionNumber} restaurada como nova versão (v${nextVersion}).`);
    },

    /**
     * Aplica uma proposta do chat do protótipo (Fase 3 — protótipo vivo): a proposta já foi
     * conferida pelo PO na tela, então aqui ela só vira uma nova versão com origin 'chat',
     * sem tocar em nenhuma anterior.
     */
    handleApplyPrototypeChatEdit: (proposal: ChatEditProposal) => {
      if (!currentSession) return;
      // O número da nova versão é calculado dentro da edição, sobre a sessão fresca do
      // storage: a sessão capturada na criação das ações pode estar desatualizada (ex.:
      // o protótipo foi gerado depois dela), e o aviso diria a versão errada.
      let nextVersion = 1;
      handleEditSession(s => {
        nextVersion = nextPrototypeVersionNumber(s);
        return appendPrototypeVersion(
          s,
          {
            generatedAt: new Date().toISOString(),
            source: proposal.source,
            screens: proposal.screens,
            html: proposal.html
          },
          'chat'
        );
      });
      showNotice('success', `Alteração do chat aplicada como versão ${nextVersion}.`);
    },

    /**
     * Propõe ao backlog as mudanças do protótipo (Fase 4 — protótipo vivo): compara a versão atual
     * com a anterior e envia as propostas para a revisão de aceitar/rejeitar do E8.4 — nada é
     * aplicado aqui. Propostas que já estão pendentes não se repetem. Sem diff, só avisa.
     */
    handleProposePrototypeToBacklog: () => {
      if (!currentSession) return;
      const versions = ensurePrototypeVersions(currentSession).prototypeVersions ?? [];
      if (versions.length < 2) {
        showNotice('info', 'O protótipo ainda não mudou desde a primeira versão: não há o que propor ao backlog.');
        return;
      }
      const oldVersion = versions[versions.length - 2];
      const newVersion = versions[versions.length - 1];
      const { proposals, skipped } = proposePrototypeChangesToBacklog(project, currentSession.id, oldVersion, newVersion);
      const fresh = dedupeProposalsAgainstPending(proposals, pendingReview?.proposals);
      if (fresh.length === 0) {
        if (proposals.length > 0) {
          showNotice('info', 'As mudanças do protótipo já estão na revisão do backlog: nada novo para propor.');
          return;
        }
        showNotice(
          'info',
          skipped.length > 0
            ? `Nenhuma proposta nova do protótipo: ${skipped[0].reason}`
            : 'Nenhuma mudança do protótipo para propor ao backlog: as histórias já estão lá.'
        );
        return;
      }
      setPendingReview({
        projectId,
        sessionId: currentSession.id,
        type: currentSession.type,
        source: 'offline',
        proposals: fresh
      });
      openBacklog();
      showNotice('success', `${fresh.length} proposta(s) do protótipo enviadas para revisão do backlog!`);
    },

    /**
     * Regenera uma tela desatualizada (Fase 4): remonta o wireframe da tela a partir da jornada e
     * do Story Map atuais, criando uma nova versão com origin 'mudança no backlog', e limpa a
     * marcação da tela. Nunca apaga telas.
     */
    handleRegenerateStaleScreen: (screenId: string) => {
      if (!currentSession) return;
      let rebuilt = false;
      handleEditSession(s => {
        const result = regenerateStaleScreen(s, project.name, screenId);
        rebuilt = result.rebuilt;
        return result.session;
      });
      showNotice(
        rebuilt ? 'success' : 'info',
        rebuilt
          ? 'Tela desatualizada regenerada a partir da jornada e do Story Map atuais.'
          : 'Esta tela não está marcada como desatualizada, ou a etapa dela não existe mais na jornada.'
      );
    },

    /** Relata um bug de produção a partir de uma fala do cliente, com a fala como evidência. */
    handleReportBug: (seg: TranscriptSegment) => {
      if (!currentSession) return;
      storageService.addBugReport(projectId, {
        title: seg.text.length > 70 ? seg.text.slice(0, 67) + '...' : seg.text,
        severity: seg.highlightType === 'pain' ? 'critical' : 'high',
        speaker: seg.speaker,
        quote: seg.text,
        sessionTitle: currentSession.title,
        timestamp: seg.timestamp,
        status: 'open'
      });
      refresh();
      showNotice('success', 'Bug de Produção registrado no catálogo técnico com evidência!');
    }
  };
}
