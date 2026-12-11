import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { LiveRoomView } from './LiveRoomView';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';

afterEach(cleanup);

const makeSession = (over: Partial<MeetingSession> = {}): MeetingSession => ({
  id: 's1',
  title: 'Entrevista Operacional',
  date: '04/11/2026',
  durationSeconds: 0,
  participants: [],
  rawTranscript: [
    { id: 't1', speaker: 'Usuário / Stakeholder', text: 'Primeiro recebemos o pedido de compra.', timestamp: '00:10', isFinal: true }
  ],
  summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [],
  painPoints: [],
  jtbds: [],
  mindMapNodes: [],
  mindMapEdges: [],
  userFlowSteps: [
    { id: 'st1', stepNumber: 1, title: 'Receber pedido de compra', actor: 'Analista', systemAction: '', frictionLevel: 'smooth' }
  ],
  ...over
});

const makeProject = (sessions: MeetingSession[] = [makeSession()]): DiscoveryProject => ({
  id: 'p1',
  name: 'Portal Operacional',
  description: 'Gestão de pedidos',
  createdAt: '04/11/2026',
  updatedAt: '04/11/2026',
  activeSessionId: sessions[0]?.id,
  sessions,
  okrs: [],
  epics: [],
  prd: {
    id: 'prd-1',
    title: 'Portal Operacional',
    version: '1.0.0',
    lastUpdated: '04/11/2026',
    problemStatement: '',
    targetAudience: '',
    valueProposition: '',
    inScope: [],
    outOfScope: [],
    successMetrics: [],
    assumptions: [],
    risksAndMitigations: []
  },
  leanCanvas: {
    problem: [],
    existingAlternatives: [],
    solution: [],
    keyMetrics: [],
    uniqueValueProposition: '',
    highLevelConcept: '',
    unfairAdvantage: '',
    channels: [],
    customerSegments: [],
    earlyAdopters: [],
    costStructure: [],
    revenueStreams: []
  },
  decisionLog: [],
  personas: [],
  bugReports: []
});

