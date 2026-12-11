import React, { Suspense, lazy } from 'react';
import type { DiscoveryProject, MeetingSession, UserStory } from '../types/discovery';
import { lastSnapshot } from '../services/backlogHistoryService';
import { stageProgress } from '../services/nextStepService';
import { proposalsForMeetingType } from '../services/backlogProposals';
import { MEETING_TYPE_LABELS } from '../services/assistantService';
import { setCurrentSpeaker, setSessionParticipants } from '../services/stakeholderService';
import type { EvidenceSuggestion } from '../services/evidenceService';
import type { PendingReview } from '../state/pendingReviewStore';
import type { NoticeType } from '../state/useNotices';
import type { useRecording } from '../state/useRecording';
import type { createBacklogActions } from '../state/backlogActions';
import type { createProjectActions, createProjectSelectionActions } from '../state/projectActions';
import type { createSessionActions } from '../state/sessionActions';
import { Sidebar } from './Sidebar';
import type { AppView } from './Sidebar';
import { ProjectsHomeView } from './ProjectsHomeView';
// Telas pesadas carregadas sob demanda (code-splitting, E13): a tela inicial
// (ProjectsHomeView) continua eager para o primeiro paint ser imediato.
const StakeholdersView = lazy(() =>
  import('./StakeholdersView').then(m => ({ default: m.StakeholdersView }))
);
const InterviewView = lazy(() =>
  import('./InterviewView').then(m => ({ default: m.InterviewView }))
);
const NotesView = lazy(() => import('./NotesView').then(m => ({ default: m.NotesView })));
const AgendaView = lazy(() =>
  import('./AgendaView').then(m => ({ default: m.AgendaView }))
);
const DiscoveryToDoneView = lazy(() =>
  import('./DiscoveryToDoneView').then(m => ({ default: m.DiscoveryToDoneView }))
);
const ProjectDocumentationView = lazy(() =>
  import('./ProjectDocumentationView').then(m => ({ default: m.ProjectDocumentationView }))
);
const AgileKnowledgeHubView = lazy(() =>
  import('./AgileKnowledgeHubView').then(m => ({ default: m.AgileKnowledgeHubView }))
);
const SecondBrainDashboardView = lazy(() =>
  import('./SecondBrainDashboardView').then(m => ({ default: m.SecondBrainDashboardView }))
);
const ProjectHubView = lazy(() =>
  import('./ProjectHubView').then(m => ({ default: m.ProjectHubView }))
);
const AgentStudioView = lazy(() =>
  import('./AgentStudioView').then(m => ({ default: m.AgentStudioView }))
);
const MeetingsView = lazy(() =>
  import('./MeetingsView').then(m => ({ default: m.MeetingsView }))
);
const RefineView = lazy(() =>
  import('./RefineView').then(m => ({ default: m.RefineView }))
);
const CopilotView = lazy(() =>
  import('./CopilotView').then(m => ({ default: m.CopilotView }))
);
const LiveRoomView = lazy(() =>
  import('./LiveRoomView').then(m => ({ default: m.LiveRoomView }))
);
const AutomationDiscoveryView = lazy(() =>
  import('./AutomationDiscoveryView').then(m => ({ default: m.AutomationDiscoveryView }))
);
import type { RightTab } from './LiveRoomView';
import { BacklogHealthPanel } from './BacklogHealthPanel';
import { BacklogReviewPanel } from './BacklogReviewPanel';
import { EvidencePanel } from './EvidencePanel';
import { StorySliceDialog } from './StorySliceDialog';
import { SessionSourcePicker } from './SessionSourcePicker';

/** Fallback em pt-BR enquanto o chunk da tela carrega (code-splitting). */
const ViewLoadingFallback: React.FC = () => (
  <div className="p-6 text-center text-sm text-slate-400">Carregando tela…</div>
);

export interface AppRoutesProps {
  project: DiscoveryProject;
  session: MeetingSession | undefined;
  projects: DiscoveryProject[];
  activeView: AppView;
  activeRightTab: RightTab;
  onNavigate: (view: AppView) => void;
  onChangeRightTab: (tab: RightTab) => void;
  isFocusMode: boolean;
  onToggleFocusMode: () => void;
  recording: ReturnType<typeof useRecording>;
  selectionActions: ReturnType<typeof createProjectSelectionActions>;
  projectActions: ReturnType<typeof createProjectActions>;
  sessionActions: ReturnType<typeof createSessionActions>;
  backlogActions: ReturnType<typeof createBacklogActions>;
  pendingReview: PendingReview | null;
  onSetPendingReview: (next: PendingReview | null) => void;
  showAllProposals: boolean;
  onShowAllProposals: () => void;
  pendingEvidence: { projectId: string; suggestions: EvidenceSuggestion[] } | null;
  onSetPendingEvidence: (next: { projectId: string; suggestions: EvidenceSuggestion[] } | null) => void;
  generationSessionIds: string[];
  onChangeGenerationSessionIds: (ids: string[]) => void;
  slicingStory: UserStory | undefined;
  onSetSlicingStoryId: (id: string | null) => void;
  isGeneratingBacklog: boolean;
  isAssistantBusy: boolean;
  isGeneratingPrototype: boolean;
  onSaveProject: (project: DiscoveryProject) => void;
  showNotice: (type: NoticeType, text: string) => void;
  refresh: () => void;
}

