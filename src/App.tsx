import React, { useState, useEffect, useCallback } from 'react';
import {
  ChecklistItem,
  MeetingSession,
  TranscriptSegment
} from './types/discovery';
import { storageService } from './services/storageService';
import { getActiveSessionContext, markQuestionAsked, refreshMindMap } from './services/sessionService';
import { useProjects } from './state/useProjects';
import { useNotices } from './state/useNotices';
import { useShortcuts } from './state/useShortcuts';
import { useRecording } from './state/useRecording';
import { createSessionActions } from './state/sessionActions';
import { NoticeToast } from './components/NoticeToast';
import { StakeholdersView } from './components/StakeholdersView';
import { InterviewView } from './components/InterviewView';
import { createProjectActions } from './state/projectActions';
import { useHashView } from './state/useHashView';
import { createBacklogActions } from './state/backlogActions';
import { NotesView } from './components/NotesView';
import { BacklogHealthPanel } from './components/BacklogHealthPanel';
import { BacklogReviewPanel } from './components/BacklogReviewPanel';
import { EvidencePanel } from './components/EvidencePanel';
import { lastSnapshot } from './services/backlogHistoryService';
import { StorySliceDialog } from './components/StorySliceDialog';
import { SessionSourcePicker } from './components/SessionSourcePicker';
import type { EvidenceSuggestion } from './services/evidenceService';
import { proposalsForMeetingType } from './services/backlogProposals';
import { clearPendingReview, loadPendingReview, savePendingReview } from './state/pendingReviewStore';
import type { PendingReview } from './state/pendingReviewStore';
import { AgendaView } from './components/AgendaView';
import { setCurrentSpeaker, setSessionParticipants } from './services/stakeholderService';
import { MEETING_TYPE_LABELS } from './services/assistantService';

import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DiscoveryToDoneView } from './components/DiscoveryToDoneView';
import { ProjectDocumentationView } from './components/ProjectDocumentationView';
import { AgileKnowledgeHubView } from './components/AgileKnowledgeHubView';
import { SecondBrainDashboardView } from './components/SecondBrainDashboardView';
import { ProjectHubView } from './components/ProjectHubView';
import { AgentStudioView } from './components/AgentStudioView';
import { ApiKeyModal } from './components/ApiKeyModal';
import { ProjectsHomeView } from './components/ProjectsHomeView';
import { MeetingsView } from './components/MeetingsView';
import { RefineView } from './components/RefineView';
import { POSpaceView } from './components/POSpaceView';
import { ProductAuditView } from './components/ProductAuditView';
import { LiveRoomView } from './components/LiveRoomView';
import type { RightTab } from './components/LiveRoomView';
import type { AppView } from './components/Sidebar';
import { AutomationDiscoveryView } from './components/AutomationDiscoveryView';
import { getProjectBlueprint, type ProjectBlueprintId } from './services/projectBlueprints';