describe('LiveRoomView (E11.9)', () => {
  it('mostra o estado vazio com botão "Iniciar primeira sessão" quando o projeto ainda não tem sessões', () => {
    const onStartFirstSession = vi.fn();
    render(
      <LiveRoomView
        project={makeProject([])}
        currentSession={undefined}
        isRecording={false}
        isFocusMode={false}
        isInformalChatMode={false}
        autoUpdateInterval={2}
        isTranscribingAudio={false}
        isAssistantBusy={false}
        isGeneratingBacklog={false}
        isAnalyzingLive={false}
        isGeneratingPrototype={false}
        onStartFirstSession={onStartFirstSession}
        onSelectSession={vi.fn()}
        onCreateSession={vi.fn()}
        onRenameSession={vi.fn()}
        onToggleFocusMode={vi.fn()}
        onEndMeeting={vi.fn()}
        onStartRecording={vi.fn()}
        onStopRecording={vi.fn()}
        onIncomingTranscript={vi.fn()}
        onImportTranscriptFile={vi.fn()}
        onUploadAudioFile={vi.fn()}
        onToggleInformalMode={vi.fn()}
        onChangeAutoUpdateInterval={vi.fn()}
        onChangeParticipants={vi.fn()}
        onChangeSpeaker={vi.fn()}
        onChangeSessionType={vi.fn()}
        onChangeSessionFocus={vi.fn()}
        onProposeFocusQuestions={vi.fn()}
        onToggleAssistant={vi.fn()}
        onRunAssistantNow={vi.fn()}
        onSaveClosing={vi.fn()}
        onGenerateBacklogWithAI={vi.fn()}
        onAssignSpeaker={vi.fn()}
        onApplySpeakerSuggestions={vi.fn()}
        onReportBug={vi.fn()}
        onAnalyzeSessionWithAI={vi.fn()}
        onClearCurrentSessionTranscript={vi.fn()}
        onMarkQuestionAsked={vi.fn()}
        onEditSession={vi.fn()}
        onRefreshMap={vi.fn()}
        onRefreshJourney={vi.fn()}
        onRefreshJourneyAI={vi.fn()}
        onRefreshStoryMap={vi.fn()}
        onProposeStoryMapToBacklog={vi.fn()}
        onGenerateOfflinePrototype={vi.fn()}
        onGenerateAIPrototype={vi.fn()}
        onGenerateMinutes={vi.fn()}
        onGenerateMinutesAI={vi.fn()}
      />
    );

    expect(screen.getByText(/Nenhuma sessão de discovery neste projeto/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Iniciar primeira sessão/i }));
    expect(onStartFirstSession).toHaveBeenCalledTimes(1);
  });

  it('alterna entre as 6 abas da sala ao vivo (Tópicos, Mapa mental, Jornada, Story Map, Protótipo e Ata) e aciona encerramento', () => {
    const onEndMeeting = vi.fn();
    render(
      <LiveRoomView
        project={makeProject()}
        currentSession={makeSession()}
        isRecording={false}
        isFocusMode={false}
        isInformalChatMode={false}
        autoUpdateInterval={2}
        isTranscribingAudio={false}
        isAssistantBusy={false}
        isGeneratingBacklog={false}
        isAnalyzingLive={false}
        isGeneratingPrototype={false}
        onStartFirstSession={vi.fn()}
        onSelectSession={vi.fn()}
        onCreateSession={vi.fn()}
        onRenameSession={vi.fn()}
        onToggleFocusMode={vi.fn()}
        onEndMeeting={onEndMeeting}
        onStartRecording={vi.fn()}
        onStopRecording={vi.fn()}
        onIncomingTranscript={vi.fn()}
        onImportTranscriptFile={vi.fn()}
        onUploadAudioFile={vi.fn()}
        onToggleInformalMode={vi.fn()}
        onChangeAutoUpdateInterval={vi.fn()}
        onChangeParticipants={vi.fn()}
        onChangeSpeaker={vi.fn()}
        onChangeSessionType={vi.fn()}
        onChangeSessionFocus={vi.fn()}
        onProposeFocusQuestions={vi.fn()}
        onToggleAssistant={vi.fn()}
        onRunAssistantNow={vi.fn()}
        onSaveClosing={vi.fn()}
        onGenerateBacklogWithAI={vi.fn()}
        onAssignSpeaker={vi.fn()}
        onApplySpeakerSuggestions={vi.fn()}
        onReportBug={vi.fn()}
        onAnalyzeSessionWithAI={vi.fn()}
        onClearCurrentSessionTranscript={vi.fn()}
        onMarkQuestionAsked={vi.fn()}
        onEditSession={vi.fn()}
        onRefreshMap={vi.fn()}
        onRefreshJourney={vi.fn()}
        onRefreshJourneyAI={vi.fn()}
        onRefreshStoryMap={vi.fn()}
        onProposeStoryMapToBacklog={vi.fn()}
        onGenerateOfflinePrototype={vi.fn()}
        onGenerateAIPrototype={vi.fn()}
        onGenerateMinutes={vi.fn()}
        onGenerateMinutesAI={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: /Jornada/i }));
    expect(screen.getByText(/Receber pedido de compra/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Story Map/i }));
    expect(screen.getByLabelText('User Story Mapping')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Protótipo/i }));
    expect(screen.getByLabelText('Protótipo da sessão')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Ata/i }));
    expect(screen.getByLabelText('Ata da reunião')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Encerrar reunião/i }));
    expect(onEndMeeting).toHaveBeenCalledTimes(1);
    // A sala renderiza 6 abas pesadas (mapa, protótipo em iframe, ata): sob carga
    // de suíte completa o render pode passar dos 5s padrão sem que nada esteja errado.
  }, 15000);

  it('mostra o selo "Transcrição em tempo real" só gravando no modo Realtime (E12.5)', () => {
    const { rerender } = render(
      <LiveRoomView
        project={makeProject()}
        currentSession={makeSession()}
        isRecording
        transcriptionMode="realtime"
        isFocusMode={false}
        isInformalChatMode={false}
        autoUpdateInterval={2}
        isTranscribingAudio={false}
        isAssistantBusy={false}
        isGeneratingBacklog={false}
        isAnalyzingLive={false}
        isGeneratingPrototype={false}
        onStartFirstSession={vi.fn()}
        onSelectSession={vi.fn()}
        onCreateSession={vi.fn()}
        onRenameSession={vi.fn()}
        onToggleFocusMode={vi.fn()}
        onEndMeeting={vi.fn()}
        onStartRecording={vi.fn()}
        onStopRecording={vi.fn()}
        onIncomingTranscript={vi.fn()}
        onImportTranscriptFile={vi.fn()}
        onUploadAudioFile={vi.fn()}
        onToggleInformalMode={vi.fn()}
        onChangeAutoUpdateInterval={vi.fn()}
        onChangeParticipants={vi.fn()}
        onChangeSpeaker={vi.fn()}
        onChangeSessionType={vi.fn()}
        onChangeSessionFocus={vi.fn()}
        onProposeFocusQuestions={vi.fn()}
        onToggleAssistant={vi.fn()}
        onRunAssistantNow={vi.fn()}
        onSaveClosing={vi.fn()}
        onGenerateBacklogWithAI={vi.fn()}
        onAssignSpeaker={vi.fn()}
        onApplySpeakerSuggestions={vi.fn()}
        onReportBug={vi.fn()}
        onAnalyzeSessionWithAI={vi.fn()}
        onClearCurrentSessionTranscript={vi.fn()}
        onMarkQuestionAsked={vi.fn()}
        onEditSession={vi.fn()}
        onRefreshMap={vi.fn()}
        onRefreshJourney={vi.fn()}
        onRefreshJourneyAI={vi.fn()}
        onRefreshStoryMap={vi.fn()}
        onProposeStoryMapToBacklog={vi.fn()}
        onGenerateOfflinePrototype={vi.fn()}
        onGenerateAIPrototype={vi.fn()}
        onGenerateMinutes={vi.fn()}
        onGenerateMinutesAI={vi.fn()}
      />
    );

    expect(screen.getByText('Transcrição em tempo real')).toBeTruthy();

    rerender(
      <LiveRoomView
        project={makeProject()}
        currentSession={makeSession()}
        isRecording
        transcriptionMode="standard"
        isFocusMode={false}
        isInformalChatMode={false}
        autoUpdateInterval={2}
        isTranscribingAudio={false}
        isAssistantBusy={false}
        isGeneratingBacklog={false}
        isAnalyzingLive={false}
        isGeneratingPrototype={false}
        onStartFirstSession={vi.fn()}
        onSelectSession={vi.fn()}
        onCreateSession={vi.fn()}
        onRenameSession={vi.fn()}
        onToggleFocusMode={vi.fn()}
        onEndMeeting={vi.fn()}
        onStartRecording={vi.fn()}
        onStopRecording={vi.fn()}
        onIncomingTranscript={vi.fn()}
        onImportTranscriptFile={vi.fn()}
        onUploadAudioFile={vi.fn()}
        onToggleInformalMode={vi.fn()}
        onChangeAutoUpdateInterval={vi.fn()}
        onChangeParticipants={vi.fn()}
        onChangeSpeaker={vi.fn()}
        onChangeSessionType={vi.fn()}
        onChangeSessionFocus={vi.fn()}
        onProposeFocusQuestions={vi.fn()}
        onToggleAssistant={vi.fn()}
        onRunAssistantNow={vi.fn()}
        onSaveClosing={vi.fn()}
        onGenerateBacklogWithAI={vi.fn()}
        onAssignSpeaker={vi.fn()}
        onApplySpeakerSuggestions={vi.fn()}
        onReportBug={vi.fn()}
        onAnalyzeSessionWithAI={vi.fn()}
        onClearCurrentSessionTranscript={vi.fn()}
        onMarkQuestionAsked={vi.fn()}
        onEditSession={vi.fn()}
        onRefreshMap={vi.fn()}
        onRefreshJourney={vi.fn()}
        onRefreshJourneyAI={vi.fn()}
        onRefreshStoryMap={vi.fn()}
        onProposeStoryMapToBacklog={vi.fn()}
        onGenerateOfflinePrototype={vi.fn()}
        onGenerateAIPrototype={vi.fn()}
        onGenerateMinutes={vi.fn()}
        onGenerateMinutesAI={vi.fn()}
      />
    );

    expect(screen.queryByText('Transcrição em tempo real')).toBeNull();
  });
});

