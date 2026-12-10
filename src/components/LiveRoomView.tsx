import React, { useRef, useState } from 'react';
import {
  ClipboardCheck,
  FileText,
  Flag,
  GitBranch,
  Keyboard,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Monitor,
  Plus,
  Radio,
  Workflow
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  DiscoveryProject,
  MeetingMinutes,
  MeetingSession,
  MeetingType,
  StoryMapRelease,
  TranscriptSegment
} from '../types/discovery';
import { audioService } from '../services/audioService';
import { addStep, moveStep, removeStep, updateStep } from '../services/journeyService';
import { closingOf } from '../services/meetingCopilotService';
import type { ClosingAnswers } from '../services/meetingCopilotService';
import { addChildNode, deleteNode, renameNode } from '../services/mindMapService';
import { updateMinutes } from '../services/minutesService';
import { suggestSpeakers } from '../services/speakerService';
import type { Proposal } from '../services/backlogProposals';
import {
  buildGuidedReviewSteps,
  clearGuidedReview,
  pendingGuidedReviewSteps,
  recordGuidedReviewDecision
} from '../services/guidedReviewService';
import type { GuidedReviewDecisionValue, GuidedReviewStepKind } from '../services/guidedReviewService';
import {
  addStoryMapCard,
  moveStoryMapCard,
  removeStoryMapCard,
  updateStoryMapCard
} from '../services/storyMapService';
import { AgentPanel } from './AgentPanel';
import { AssistantPanel } from './AssistantPanel';
import { AudioCaptureBar } from './AudioCaptureBar';
import { GuidedReviewPanel } from './GuidedReviewPanel';
import { LiveCopilotStrip } from './LiveCopilotStrip';
import { LiveQuestionPrompter } from './LiveQuestionPrompter';
import { LiveSessionsManager } from './LiveSessionsManager';
import { LiveTranscriptionView } from './LiveTranscriptionView';
import { MindMapCanvas } from './MindMapCanvas';
import { MinutesPanel } from './MinutesPanel';
import { PrototypeView } from './PrototypeView';
import type { ChatEditProposal } from '../services/prototypeChatService';
import { SessionAgendaCard } from './SessionAgendaCard';
import { SessionClosingPanel } from './SessionClosingPanel';
import { SessionFocusBar } from './SessionFocusBar';
import { SessionPeopleBar } from './SessionPeopleBar';
import { StoryMapView } from './StoryMapView';
import { TopicsPanel } from './TopicsPanel';
import { UserFlowView } from './UserFlowView';

export type RightTab = 'topics' | 'mindmap' | 'userflow' | 'storymap' | 'prototype' | 'minutes';

const RIGHT_TABS: { id: RightTab; label: string; Icon: LucideIcon; count: (s: MeetingSession) => string }[] = [
  { id: 'topics', label: 'Tópicos & Perguntas', Icon: Layers, count: s => `${s.liveQuestions.filter(q => !q.asked).length} a fazer` },
  { id: 'mindmap', label: 'Mapa mental', Icon: GitBranch, count: s => `${s.mindMapNodes.length} nós` },
  { id: 'userflow', label: 'Jornada', Icon: Workflow, count: s => `${s.userFlowSteps.length} etapas` },
  { id: 'storymap', label: 'Story Map', Icon: LayoutGrid, count: s => `${(s.storyMapCards ?? []).length} histórias` },
  { id: 'prototype', label: 'Protótipo', Icon: Monitor, count: s => `${s.userFlowSteps.length} telas` },
  { id: 'minutes', label: 'Ata', Icon: FileText, count: s => (s.minutes ? 'pronta' : 'a gerar') }
];