export const App: React.FC = () => {
  const [activeView, setActiveView] = useHashView();
  const [activeRightTab, setActiveRightTab] = useState<RightTab>('topics');

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isGeneratingBacklog, setIsGeneratingBacklog] = useState(false);
  const [isAssistantBusy, setIsAssistantBusy] = useState(false);
  const [isGeneratingPrototype, setIsGeneratingPrototype] = useState(false);
  // O pacote de propostas da IA fica guardado: sobrevive a recarregar a página até o usuário revisar ou descartar
  const [pendingReview, setPendingReviewState] = useState<PendingReview | null>(() => loadPendingReview());
  const [showAllProposals, setShowAllProposals] = useState(false);
  const setPendingReview = (next: PendingReview | null) => {
    setPendingReviewState(next);
    setShowAllProposals(false);
    if (next) savePendingReview(next);
    else clearPendingReview();
  };
  const [slicingStoryId, setSlicingStoryId] = useState<string | null>(null);
  const [generationSessionIds, setGenerationSessionIds] = useState<string[]>([]);
  const [pendingEvidence, setPendingEvidence] = useState<{ projectId: string; suggestions: EvidenceSuggestion[] } | null>(null);

  // New Specialist backlog features: Focus Mode (o Modo Bate-Papo e a gravação vivem no useRecording)
  const [isFocusMode, setIsFocusMode] = useState(false);
  const toggleFocusMode = useCallback(() => setIsFocusMode(prev => !prev), []);

  // Avisos (toasts): um aviso novo substitui o anterior e some sozinho após 8 segundos
  const { notice, showNotice, dismissNotice } = useNotices();

  // Fonte única do estado de projetos: a lista, e o projeto ativo derivado dela
  const { projects, activeProject, ready, refresh, select, create, importFromJson, remove, clearAll, saveProject, update } = useProjects({
    onRestored: () => showNotice('info', 'Seus projetos foram recuperados da cópia de segurança do navegador.')
  });

  // Scroll to top automatically whenever activeView changes
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [activeView]);

  // Sala ativa: a marcada, ou a primeira do projeto (sem projeto, não há sala).
  // Fica antes do retorno antecipado para o useRecording e os atalhos funcionarem na tela vazia também.
  const currentSession: MeetingSession | undefined =
    activeProject?.sessions.find(s => s.id === activeProject.activeSessionId) ||
    activeProject?.sessions[0];

  // Gravação e transcrição ao vivo da Sala ao Vivo (tolerante a projeto nulo: antes da tela vazia)
  const {
    isRecording,
    recordingDuration,
    isTranscribingAudio,
    isAnalyzingLive,
    isInformalChatMode,
    autoUpdateInterval,
    handleChangeAutoUpdateInterval,
    toggleInformalMode,
    handleIncomingTranscript,
    handleStartRecording,
    handleStopRecording,
    handleAnalyzeSessionWithAI,
    handleImportTranscriptFile,
    handleAudioWhisperUpload
  } = useRecording({
    project: activeProject,
    session: currentSession,
    refresh,
    showNotice,
    openSettings: () => setIsSettingsOpen(true)
  });

  /** Marca a próxima pergunta pendente do prompter; devolve true se marcou alguma. */
  const handleMarkNextQuestion = useCallback((): boolean => {
    const context = getActiveSessionContext();
    const unasked = context?.session.liveQuestions.find(q => !q.asked);
    if (!context || !unasked) return false;
    const updated = markQuestionAsked(context.project.id, context.session.id, unasked.id);
    if (updated) refresh();
    return true;
  }, [refresh]);

  // Atalhos globais de teclado (Alt+F, Espaço e Ctrl/Alt+M na Sala ao Vivo)
  useShortcuts({
    activeView,
    isRecording,
    onToggleFocusMode: toggleFocusMode,
    onStartRecording: handleStartRecording,
    onStopRecording: handleStopRecording,
    onMarkNextQuestion: handleMarkNextQuestion,
    showNotice
  });

  // Handlers de projeto: ficam antes do retorno antecipado porque a tela vazia também os usa
  const handleSelectProject = (projectId: string) => {
    select(projectId);
  };

  const handleOpenProject = (projectId: string, targetView: AppView = 'project_hub') => {
    handleSelectProject(projectId);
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
  };

  const handleCreateProject = (name: string, description: string, blueprintId?: ProjectBlueprintId) => {
    const newProj = create(name, description, blueprintId);
    setActiveView(blueprintId && blueprintId !== 'blank' ? getProjectBlueprint(blueprintId).recommendedEntryView : 'project_hub');
    showNotice('success', `Projeto "${newProj.name}" criado com sucesso!`);
  };

  const handleImportProjectJson = (jsonString: string) => {
    try {
      const imported = importFromJson(jsonString);
      showNotice('success', `Projeto "${imported.name}" importado com sucesso!`);
    } catch (err: any) {
      showNotice('error', err?.message || 'Erro ao importar projeto.');
    }
  };

  const handleDeleteProject = (projectId: string) => {
    remove(projectId);
    showNotice('info', 'Projeto excluído com sucesso.');
  };

  const handleClearAllProjects = () => {
    clearAll();
    setActiveView('projects');
    showNotice('success', 'Todos os projetos foram apagados. Crie o seu para começar do zero.');
  };

  // Mapas de versões antigas (nós soltos, sem pai) ganham a estrutura em árvore ao abrir a sala
  const legacyMapSessionId = activeProject?.sessions.find(
    s => s.id === (activeProject.activeSessionId || activeProject.sessions[0]?.id)
  )?.mindMapNodes.some(n => n.type !== 'root' && !n.parentId)
    ? (activeProject.activeSessionId || activeProject.sessions[0]?.id)
    : undefined;
  useEffect(() => {
    if (!activeProject || !legacyMapSessionId) return;
    refreshMindMap(activeProject.id, legacyMapSessionId);
    refresh();
  }, [activeProject, legacyMapSessionId, refresh]);

  // Sem nenhum projeto: mostra só a tela inicial, para o usuário criar ou importar o primeiro
  if (!activeProject) {
    if (!ready) return null;
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Header
          project={null}
          projects={projects}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onGoHome={() => setActiveView('projects')}
          isRecording={false}
          recordingDuration={0}
        />
        <main style={{ flex: 1, minWidth: 0, padding: '0 24px 32px 24px', maxWidth: '1440px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column' }}>
          <ProjectsHomeView
            projects={projects}
            onOpenProject={handleOpenProject}
            onCreateProject={handleCreateProject}
            onImportProject={handleImportProjectJson}
            onDeleteProject={handleDeleteProject}
            onResetAllData={handleClearAllProjects}
            onNavigateToKnowledge={(view) => setActiveView(view)}
          />
        </main>
        <NoticeToast notice={notice} onDismiss={dismissNotice} />
        <ApiKeyModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          project={null}
          onProjectImported={(imported) => {
            refresh();
            showNotice('success', `Projeto "${imported.name}" importado.`);
          }}
        />
      </div>
    );
  }

  // Handler para Relatar Bug de Produção a partir de fala do cliente
  const handleReportBug = (seg: TranscriptSegment) => {
    if (!activeProject || !currentSession) return;
    storageService.addBugReport(activeProject.id, {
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
  };

  // Handler para atualizar DoR / DoD nas histórias de usuário
  const handleToggleStoryChecklist = (
    epicId: string,
    featId: string,
    storyId: string,
    type: 'dor' | 'dod',
    itemId: string
  ) => {
    if (!activeProject) return;
    const epic = activeProject.epics.find(e => e.id === epicId);
    if (!epic) return;
    const feat = epic.features.find(f => f.id === featId);
    if (!feat) return;
    const story = feat.userStories.find(s => s.id === storyId);
    if (!story) return;

    const toggle = (items: ChecklistItem[]) => items.map(i => (i.id === itemId ? { ...i, checked: !i.checked } : i));
    const dor = story.dorChecklist || [];
    const dod = story.dodChecklist || [];

    // Imutável: o objeto da história pertence ao estado do React e não pode ser alterado no lugar
    storageService.updateStoryChecklists(
      activeProject.id, epicId, featId, storyId,
      type === 'dor' ? toggle(dor) : dor,
      type === 'dod' ? toggle(dod) : dod
    );
    refresh();
  };

  const {
    handleAddStakeholder,
    handleUpdateStakeholder,
    handleRemoveStakeholder,
    handleInterviewConfirm,
    handleInterviewSkip,
    handleAddNote,
    handleUpdateNote,
    handleRemoveNote,
    handlePromoteNoteToDecision,
    handlePromoteNoteToStory,
    handleScheduleMeeting,
    handleStartMeeting,
    handleCancelMeeting,
    handleRemoveMeeting,
    handleSaveClosing
  } = createProjectActions({
    project: activeProject,
    session: currentSession,
    refresh,
    saveProject,
    showNotice,
    openLiveRoom: () => setActiveView('live_room')
  });

  const {
    handleMarkQuestionAsked,
    handleChangeSessionType,
    handleChangeSessionFocus,
    handleProposeFocusQuestions,
    handleToggleAssistant,
    handleRunAssistantNow,
    handleStartFirstSession,
    handleClearCurrentSessionTranscript,
    handleSelectSession,
    handleCreateSession,
    handleRenameSession,
    handleEditSession,
    handleRefreshMap,
    handleAssignSpeaker,
    handleApplySpeakerSuggestions,
    handleGenerateMinutes,
    handleGenerateMinutesAI,
    handleEndMeeting,
    handleRefreshJourney,
    handleRefreshJourneyAI,
    handleRefreshStoryMap,
    handleProposeStoryMapToBacklog,
    handleProposeMindMapNodeToBacklog,
    handleGenerateOfflinePrototype,
    handleGenerateAIPrototype
  } = createSessionActions({
    project: activeProject,
    session: currentSession,
    refresh,
    saveProject,
    showNotice,
    setPendingReview,
    openBacklog: () => setActiveView('backlog'),
    setActiveRightTab,
    isRecording,
    stopRecording: handleStopRecording,
    setAssistantBusy: setIsAssistantBusy,
    setGeneratingPrototype: setIsGeneratingPrototype
  });

  const handleUpdateTaskStatus = (
    epicId: string,
    featId: string,
    storyId: string,
    taskId: string,
    newStatus: 'todo' | 'in_progress' | 'done'
  ) => {
    const updatedEpics = activeProject.epics.map(epic => {
      if (epic.id !== epicId) return epic;
      return {
        ...epic,
        features: epic.features.map(feat => {
          if (feat.id !== featId) return feat;
          return {
            ...feat,
            userStories: feat.userStories.map(story => {
              if (story.id !== storyId) return story;
              return {
                ...story,
                tasks: story.tasks.map(t => t.id === taskId ? { ...t, status: newStatus } : t)
              };
            })
          };
        })
      };
    });

    const updatedProj = { ...activeProject, epics: updatedEpics };
    saveProject(updatedProj);
  };

  const slicingStory = slicingStoryId
    ? activeProject.epics.flatMap(e => e.features).flatMap(f => f.userStories).find(s => s.id === slicingStoryId)
    : undefined;

  const {
    handleSliceStory,
    handleMergeDuplicate,
    handleSanitizeBacklog,
    handleUndoBacklog,
    handleFindEvidence,
    handleApplyEvidence,
    handleApplyReview,
    handleGenerateBacklogWithAI
  } = createBacklogActions({
    project: activeProject,
    session: currentSession,
    pendingReview,
    pendingEvidence,
    slicingStory,
    generationSessions: activeProject.sessions.filter(s => generationSessionIds.includes(s.id)),
    update,
    showNotice,
    setPendingReview,
    setPendingEvidence,
    setSlicingStoryId,
    setIsGenerating: setIsGeneratingBacklog,
    openBacklog: () => setActiveView('backlog')
  });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Top Header */}
      <Header
        project={activeProject}
        projects={projects}
        activeView={activeView}
        onNavigate={setActiveView}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onGoHome={() => setActiveView('projects')}
        isRecording={isRecording}
        recordingDuration={recordingDuration}
      />

      <div className="app-body">
      {activeView !== 'projects' && !isFocusMode && activeProject && (
        <Sidebar
          activeView={activeView}
          onChange={setActiveView}
          transcriptCount={currentSession?.rawTranscript.length || 0}
          epicCount={activeProject.epics.length}
          sessionCount={activeProject.sessions.length}
          stakeholderCount={(activeProject.stakeholders ?? []).length}
          noteCount={(activeProject.notes ?? []).length}
          upcomingMeetingCount={(activeProject.scheduledMeetings ?? []).filter(m => m.status === 'scheduled').length}
          projectName={activeProject.name}
        />
      )}
      <main style={{
        flex: 1,
        minWidth: 0,
        padding: activeView === 'projects' ? '0 24px 32px 24px' : (isFocusMode ? '10px 24px 20px 24px' : '0 20px 20px 20px'),
        maxWidth: activeView === 'projects' ? '1440px' : undefined,
        margin: activeView === 'projects' ? '0 auto' : undefined,
        width: '100%',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {/* VIEW: PÁGINA PRINCIPAL / HUB GERAL */}
        {activeView === 'projects' && (
          <ProjectsHomeView
            projects={projects}
            onOpenProject={handleOpenProject}
            onCreateProject={handleCreateProject}
            onImportProject={handleImportProjectJson}
            onDeleteProject={handleDeleteProject}
            onResetAllData={handleClearAllProjects}
            onNavigateToKnowledge={(view) => setActiveView(view)}
          />
        )}

        {/* VIEW 0: PROJETO & PRODUTO INICIAL */}
        {activeView === 'project_hub' && (
          <ProjectHubView
            key={activeProject.id}
            onOpenMindMap={() => {
              setActiveRightTab('mindmap');
              setActiveView('live_room');
            }}
            project={activeProject}
            onUpdateProject={(updated) => {
              saveProject(updated);
            }}
            onNavigateToView={(view) => setActiveView(view)}
          />
        )}

        {/* VIEW: SEGUNDO CÉREBRO DASHBOARD */}
        {activeView === 'brain_dashboard' && (
          <SecondBrainDashboardView
            project={activeProject}
            activeSession={currentSession}
            onNavigateToView={(view) => setActiveView(view)}
          />
        )}

        {/* VIEW: DISCOVERY DE IA E AUTOMAÇÃO (ÉPICO E13) */}
        {activeView === 'automation_discovery' && (
          <AutomationDiscoveryView
            project={activeProject}
            activeSession={currentSession}
            onSaveAutomationDiscovery={(nextData) => {
              saveProject({ ...activeProject, automationDiscovery: nextData });
            }}
            onProposeToBacklog={(proposals) => {
              setPendingReview({
                projectId: activeProject.id,
                proposals,
                sessionId: currentSession?.id,
                type: 'discovery'
              });
              setActiveView('backlog');
            }}
            onNotify={(type, text) => showNotice(type, text)}
          />
        )}

        {/* VIEW: STAKEHOLDERS */}
        {activeView === 'stakeholders' && (
          <StakeholdersView
            project={activeProject}
            onAdd={handleAddStakeholder}
            onUpdate={handleUpdateStakeholder}
            onRemove={handleRemoveStakeholder}
            onOpenInterview={() => setActiveView('interview')}
          />
        )}

        {/* VIEW: AGENDA DE REUNIÕES */}
        {activeView === 'agenda' && (
          <AgendaView
            project={activeProject}
            onSchedule={handleScheduleMeeting}
            onStart={handleStartMeeting}
            onCancel={handleCancelMeeting}
            onRemove={handleRemoveMeeting}
          />
        )}

        {/* VIEW: ANOTAÇÕES */}
        {activeView === 'notes' && (
          <NotesView
            project={activeProject}
            onAdd={handleAddNote}
            onUpdate={handleUpdateNote}
            onRemove={handleRemoveNote}
            onPromoteToDecision={handlePromoteNoteToDecision}
            onPromoteToStory={handlePromoteNoteToStory}
          />
        )}

        {/* VIEW: COPILOTO ENTREVISTADOR */}
        {activeView === 'interview' && (
          <InterviewView
            project={activeProject}
            onConfirm={handleInterviewConfirm}
            onSkip={handleInterviewSkip}
            onNavigateToView={(view) => setActiveView(view)}
          />
        )}

        {/* VIEW 1: LIVE ROOM (E11.9: extraído para LiveRoomView) */}
        {activeView === 'live_room' && (
          <LiveRoomView
            project={activeProject}
            currentSession={currentSession}
            activeRightTab={activeRightTab}
            onChangeRightTab={setActiveRightTab}
            isRecording={isRecording}
            isFocusMode={isFocusMode}
            isInformalChatMode={isInformalChatMode}
            autoUpdateInterval={autoUpdateInterval}
            isTranscribingAudio={isTranscribingAudio}
            isAssistantBusy={isAssistantBusy}
            isGeneratingBacklog={isGeneratingBacklog}
            isAnalyzingLive={isAnalyzingLive}
            isGeneratingPrototype={isGeneratingPrototype}
            onStartFirstSession={handleStartFirstSession}
            onSelectSession={handleSelectSession}
            onCreateSession={handleCreateSession}
            onRenameSession={handleRenameSession}
            onToggleFocusMode={() => setIsFocusMode(prev => !prev)}
            onEndMeeting={handleEndMeeting}
            onStartRecording={handleStartRecording}
            onStopRecording={handleStopRecording}
            onIncomingTranscript={handleIncomingTranscript}
            onImportTranscriptFile={handleImportTranscriptFile}
            onUploadAudioFile={handleAudioWhisperUpload}
            onToggleInformalMode={toggleInformalMode}
            onChangeAutoUpdateInterval={handleChangeAutoUpdateInterval}
            onChangeParticipants={(ids) => {
              if (!currentSession) return;
              setSessionParticipants(activeProject.id, currentSession.id, ids);
              refresh();
            }}
            onChangeSpeaker={(id) => {
              if (!currentSession) return;
              setCurrentSpeaker(activeProject.id, currentSession.id, id);
              refresh();
            }}
            onChangeSessionType={(type) => currentSession && handleChangeSessionType(currentSession.id, type)}
            onChangeSessionFocus={(focus) => currentSession && handleChangeSessionFocus(currentSession.id, focus)}
            onProposeFocusQuestions={() => currentSession && handleProposeFocusQuestions(currentSession.id)}
            onToggleAssistant={(enabled) => currentSession && handleToggleAssistant(currentSession.id, enabled)}
            onRunAssistantNow={() => currentSession && handleRunAssistantNow(currentSession.id)}
            onSaveClosing={handleSaveClosing}
            onGenerateBacklogWithAI={handleGenerateBacklogWithAI}
            onAssignSpeaker={handleAssignSpeaker}
            onApplySpeakerSuggestions={handleApplySpeakerSuggestions}
            onReportBug={handleReportBug}
            onAnalyzeSessionWithAI={handleAnalyzeSessionWithAI}
            onClearCurrentSessionTranscript={handleClearCurrentSessionTranscript}
            onMarkQuestionAsked={handleMarkQuestionAsked}
            onEditSession={handleEditSession}
            onRefreshMap={handleRefreshMap}
            onRefreshJourney={handleRefreshJourney}
            onRefreshJourneyAI={handleRefreshJourneyAI}
            onRefreshStoryMap={handleRefreshStoryMap}
            onProposeStoryMapToBacklog={handleProposeStoryMapToBacklog}
            onProposeMindMapNodeToBacklog={handleProposeMindMapNodeToBacklog}
            onGenerateOfflinePrototype={handleGenerateOfflinePrototype}
            onGenerateAIPrototype={handleGenerateAIPrototype}
            onGenerateMinutes={handleGenerateMinutes}
            onGenerateMinutesAI={handleGenerateMinutesAI}
          />
        )}

        {/* VIEW: HISTÓRICO DE REUNIÕES & FOLLOW-UP */}
        {activeView === 'meetings' && (
          <MeetingsView
            project={activeProject}
            selectedSessionId={currentSession?.id}
            onSelectSession={handleSelectSession}
            onGoLive={() => setActiveView('live_room')}
          />
        )}

        {/* VIEW: REFINAR */}
        {activeView === 'refine' && (
          <RefineView
            project={activeProject}
            session={currentSession}
            onGoToBacklog={() => setActiveView('backlog')}
          />
        )}

        {/* VIEW: ESPAÇO DO PO */}
        {activeView === 'po_space' && (
          <POSpaceView project={activeProject} session={currentSession} />
        )}

        {/* VIEW: BANCA DE VALIDAÇÃO DE PRODUTO & UX/UI */}
        {activeView === 'product_audit' && (
          <ProductAuditView
            project={activeProject}
            session={currentSession}
          />
        )}

        {/* VIEW 2: BACKLOG & OKRS (DISCOVERY AO DONE) */}
        {activeView === 'backlog' && (
          <>
          {pendingReview && pendingReview.projectId === activeProject.id && (() => {
            const filtered = showAllProposals ? pendingReview.proposals : proposalsForMeetingType(pendingReview.proposals, pendingReview.type);
            // Se o filtro do tipo esconderia tudo, mostra tudo em vez de uma tela vazia
            const visible = filtered.length > 0 ? filtered : pendingReview.proposals;
            return (
              <BacklogReviewPanel
                key={`${showAllProposals}-${visible.map(p => p.id).join('|')}`}
                proposals={visible}
                onApply={handleApplyReview}
                onDiscard={() => setPendingReview(null)}
                hiddenCount={pendingReview.proposals.length - visible.length}
                typeLabel={pendingReview.type ? MEETING_TYPE_LABELS[pendingReview.type].title.split(' (')[0] : undefined}
                onShowAll={() => setShowAllProposals(true)}
              />
            );
          })()}
          {pendingEvidence && pendingEvidence.projectId === activeProject.id && (
            <EvidencePanel
              key={pendingEvidence.suggestions.map(s => s.id).join('|')}
              suggestions={pendingEvidence.suggestions}
              onApply={handleApplyEvidence}
              onDiscard={() => setPendingEvidence(null)}
            />
          )}
          <SessionSourcePicker sessions={activeProject.sessions} selectedIds={generationSessionIds} onChange={setGenerationSessionIds} />
          <BacklogHealthPanel
            epics={activeProject.epics}
            onFindEvidence={handleFindEvidence}
            onSanitizeBacklog={handleSanitizeBacklog}
            undoLabel={lastSnapshot(activeProject)?.label}
            onUndo={handleUndoBacklog}
            onSliceStory={setSlicingStoryId}
            onMergeDuplicate={handleMergeDuplicate}
          />
          {slicingStory && (
            <StorySliceDialog key={slicingStory.id} story={slicingStory} onConfirm={handleSliceStory} onCancel={() => setSlicingStoryId(null)} />
          )}
          <DiscoveryToDoneView
            okrs={activeProject.okrs}
            epics={activeProject.epics}
            project={activeProject}
            onGenerateBacklogWithAI={handleGenerateBacklogWithAI}
            isGenerating={isGeneratingBacklog}
            onUpdateTaskStatus={handleUpdateTaskStatus}
            onToggleChecklistItem={handleToggleStoryChecklist}
            onNavigateToLiveRoom={() => setActiveView('live_room')}
          />
          </>
        )}

        {/* VIEW 3: PROJECT DOCUMENTATION & HISTORY */}
        {activeView === 'documentation' && (
          <ProjectDocumentationView
            project={activeProject}
            activeSession={currentSession}
            prd={activeProject.prd}
            leanCanvas={activeProject.leanCanvas}
            decisionLog={activeProject.decisionLog}
            personas={activeProject.personas || []}
            bugReports={activeProject.bugReports || []}
          />
        )}

        {/* VIEW 4: AGILE & AI KNOWLEDGE HUB */}
        {activeView === 'knowledge_hub' && (
          <AgileKnowledgeHubView />
        )}

        {/* VIEW 5: AGENTS & GITHUB CRAWLER */}
        {activeView === 'agent_studio' && (
          <AgentStudioView
            onNavigateToKnowledgeHub={() => setActiveView('knowledge_hub')}
          />
        )}
      </main>
      </div>

      {/* Notificações */}
      <NoticeToast notice={notice} onDismiss={dismissNotice} />

      {/* Settings Modal */}
      <ApiKeyModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        project={activeProject}
        onProjectImported={(imported) => {
          refresh();
          showNotice('success', `Projeto "${imported.name}" importado.`);
        }}
      />
    </div>
  );
};

export default App;