describe('LiveRoomView: preparação em abas e agentes recolhidos (Fase 1)', () => {
  function renderRoom(session: MeetingSession = makeSession(), project: DiscoveryProject = makeProject()) {
    return render(
      <LiveRoomView
        project={project}
        currentSession={session}
        isRecording={false}
        isFocusMode={false}
        isInformalChatMode={false}
        autoUpdateInterval={2}
        isTranscribingAudio={false}
        isAssistantBusy={false}
        isGeneratingBacklog={false}
        isAnalyzingLive={false}
        isGeneratingPrototype={false}
        onStartFirstSession={vi.fn()}
        onSelectSession={vi.fn()}
        onCreateSession={vi.fn()}
        onRenameSession={vi.fn()}
        onToggleFocusMode={vi.fn()}
        onEndMeeting={vi.fn()}
        onStartRecording={vi.fn()}
        onStopRecording={vi.fn()}
        onIncomingTranscript={vi.fn()}
        onImportTranscriptFile={vi.fn()}
        onUploadAudioFile={vi.fn()}
        onToggleInformalMode={vi.fn()}
        onChangeAutoUpdateInterval={vi.fn()}
        onChangeParticipants={vi.fn()}
        onChangeSpeaker={vi.fn()}
        onChangeSessionType={vi.fn()}
        onChangeSessionFocus={vi.fn()}
        onProposeFocusQuestions={vi.fn()}
        onToggleAssistant={vi.fn()}
        onRunAssistantNow={vi.fn()}
        onSaveClosing={vi.fn()}
        onGenerateBacklogWithAI={vi.fn()}
        onAssignSpeaker={vi.fn()}
        onApplySpeakerSuggestions={vi.fn()}
        onReportBug={vi.fn()}
        onAnalyzeSessionWithAI={vi.fn()}
        onClearCurrentSessionTranscript={vi.fn()}
        onMarkQuestionAsked={vi.fn()}
        onEditSession={vi.fn()}
        onRefreshMap={vi.fn()}
        onRefreshJourney={vi.fn()}
        onRefreshJourneyAI={vi.fn()}
        onRefreshStoryMap={vi.fn()}
        onProposeStoryMapToBacklog={vi.fn()}
        onGenerateOfflinePrototype={vi.fn()}
        onGenerateAIPrototype={vi.fn()}
        onGenerateMinutes={vi.fn()}
        onGenerateMinutesAI={vi.fn()}
      />
    );
  }

  it('a preparação mostra um painel por vez, em abas, começando por Pessoas', () => {
    renderRoom(makeSession({ rawTranscript: [] }));

    expect(screen.getByText(/Cadastre stakeholders na etapa 1/)).toBeVisible();
    expect(screen.getByText(/Encerrar reunião com o copiloto/)).not.toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'Fechamento' }));
    expect(screen.getByText(/Encerrar reunião com o copiloto/)).toBeVisible();
    expect(screen.getByText(/Cadastre stakeholders na etapa 1/)).not.toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'Pauta' }));
    expect(screen.getByText(/Sem pauta combinada/)).toBeVisible();
  });

  it('os agentes de reunião ficam recolhidos por padrão e abrem ao clicar no resumo', () => {
    renderRoom();

    expect(screen.getByRole('button', { name: /Resumo & Decisões/ })).not.toBeVisible();

    fireEvent.click(screen.getByText('Agentes de reunião'));
    expect(screen.getByRole('button', { name: /Resumo & Decisões/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Lacunas & Riscos/ })).toBeVisible();
  });
});