export interface LiveRoomViewProps {
  project: DiscoveryProject;
  currentSession?: MeetingSession;
  activeRightTab?: RightTab;
  onChangeRightTab?: (tab: RightTab) => void;
  isRecording: boolean;
  /** Como a fala está sendo transcrita (Realtime via OpenAI ou o modo normal); omitido até o App repassar. */
  transcriptionMode?: 'realtime' | 'standard' | null;
  isFocusMode: boolean;
  isInformalChatMode: boolean;
  autoUpdateInterval: number;
  isTranscribingAudio: boolean;
  isAssistantBusy: boolean;
  isGeneratingBacklog: boolean;
  isAnalyzingLive: boolean;
  isGeneratingPrototype: boolean;
  onStartFirstSession: () => void;
  onSelectSession: (sessionId: string) => void;
  onCreateSession: (title: string, participants: string[]) => void;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onToggleFocusMode: () => void;
  onEndMeeting: () => void;
  onStartRecording: (source: 'mic' | 'tab') => void;
  onStopRecording: () => void;
  onIncomingTranscript: (speaker: 'Entrevistador (PM)' | 'Usuário / Stakeholder', text: string) => void;
  onImportTranscriptFile: (segments: { speaker: string; text: string; timestamp: string }[]) => void;
  onUploadAudioFile: (file: File) => Promise<void>;
  onToggleInformalMode: () => void;
  onChangeAutoUpdateInterval: (interval: number) => void;
  onChangeParticipants: (ids: string[]) => void;
  onChangeSpeaker: (id: string | undefined) => void;
  onChangeSessionType: (type: MeetingType) => void;
  onChangeSessionFocus: (focus: string) => void;
  onProposeFocusQuestions: () => void;
  onToggleAssistant: (enabled: boolean) => void;
  onRunAssistantNow: () => void;
  onSaveClosing: (answers: ClosingAnswers) => void;
  onGenerateBacklogWithAI: () => void;
  onAssignSpeaker: (segmentId: string, stakeholderId: string | undefined) => void;
  onApplySpeakerSuggestions: () => void;
  onReportBug: (seg: TranscriptSegment) => void;
  onAnalyzeSessionWithAI: () => void;
  onClearCurrentSessionTranscript: () => void;
  onMarkQuestionAsked: (questionId: string) => void;
  onEditSession: (edit: (session: MeetingSession) => MeetingSession) => void;
  onRefreshMap: () => void;
  onRefreshJourney: () => void;
  onRefreshJourneyAI?: () => void;
  onRefreshStoryMap: () => void;
  onProposeStoryMapToBacklog: (release: StoryMapRelease | 'all') => void;
  onProposeMindMapNodeToBacklog?: (nodeId: string) => void;
  onGenerateOfflinePrototype: () => void;
  onGenerateAIPrototype: () => void;
  /** Restaura uma versão antiga do protótipo como nova versão (Fase 1 — protótipo vivo). */
  onRestorePrototypeVersion?: (versionNumber: number) => void;
  /** Aplica uma proposta do chat do protótipo como nova versão com origin 'chat' (Fase 3). */
  onApplyPrototypeChatEdit?: (proposal: ChatEditProposal) => void;
  /** Envia as mudanças da versão atual do protótipo para a revisão do backlog (Fase 4). */
  onProposePrototypeToBacklog?: () => void;
  /** Regenera uma tela do protótipo marcada como desatualizada (Fase 4). */
  onRegenerateStaleScreen?: (screenId: string) => void;
  onGenerateMinutes: () => void;
  onGenerateMinutesAI?: () => void;
  /** Propostas do pacote de revisão desta reunião (E8.4), para a revisão guiada; vazio sem pacote. */
  pendingProposals?: Proposal[];
  /** Aplica as propostas aceitas na revisão guiada (o motor do E8.2). */
  onApplyReview?: (acceptedIds: string[]) => void;
  /** Leva à tela de Backlog depois da revisão guiada. */
  onGoToBacklog?: () => void;
}