/**
 * Roteamento das telas: o menu lateral e a tela ativa (`activeView`), com as telas presentacionais recebendo o
 * projeto e os callbacks das fábricas de ações. Antes vivia inline no `App.tsx` (E4.3).
 */
export const AppRoutes: React.FC<AppRoutesProps> = ({
  project: activeProject,
  session: currentSession,
  projects,
  activeView,
  activeRightTab,
  onNavigate,
  onChangeRightTab,
  isFocusMode,
  onToggleFocusMode,
  recording,
  selectionActions,
  projectActions,
  sessionActions,
  backlogActions,
  pendingReview,
  onSetPendingReview,
  showAllProposals,
  onShowAllProposals,
  pendingEvidence,
  onSetPendingEvidence,
  generationSessionIds,
  onChangeGenerationSessionIds,
  slicingStory,
  onSetSlicingStoryId,
  isGeneratingBacklog,
  isAssistantBusy,
  isGeneratingPrototype,
  onSaveProject,
  showNotice,
  refresh
}) => {
  const {
    isRecording,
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
  } = recording;
  const {
    handleOpenProject,
    handleCreateProject,
    handleImportProjectJson,
    handleDeleteProject,
    handleClearAllProjects
  } = selectionActions;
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
  } = projectActions;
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
    handleGenerateAIPrototype,
    handleRestorePrototypeVersion,
    handleApplyPrototypeChatEdit,
    handleProposePrototypeToBacklog,
    handleRegenerateStaleScreen,
    handleReportBug
  } = sessionActions;
  const {
    handleSliceStory,
    handleMergeDuplicate,
    handleSanitizeBacklog,
    handleUndoBacklog,
    handleFindEvidence,
    handleApplyEvidence,
    handleApplyReview,
    handleToggleStoryChecklist,
    handleUpdateTaskStatus,
    handleApplyStoryRefinement,
    handleGenerateBacklogWithAI
  } = backlogActions;

  return (
    <div className="app-body">
      {activeView !== 'projects' && !isFocusMode && (
        <Sidebar
          activeView={activeView}
          onChange={onNavigate}
          transcriptCount={currentSession?.rawTranscript.length || 0}
          epicCount={activeProject.epics.length}
          sessionCount={activeProject.sessions.length}
          stakeholderCount={(activeProject.stakeholders ?? []).length}
          noteCount={(activeProject.notes ?? []).length}
          upcomingMeetingCount={(activeProject.scheduledMeetings ?? []).filter(m => m.status === 'scheduled').length}
          projectName={activeProject.name}
          stageProgress={stageProgress(activeProject)}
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
        <Suspense fallback={<ViewLoadingFallback />}>
        {/* VIEW: PÁGINA PRINCIPAL / HUB GERAL */}
        {activeView === 'projects' && (
          <ProjectsHomeView
            projects={projects}
            onOpenProject={handleOpenProject}
            onCreateProject={handleCreateProject}
            onImportProject={handleImportProjectJson}
            onDeleteProject={handleDeleteProject}
            onResetAllData={handleClearAllProjects}
            onNavigateToKnowledge={(view) => onNavigate(view)}
          />
        )}

        {/* VIEW 0: PROJETO & PRODUTO INICIAL */}
        {activeView === 'project_hub' && (
          <ProjectHubView
            key={activeProject.id}
            onOpenMindMap={() => {
              onChangeRightTab('mindmap');
              onNavigate('live_room');
            }}
            project={activeProject}
            pendingReview={pendingReview}
            onUpdateProject={(updated) => {
              onSaveProject(updated);
            }}
            onNavigateToView={(view) => onNavigate(view)}
          />
        )}

        {/* VIEW: SEGUNDO CÉREBRO DASHBOARD */}
        {activeView === 'brain_dashboard' && (
          <SecondBrainDashboardView
            project={activeProject}
            activeSession={currentSession}
            onNavigateToView={(view) => onNavigate(view)}
          />
        )}

        {/* VIEW: DISCOVERY DE IA E AUTOMAÇÃO (ÉPICO E13) */}
        {activeView === 'automation_discovery' && (
          <AutomationDiscoveryView
            project={activeProject}
            activeSession={currentSession}
            onSaveAutomationDiscovery={(nextData) => {
              onSaveProject({ ...activeProject, automationDiscovery: nextData });
            }}
            onProposeToBacklog={(proposals) => {
              onSetPendingReview({
                projectId: activeProject.id,
                proposals,
                sessionId: currentSession?.id,
                type: 'discovery'
              });
              onNavigate('backlog');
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
            onOpenInterview={() => onNavigate('interview')}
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
            onNavigateToView={(view) => onNavigate(view)}
          />
        )}

        {/* VIEW 1: LIVE ROOM (E11.9: extraído para LiveRoomView) */}
        {activeView === 'live_room' && (
          <LiveRoomView
            project={activeProject}
            currentSession={currentSession}
            activeRightTab={activeRightTab}
            onChangeRightTab={onChangeRightTab}
            isRecording={isRecording}
            transcriptionMode={recording.transcriptionMode}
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
            onToggleFocusMode={onToggleFocusMode}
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
            onRestorePrototypeVersion={handleRestorePrototypeVersion}
            onApplyPrototypeChatEdit={handleApplyPrototypeChatEdit}
            onProposePrototypeToBacklog={handleProposePrototypeToBacklog}
            onRegenerateStaleScreen={handleRegenerateStaleScreen}
            onGenerateMinutes={handleGenerateMinutes}
            onGenerateMinutesAI={handleGenerateMinutesAI}
            pendingProposals={
              pendingReview && (!pendingReview.sessionId || pendingReview.sessionId === currentSession?.id)
                ? pendingReview.proposals
                : []
            }
            onApplyReview={handleApplyReview}
            onGoToBacklog={() => onNavigate('backlog')}
          />
        )}

        {/* VIEW: HISTÓRICO DE REUNIÕES & FOLLOW-UP */}
        {activeView === 'meetings' && (
          <MeetingsView
            project={activeProject}
            selectedSessionId={currentSession?.id}
            onSelectSession={handleSelectSession}
            onGoLive={() => onNavigate('live_room')}
          />
        )}

        {/* VIEW: REFINAR */}
        {activeView === 'refine' && (
          <RefineView
            project={activeProject}
            session={currentSession}
            onGoToBacklog={() => onNavigate('backlog')}
          />
        )}

        {/* VIEW: COPILOTO (E6.3: Espaço do PO + Banca Validadora fundidos, com papéis claros) */}
        {activeView === 'copilot' && (
          <CopilotView project={activeProject} session={currentSession} />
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
                source={pendingReview.source}
                onApply={handleApplyReview}
                onDiscard={() => onSetPendingReview(null)}
                hiddenCount={pendingReview.proposals.length - visible.length}
                typeLabel={pendingReview.type ? MEETING_TYPE_LABELS[pendingReview.type].title.split(' (')[0] : undefined}
                onShowAll={onShowAllProposals}
              />
            );
          })()}
          {pendingEvidence && pendingEvidence.projectId === activeProject.id && (
            <EvidencePanel
              key={pendingEvidence.suggestions.map(s => s.id).join('|')}
              suggestions={pendingEvidence.suggestions}
              onApply={handleApplyEvidence}
              onDiscard={() => onSetPendingEvidence(null)}
            />
          )}
          <SessionSourcePicker sessions={activeProject.sessions} selectedIds={generationSessionIds} onChange={onChangeGenerationSessionIds} />
          <BacklogHealthPanel
            epics={activeProject.epics}
            onFindEvidence={handleFindEvidence}
            onSanitizeBacklog={handleSanitizeBacklog}
            undoLabel={lastSnapshot(activeProject)?.label}
            onUndo={handleUndoBacklog}
            onSliceStory={onSetSlicingStoryId}
            onMergeDuplicate={handleMergeDuplicate}
          />
          {slicingStory && (
            <StorySliceDialog key={slicingStory.id} story={slicingStory} onConfirm={handleSliceStory} onCancel={() => onSetSlicingStoryId(null)} />
          )}
          <DiscoveryToDoneView
            okrs={activeProject.okrs}
            epics={activeProject.epics}
            project={activeProject}
            onGenerateBacklogWithAI={handleGenerateBacklogWithAI}
            isGenerating={isGeneratingBacklog}
            onUpdateTaskStatus={handleUpdateTaskStatus}
            onToggleChecklistItem={handleToggleStoryChecklist}
            onApplyRefinement={handleApplyStoryRefinement}
            onNavigateToLiveRoom={() => onNavigate('live_room')}
            onNavigateToRefine={() => onNavigate('refine')}
            onNavigateToDocumentation={() => onNavigate('documentation')}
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
            onNavigateToLiveRoom={() => onNavigate('live_room')}
            onNavigateToNotes={() => onNavigate('notes')}
          />
        )}

        {/* VIEW 4: AGILE & AI KNOWLEDGE HUB */}
        {activeView === 'knowledge_hub' && (
          <AgileKnowledgeHubView />
        )}

        {/* VIEW 5: AGENTS & GITHUB CRAWLER */}
        {activeView === 'agent_studio' && (
          <AgentStudioView
            onNavigateToKnowledgeHub={() => onNavigate('knowledge_hub')}
            onNavigateToRefine={() => onNavigate('refine')}
            onNavigateToBacklog={() => onNavigate('backlog')}
            onNavigateToDocumentation={() => onNavigate('documentation')}
          />
        )}
        </Suspense>
      </main>
    </div>
  );
};
