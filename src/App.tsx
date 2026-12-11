import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { MeetingSession } from './types/discovery';
import { getActiveSessionContext, markQuestionAsked } from './services/sessionService';
import { storageService } from './services/storageService';
import type { StorageHealthState } from './services/storageService';
import { useLegacyMapMigration } from './state/useLegacyMapMigration';
import { useProjects } from './state/useProjects';
import { useNotices } from './state/useNotices';
import { useShortcuts } from './state/useShortcuts';
import { useRecording } from './state/useRecording';
import { createSessionActions } from './state/sessionActions';
import { NoticeToast } from './components/NoticeToast';
import { createProjectActions, createProjectSelectionActions } from './state/projectActions';
import { useHashView } from './state/useHashView';
import { createBacklogActions } from './state/backlogActions';
import { clearPendingReview, loadPendingReview, savePendingReview } from './state/pendingReviewStore';
import type { PendingReview } from './state/pendingReviewStore';
import type { EvidenceSuggestion } from './services/evidenceService';
import { Header } from './components/Header';
import { ApiKeyModal } from './components/ApiKeyModal';
import { AppRoutes } from './components/AppRoutes';
import { AppEmptyState } from './components/AppEmptyState';
import type { RightTab } from './components/LiveRoomView';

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

  // Espelho do IndexedDB: descarrega o que estiver pendente ao sair da página ou escondê-la
  useEffect(() => storageService.registerMirrorFlush(), []);

  // Saúde do armazenamento (cota, corrupção, espelho): um aviso por transição, não a cada render
  const storageHealthSeenRef = useRef<StorageHealthState | null>(null);
  useEffect(() => storageService.subscribeStorageHealth((health) => {
    const prev = storageHealthSeenRef.current;
    storageHealthSeenRef.current = health;
    if (health.corrupted && !prev?.corrupted) {
      showNotice('error', 'Os dados salvos neste navegador estão corrompidos e foram preservados para recuperação. Veja o alerta no Hub do projeto.');
    }
    if (health.quotaExceeded && !prev?.quotaExceeded) {
      showNotice('error', 'Armazenamento local cheio: as alterações ficam só nesta sessão. Exporte um backup JSON no Hub do projeto.');
    }
    if (health.mirrorFailed && !prev?.mirrorFailed) {
      showNotice('error', 'Não foi possível atualizar a cópia de segurança do navegador (IndexedDB).');
    }
  }), [showNotice]);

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
  const recording = useRecording({
    project: activeProject,
    session: currentSession,
    refresh,
    showNotice,
    openSettings: () => setIsSettingsOpen(true)
  });
  const { isRecording, handleStartRecording, handleStopRecording } = recording;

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
  const selectionActions = createProjectSelectionActions({
    select,
    create,
    importFromJson,
    remove,
    clearAll,
    refresh,
    setActiveView,
    showNotice
  });

  // Mapas de versões antigas (nós soltos, sem pai) ganham a estrutura em árvore ao abrir a sala
  useLegacyMapMigration(activeProject, refresh);

  // Sem nenhum projeto: mostra só a tela inicial, para o usuário criar ou importar o primeiro
  if (!activeProject) {
    if (!ready) return null;
    return (
      <AppEmptyState
        projects={projects}
        selectionActions={selectionActions}
        onNavigate={setActiveView}
        notice={notice}
        onDismissNotice={dismissNotice}
        isSettingsOpen={isSettingsOpen}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onCloseSettings={() => setIsSettingsOpen(false)}
        onProjectImported={(imported) => {
          refresh();
          showNotice('success', `Projeto "${imported.name}" importado.`);
        }}
      />
    );
  }

  const projectActions = createProjectActions({
    project: activeProject,
    session: currentSession,
    refresh,
    saveProject,
    showNotice,
    openLiveRoom: () => setActiveView('live_room')
  });

  const sessionActions = createSessionActions({
    project: activeProject,
    session: currentSession,
    pendingReview,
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

  const slicingStory = slicingStoryId
    ? activeProject.epics.flatMap(e => e.features).flatMap(f => f.userStories).find(s => s.id === slicingStoryId)
    : undefined;

  const backlogActions = createBacklogActions({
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
        onSelectProject={selectionActions.handleSelectProject}
        onCreateProject={selectionActions.handleCreateProject}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onGoHome={() => setActiveView('projects')}
        isRecording={isRecording}
        recordingDuration={recording.recordingDuration}
      />

      <AppRoutes
        project={activeProject}
        session={currentSession}
        projects={projects}
        activeView={activeView}
        activeRightTab={activeRightTab}
        onNavigate={setActiveView}
        onChangeRightTab={setActiveRightTab}
        isFocusMode={isFocusMode}
        onToggleFocusMode={toggleFocusMode}
        recording={recording}
        selectionActions={selectionActions}
        projectActions={projectActions}
        sessionActions={sessionActions}
        backlogActions={backlogActions}
        pendingReview={pendingReview}
        onSetPendingReview={setPendingReview}
        showAllProposals={showAllProposals}
        onShowAllProposals={() => setShowAllProposals(true)}
        pendingEvidence={pendingEvidence}
        onSetPendingEvidence={setPendingEvidence}
        generationSessionIds={generationSessionIds}
        onChangeGenerationSessionIds={setGenerationSessionIds}
        slicingStory={slicingStory}
        onSetSlicingStoryId={setSlicingStoryId}
        isGeneratingBacklog={isGeneratingBacklog}
        isAssistantBusy={isAssistantBusy}
        isGeneratingPrototype={isGeneratingPrototype}
        onSaveProject={saveProject}
        showNotice={showNotice}
        refresh={refresh}
      />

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