describe('LiveRoomView: copiloto ao vivo e revisão guiada (Fase 2)', () => {
  const minutes = {
    generatedAt: '2026-12-10T10:00:00.000Z',
    participants: [],
    summary: '',
    topics: [],
    decisions: [],
    actionItems: [],
    openQuestions: [],
    painPoints: [],
    jobs: []
  };

  function renderRoom(session: MeetingSession = makeSession(), props: Partial<React.ComponentProps<typeof LiveRoomView>> = {}) {
    return render(
      <LiveRoomView
        project={makeProject([session])}
        currentSession={session}
        isRecording={false}
        isFocusMode={false}
        isInformalChatMode={false}
        autoUpdateInterval={2}
        isTranscribingAudio={false}
        isAssistantBusy={false}
        isGeneratingBacklog={false}
        isAnalyzingLive={false}
        isGeneratingPrototype={false}
        onStartFirstSession={vi.fn()}
        onSelectSession={vi.fn()}
        onCreateSession={vi.fn()}
        onRenameSession={vi.fn()}
        onToggleFocusMode={vi.fn()}
        onEndMeeting={vi.fn()}
        onStartRecording={vi.fn()}
        onStopRecording={vi.fn()}
        onIncomingTranscript={vi.fn()}
        onImportTranscriptFile={vi.fn()}
        onUploadAudioFile={vi.fn()}
        onToggleInformalMode={vi.fn()}
        onChangeAutoUpdateInterval={vi.fn()}
        onChangeParticipants={vi.fn()}
        onChangeSpeaker={vi.fn()}
        onChangeSessionType={vi.fn()}
        onChangeSessionFocus={vi.fn()}
        onProposeFocusQuestions={vi.fn()}
        onToggleAssistant={vi.fn()}
        onRunAssistantNow={vi.fn()}
        onSaveClosing={vi.fn()}
        onGenerateBacklogWithAI={vi.fn()}
        onAssignSpeaker={vi.fn()}
        onApplySpeakerSuggestions={vi.fn()}
        onReportBug={vi.fn()}
        onAnalyzeSessionWithAI={vi.fn()}
        onClearCurrentSessionTranscript={vi.fn()}
        onMarkQuestionAsked={vi.fn()}
        onEditSession={vi.fn()}
        onRefreshMap={vi.fn()}
        onRefreshJourney={vi.fn()}
        onRefreshJourneyAI={vi.fn()}
        onRefreshStoryMap={vi.fn()}
        onProposeStoryMapToBacklog={vi.fn()}
        onGenerateOfflinePrototype={vi.fn()}
        onGenerateAIPrototype={vi.fn()}
        onGenerateMinutes={vi.fn()}
        onGenerateMinutesAI={vi.fn()}
        {...props}
      />
    );
  }

  it('mostra o copiloto ao vivo no fluxo da sala: a próxima pergunta com a fala de origem e o mapa', () => {
    const onMarkQuestionAsked = vi.fn();
    renderRoom(
      makeSession({
        liveQuestions: [
          {
            id: 'q1',
            question: 'Qual foi a última vez que isso aconteceu?',
            reason: 'Generalizações escondem os casos reais.',
            category: 'mom_test',
            asked: false,
            timestamp: new Date().toISOString(),
            sourceText: 'Sempre atrasa duas horas.'
          }
        ],
        mindMapNodes: [
          { id: 'm-root', label: 'Entrevista Operacional', type: 'root', x: 400, y: 250 },
          { id: 'mm-pain', label: 'Atrasa duas horas', type: 'pain', parentId: 'm-root', x: 100, y: 100 }
        ]
      }),
      { onMarkQuestionAsked }
    );

    const strip = screen.getByLabelText('Copiloto ao vivo');
    expect(within(strip).getByText(/Qual foi a última vez que isso aconteceu/i)).toBeTruthy();
    expect(within(strip).getByText(/Sempre atrasa duas horas/i)).toBeTruthy();
    expect(within(strip).getByText('Atrasa duas horas')).toBeTruthy();

    fireEvent.click(within(strip).getByRole('button', { name: /Feita!/i }));
    expect(onMarkQuestionAsked).toHaveBeenCalledWith('q1');
  });

  it('encerrar a reunião abre a revisão guiada com a primeira dor da sessão', () => {
    renderRoom(
      makeSession({
        minutes,
        painPoints: [{ id: 'p1', description: 'O pedido atrasa duas horas na conferência', severity: 'high', quote: 'sempre atrasa duas horas', frequencyScore: 3 }]
      })
    );

    expect(screen.queryByText(/Revisão guiada com o copiloto/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Encerrar reunião/i }));

    expect(screen.getByText(/Revisão guiada com o copiloto/i)).toBeTruthy();
    expect(screen.getByText('O pedido atrasa duas horas na conferência')).toBeTruthy();
    expect(screen.getByText(/Item 1 de 1/i)).toBeTruthy();
  });

  it('com a ata pronta, o botão Revisão guiada reabre o painel com os pendentes', () => {
    renderRoom(
      makeSession({
        minutes,
        painPoints: [{ id: 'p1', description: 'O pedido atrasa duas horas na conferência', severity: 'high', frequencyScore: 3 }]
      })
    );

    const reopen = screen.getByRole('button', { name: /Revisão guiada \(1 pendente\)/i });
    fireEvent.click(reopen);

    expect(screen.getByText(/Revisão guiada com o copiloto/i)).toBeTruthy();
    expect(screen.getByText('O pedido atrasa duas horas na conferência')).toBeTruthy();
  });

  it('sem ata, não há botão de revisão guiada nem painel', () => {
    renderRoom(makeSession());

    expect(screen.queryByRole('button', { name: /Revisão guiada/i })).toBeNull();
    expect(screen.queryByText(/Revisão guiada com o copiloto/i)).toBeNull();
  });
});