export const LiveRoomView: React.FC<LiveRoomViewProps> = ({
  project,
  currentSession,
  activeRightTab: controlledTab,
  onChangeRightTab,
  isRecording,
  transcriptionMode,
  isFocusMode,
  isInformalChatMode,
  autoUpdateInterval,
  isTranscribingAudio,
  isAssistantBusy,
  isGeneratingBacklog,
  isAnalyzingLive,
  isGeneratingPrototype,
  onStartFirstSession,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onToggleFocusMode,
  onEndMeeting,
  onStartRecording,
  onStopRecording,
  onIncomingTranscript,
  onImportTranscriptFile,
  onUploadAudioFile,
  onToggleInformalMode,
  onChangeAutoUpdateInterval,
  onChangeParticipants,
  onChangeSpeaker,
  onChangeSessionType,
  onChangeSessionFocus,
  onProposeFocusQuestions,
  onToggleAssistant,
  onRunAssistantNow,
  onSaveClosing,
  onGenerateBacklogWithAI,
  onAssignSpeaker,
  onApplySpeakerSuggestions,
  onReportBug,
  onAnalyzeSessionWithAI,
  onClearCurrentSessionTranscript,
  onMarkQuestionAsked,
  onEditSession,
  onRefreshMap,
  onRefreshJourney,
  onRefreshJourneyAI,
  onRefreshStoryMap,
  onProposeStoryMapToBacklog,
  onProposeMindMapNodeToBacklog,
  onGenerateOfflinePrototype,
  onGenerateAIPrototype,
  onRestorePrototypeVersion,
  onApplyPrototypeChatEdit,
  onProposePrototypeToBacklog,
  onRegenerateStaleScreen,
  onGenerateMinutes,
  onGenerateMinutesAI,
  pendingProposals,
  onApplyReview,
  onGoToBacklog
}) => {
  const [internalTab, setInternalTab] = useState<RightTab>('topics');
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  /** Aba da preparação da sala: um painel por vez (antes os 4 ficavam empilhados). */
  const [prepTab, setPrepTab] = useState<'people' | 'agenda' | 'assistant' | 'closing'>('people');
  /** Revisão guiada: abre sozinha ao encerrar e pode ser reaberta enquanto a ata existir. */
  const [showGuidedReview, setShowGuidedReview] = useState(false);
  const liveFileInputRef = useRef<HTMLInputElement | null>(null);

  const activeRightTab = controlledTab ?? internalTab;
  const setActiveRightTab = (tab: RightTab) => {
    setInternalTab(tab);
    onChangeRightTab?.(tab);
  };

  if (!currentSession) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '64px 16px', textAlign: 'center' }}>
        <Radio size={32} />
        <h2 style={{ margin: 0 }}>Nenhuma sessão de discovery neste projeto</h2>
        <p style={{ margin: 0, maxWidth: '460px', color: 'var(--text-muted)' }}>
          Crie a primeira sessão para gravar, digitar notas ou importar uma transcrição.
        </p>
        <button className="btn btn-primary" onClick={onStartFirstSession}>
          <Plus size={14} /> Iniciar primeira sessão
        </button>
      </div>
    );
  }

  const speakerSuggestions = suggestSpeakers(currentSession, project.stakeholders ?? []);

  /** Passos da revisão guiada desta reunião (dores, JTBDs e propostas do pacote, se houver). */
  const guidedSteps = buildGuidedReviewSteps(currentSession, pendingProposals ?? []);
  const guidedPendingCount = pendingGuidedReviewSteps(currentSession, pendingProposals ?? []).length;

  const handleFileUploadInApp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (audioService.isAudioFile(file)) {
      await onUploadAudioFile(file);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = event => {
      const content = event.target?.result as string;
      if (content) {
        const parsed = audioService.parseTranscriptFile(content);
        onImportTranscriptFile(parsed);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUpdateMinutes = (patch: Partial<MeetingMinutes>) => {
    onEditSession(s => updateMinutes(s, patch));
  };

  return (
    <>
      <LiveSessionsManager
        project={project}
        activeSession={currentSession}
        onSelectSession={onSelectSession}
        onCreateSession={onCreateSession}
        onRenameSession={onRenameSession}
      />

      {/* Barra de controle fixa: gravar, encerrar e modo foco ficam sempre à mão */}
      <div style={{ position: 'sticky', top: 0, zIndex: 20, margin: '0 -20px 10px', padding: '6px 20px 8px', background: 'var(--bg-main)', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={onToggleFocusMode}
              className="btn btn-secondary"
              style={{
                padding: '4px 10px',
                fontSize: '0.72rem',
                fontWeight: 700,
                gap: '6px',
                background: isFocusMode ? 'rgba(99, 102, 241, 0.25)' : 'rgba(255, 255, 255, 0.05)',
                border: isFocusMode ? '1px solid var(--primary)' : '1px solid var(--border-subtle)',
                color: isFocusMode ? '#c4b5fd' : 'var(--text-main)'
              }}
              title="Oculta a barra lateral para dar 100% de tela à entrevista (Atalho: Alt + F)"
            >
              {isFocusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {isFocusMode ? 'Sair do Modo Foco' : 'Modo Foco'}
            </button>
            <button
              onClick={() => setShowShortcutsHelp(prev => !prev)}
              className="btn btn-ghost"
              style={{ padding: '4px 8px', fontSize: '0.72rem', gap: '4px', color: 'var(--text-dim)' }}
              title="Ver atalhos de teclado da reunião"
            >
              <Keyboard size={13} /> Atalhos
            </button>
            {isRecording && transcriptionMode === 'realtime' && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#38bdf8',
                  background: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  padding: '4px 10px',
                  borderRadius: '999px'
                }}
                title="Transcrição em fluxo via OpenAI Realtime (WebRTC). Se a conexão cair, a sala continua no modo normal."
              >
                Transcrição em tempo real
              </span>
            )}
          </div>

          <button
            className="btn btn-primary"
            style={{ padding: '5px 12px', fontSize: '0.76rem', gap: '6px' }}
            disabled={currentSession.rawTranscript.length === 0}
            onClick={() => {
              onEndMeeting();
              setActiveRightTab('minutes');
              setShowGuidedReview(true);
            }}
            title="Para a gravação, atualiza mapa e jornada e gera a ata com decisões, ações e perguntas em aberto"
          >
            <Flag size={13} /> Encerrar reunião
          </button>
          {currentSession.minutes && guidedSteps.length > 0 && (
            <button
              className="btn btn-secondary"
              style={{ padding: '5px 12px', fontSize: '0.76rem', gap: '6px' }}
              onClick={() => setShowGuidedReview(true)}
              title="Revisar com o copiloto, item a item, as dores, os jobs e as propostas desta reunião"
            >
              <ClipboardCheck size={13} />
              {guidedPendingCount > 0 ? `Revisão guiada (${guidedPendingCount} pendente${guidedPendingCount === 1 ? '' : 's'})` : 'Revisão guiada'}
            </button>
          )}
        </div>

        {showShortcutsHelp && (
          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span><kbd style={{ background: 'rgba(255,255,255,0.1)', padding: '1px 5px', borderRadius: '4px' }}>Espaço</kbd> Gravar/Pausar</span>
            <span><kbd style={{ background: 'rgba(255,255,255,0.1)', padding: '1px 5px', borderRadius: '4px' }}>Ctrl + M</kbd> Marcar Pergunta</span>
            <span><kbd style={{ background: 'rgba(255,255,255,0.1)', padding: '1px 5px', borderRadius: '4px' }}>Alt + F</kbd> Modo Foco</span>
          </div>
        )}

        <AudioCaptureBar
          isRecording={isRecording}
          onStartRecording={onStartRecording}
          onStopRecording={onStopRecording}
          onNewTranscriptSegment={onIncomingTranscript}
          onImportTranscriptFile={onImportTranscriptFile}
          onUploadAudioFile={onUploadAudioFile}
          isTranscribingAudio={isTranscribingAudio}
          isInformalMode={isInformalChatMode}
          onToggleInformalMode={onToggleInformalMode}
          autoUpdateInterval={autoUpdateInterval}
          onChangeAutoUpdateInterval={onChangeAutoUpdateInterval}
        />
      </div>

      {/* Preparação da sala: aberta antes da conversa, recolhe sozinha quando a primeira fala chega.
          Um painel por vez, em abas — antes pessoas, pauta, assistente e fechamento ficavam
          empilhados. Os painéis ficam montados (só escondidos) para não perder o rascunho do fechamento. */}
      <details key={`${currentSession.id}:${currentSession.rawTranscript.length > 0}`} open={currentSession.rawTranscript.length === 0} style={{ marginBottom: '10px' }}>
        <summary style={{ cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 0' }}>
          Preparação da sala: pessoas, pauta, assistente e fechamento
        </summary>
        <div role="tablist" aria-label="Preparação da sala" style={{ display: 'flex', gap: '6px', margin: '8px 0', flexWrap: 'wrap' }}>
          {([
            ['people', 'Pessoas'],
            ['agenda', 'Pauta'],
            ['assistant', 'Assistente'],
            ['closing', 'Fechamento']
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={prepTab === id}
              onClick={() => setPrepTab(id)}
              style={{
                padding: '4px 12px',
                borderRadius: '8px',
                fontSize: '0.76rem',
                fontWeight: 700,
                background: prepTab === id ? 'rgba(139, 92, 246, 0.25)' : 'rgba(255,255,255,0.05)',
                color: prepTab === id ? '#c4b5fd' : 'var(--text-muted)',
                border: prepTab === id ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid transparent',
                cursor: 'pointer'
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div style={{ display: prepTab === 'people' ? 'block' : 'none' }}>
          <SessionPeopleBar
            stakeholders={project.stakeholders ?? []}
            participantIds={currentSession.participantIds ?? []}
            currentSpeakerId={currentSession.currentSpeakerId}
            onChangeParticipants={onChangeParticipants}
            onChangeSpeaker={onChangeSpeaker}
          />
        </div>

        <div style={{ display: prepTab === 'agenda' ? 'block' : 'none' }}>
          <SessionAgendaCard session={currentSession} />
          {!currentSession.objective && (currentSession.agenda ?? []).length === 0 && (
            <p style={{ margin: '6px 0 0', fontSize: '0.76rem', color: 'var(--text-dim)' }}>
              Sem pauta combinada. Marque a reunião na Agenda para trazer objetivo e pauta para cá.
            </p>
          )}
        </div>

        <div style={{ display: prepTab === 'assistant' ? 'block' : 'none' }}>
          <AssistantPanel
            session={currentSession}
            busy={isAssistantBusy}
            onChangeType={onChangeSessionType}
            onToggle={onToggleAssistant}
            onRunNow={onRunAssistantNow}
          />
        </div>

        <div style={{ display: prepTab === 'closing' ? 'block' : 'none' }}>
          <SessionClosingPanel
            key={currentSession.id}
            savedNote={closingOf(project.notes ?? [], currentSession.id)}
            onSave={onSaveClosing}
            onReviewBacklog={onGenerateBacklogWithAI}
            isGenerating={isGeneratingBacklog}
          />
        </div>
      </details>

      {/* Copiloto ao vivo (Fase 2): a próxima pergunta e os nós recentes do mapa, no fluxo principal da sala,
          sem precisar abrir abas. Só aparece quando a conversa já começou. */}
      {currentSession.rawTranscript.length > 0 && (
        <LiveCopilotStrip
          session={currentSession}
          onMarkQuestionAsked={onMarkQuestionAsked}
          onOpenQuestions={() => setActiveRightTab('topics')}
          onOpenMindMap={() => setActiveRightTab('mindmap')}
        />
      )}

      {/* Revisão guiada (Fase 2): abre sozinha ao encerrar; a revisão estática continua na tela de Backlog. */}
      {showGuidedReview && currentSession.minutes && (
        <GuidedReviewPanel
          session={currentSession}
          proposals={pendingProposals ?? []}
          onRecordDecision={(kind: GuidedReviewStepKind, itemId: string, decision: GuidedReviewDecisionValue) =>
            onEditSession(s => recordGuidedReviewDecision(s, kind, itemId, decision))
          }
          onApplyAccepted={acceptedIds => onApplyReview?.(acceptedIds)}
          onGoToBacklog={() => onGoToBacklog?.()}
          onGenerateProposals={onGenerateBacklogWithAI}
          isGeneratingBacklog={isGeneratingBacklog}
          onDismiss={() => setShowGuidedReview(false)}
          onRestart={() => onEditSession(s => clearGuidedReview(s))}
        />
      )}

      {/* Input oculto para importação rápida via Empty State */}
      <input
        ref={liveFileInputRef}
        type="file"
        accept=".mp3,.wav,.m4a,.ogg,.webm,.aac,.flac,.txt,.vtt,.srt,.json"
        onChange={handleFileUploadInApp}
        style={{ display: 'none' }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.25fr)', gap: '16px', height: 'calc(100vh - 210px)', minHeight: '560px' }}>
        {/* Esquerda: a conversa, com quem falou em cada fala */}
        <div style={{ height: '100%', minHeight: 0 }}>
          <LiveTranscriptionView
            segments={currentSession.rawTranscript}
            stakeholders={project.stakeholders ?? []}
            onAssignSpeaker={onAssignSpeaker}
            speakerSuggestions={speakerSuggestions}
            onApplySuggestions={onApplySpeakerSuggestions}
            onManualNoteSubmit={onIncomingTranscript}
            onActionStartMic={() => onStartRecording('mic')}
            onActionImportFile={() => liveFileInputRef.current?.click()}
            onReportBug={onReportBug}
            onTriggerAnalysis={onAnalyzeSessionWithAI}
            onClearTranscript={onClearCurrentSessionTranscript}
            isAnalyzing={isAnalyzingLive}
          />
        </div>

        {/* Direita: o que a conversa vai produzindo */}
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
          <div role="tablist" aria-label="Painéis da reunião" style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
            {RIGHT_TABS.map(({ id, label, Icon, count }) => (
              <button
                key={id}
                role="tab"
                aria-selected={activeRightTab === id}
                onClick={() => setActiveRightTab(id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  background: activeRightTab === id ? 'rgba(139, 92, 246, 0.25)' : 'rgba(255,255,255,0.05)',
                  color: activeRightTab === id ? '#c4b5fd' : 'var(--text-muted)',
                  border: activeRightTab === id ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <Icon size={13} />
                {label}
                <span style={{ fontSize: '0.68rem', padding: '1px 5px', borderRadius: '999px', background: 'rgba(255,255,255,0.1)' }}>
                  {count(currentSession)}
                </span>
              </button>
            ))}
          </div>

          <div role="tabpanel" style={{ flex: 1, minHeight: 0, overflowY: activeRightTab === 'topics' ? 'auto' : 'hidden' }}>
            {activeRightTab === 'topics' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <SessionFocusBar
                  key={`${currentSession.id}:${currentSession.focus ?? ''}`}
                  focus={currentSession.focus}
                  onChangeFocus={onChangeSessionFocus}
                  onProposeFocusQuestions={onProposeFocusQuestions}
                />
                <TopicsPanel session={currentSession} />
                <div style={{ minHeight: '340px' }}>
                  <LiveQuestionPrompter
                    questions={currentSession.liveQuestions}
                    onMarkAsked={onMarkQuestionAsked}
                    onTriggerAnalysis={onAnalyzeSessionWithAI}
                    isAnalyzing={isAnalyzingLive}
                  />
                </div>
              </div>
            )}
            {activeRightTab === 'mindmap' && (
              <MindMapCanvas
                nodes={currentSession.mindMapNodes}
                onRename={(id, label) => onEditSession(s => renameNode(s, id, label))}
                onAddChild={(parentId, label) => onEditSession(s => addChildNode(s, parentId, label))}
                onDelete={id => onEditSession(s => deleteNode(s, id))}
                onPromoteToBacklog={onProposeMindMapNodeToBacklog}
                onRefresh={onRefreshMap}
                onTriggerAnalysis={onAnalyzeSessionWithAI}
                isAnalyzing={isAnalyzingLive}
              />
            )}
            {activeRightTab === 'userflow' && (
              <UserFlowView
                steps={currentSession.userFlowSteps}
                onAdd={data => onEditSession(s => addStep(s, data))}
                onUpdate={(id, patch) => onEditSession(s => updateStep(s, id, patch))}
                onRemove={id => onEditSession(s => removeStep(s, id))}
                onMove={(id, dir) => onEditSession(s => moveStep(s, id, dir))}
                onRefresh={onRefreshJourney}
                onRefreshAI={onRefreshJourneyAI}
              />
            )}
            {activeRightTab === 'storymap' && (
              <StoryMapView
                session={currentSession}
                onAddCard={data => onEditSession(s => addStoryMapCard(s, data))}
                onUpdateCard={(cardId, patch) => onEditSession(s => updateStoryMapCard(s, cardId, patch))}
                onMoveCard={(cardId, target) => onEditSession(s => moveStoryMapCard(s, cardId, target))}
                onRemoveCard={cardId => onEditSession(s => removeStoryMapCard(s, cardId))}
                onRefresh={onRefreshStoryMap}
                onProposeBacklog={onProposeStoryMapToBacklog}
              />
            )}
            {activeRightTab === 'prototype' && (
              <PrototypeView
                session={currentSession}
                projectName={project.name}
                project={project}
                isGenerating={isGeneratingPrototype}
                onGenerateOffline={onGenerateOfflinePrototype}
                onGenerateAI={onGenerateAIPrototype}
                onRestoreVersion={onRestorePrototypeVersion}
                onApplyChatEdit={onApplyPrototypeChatEdit}
                onProposeToBacklog={onProposePrototypeToBacklog}
                onRegenerateStaleScreen={onRegenerateStaleScreen}
              />
            )}
            {activeRightTab === 'minutes' && (
              <MinutesPanel
                session={currentSession}
                projectName={project.name}
                onGenerate={onGenerateMinutes}
                onGenerateAI={onGenerateMinutesAI}
                onUpdateMinutes={handleUpdateMinutes}
                onGenerateBacklog={onGenerateBacklogWithAI}
                isGeneratingBacklog={isGeneratingBacklog}
              />
            )}
          </div>
        </div>
      </div>
      {/* Agentes de reunião: recolhidos por padrão — antes o painel ficava sempre visível abaixo da sala. */}
      <details style={{ marginTop: '16px' }}>
        <summary style={{ cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)', padding: '4px 0' }}>
          Agentes de reunião
        </summary>
        <div style={{ marginTop: '8px' }}>
          <AgentPanel scope="meeting" title="Agentes de reunião (sobre a sessão atual)" project={project} session={currentSession} />
        </div>
      </details>
    </>
  );
};
