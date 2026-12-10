import { useCallback, useEffect, useRef, useState } from 'react';
import type { DiscoveryProject, MeetingSession, TranscriptSegment } from '../types/discovery';
import { storageService } from '../services/storageService';
import { geminiService } from '../services/geminiService';
import {
  appendSegments,
  applyLiveAnalysis,
  getActiveSessionContext,
  getLiveAutoInterval,
  recordIncomingSegment,
  setLiveAutoInterval
} from '../services/sessionService';
import { buildWhisperPrompt } from '../services/whisperFilter';
import { audioService, type AudioStatus } from '../services/audioService';
import { inferSpeakerTurnsFromWhisper, transcribeAudioWithWhisper } from '../services/openAiClient';
import { isRealtimeTranscriptionSupported, realtimeTranscriptionService } from '../services/realtimeTranscriptionService';
import { runAssistant } from '../services/assistantService';
import type { NoticeType } from './useNotices';

export interface RecordingDeps {
  project: DiscoveryProject | null;
  /** Sala ativa, se houver. */
  session?: MeetingSession;
  /** Relê os projetos do armazenamento depois de uma gravação feita por um serviço. */
  refresh: () => void;
  showNotice: (type: NoticeType, text: string) => void;
  /** Abre as Configurações (usado quando falta a chave da OpenAI para o Whisper). */
  openSettings: () => void;
}

/**
 * Gravação e transcrição ao vivo da Sala ao Vivo (antes no App.tsx): estado de gravação
 * e timer, fala entrando com análise automática, análise manual, importação de transcrição
 * e upload de áudio para o Whisper, além do Modo Bate-Papo (IA pausada) e do intervalo de
 * atualização automática. A fala é lida do storage a cada chegada (o callback de áudio nasce
 * uma vez e enxergaria o estado antigo do React); a análise é mesclada depois, sem tocar
 * na transcrição que cresceu enquanto a IA respondia.
 */
export function useRecording({ project, session, refresh, showNotice, openSettings }: RecordingDeps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [isAnalyzingLive, setIsAnalyzingLive] = useState(false);
  const [isInformalChatMode, setIsInformalChatMode] = useState(false);
  const [autoUpdateInterval, setAutoUpdateIntervalState] = useState<number>(() => getLiveAutoInterval());
  /** Como a fala está sendo transcrita: Realtime (OpenAI, WebRTC) ou o modo normal (Web Speech). */
  const [transcriptionMode, setTranscriptionMode] = useState<'realtime' | 'standard' | null>(null);

  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastAiErrorRef = useRef<string>('');
  // Qual captura está ativa de fato (o state acima pode atrasar um render; o ref não)
  const activeCaptureRef = useRef<'realtime' | 'standard' | null>(null);
  // Verdadeiro enquanto a troca Realtime -> normal está em curso (o 'stopped' do Realtime não pode parar a gravação)
  const fallbackInProgressRef = useRef(false);
  // O callback de áudio nasce uma vez e enxergaria o valor antigo do estado; o ref sempre tem o atual
  const isInformalChatRef = useRef(false);
  const autoUpdateIntervalRef = useRef(autoUpdateInterval);
  useEffect(() => {
    isInformalChatRef.current = isInformalChatMode;
  }, [isInformalChatMode]);
  useEffect(() => {
    autoUpdateIntervalRef.current = autoUpdateInterval;
  }, [autoUpdateInterval]);

  // Timer for recording
  useEffect(() => {
    if (isRecording) {
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      setRecordingDuration(0);
    }
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, [isRecording]);

  const handleChangeAutoUpdateInterval = (nextInterval: number) => {
    setLiveAutoInterval(nextInterval);
    setAutoUpdateIntervalState(getLiveAutoInterval());
  };

  const toggleInformalMode = () => {
    const next = !isInformalChatMode;
    setIsInformalChatMode(next);
    showNotice(
      'info',
      next
        ? '☕ Modo Bate-Papo ativado: IA pausada para economizar tokens.'
        : '🎯 Modo Entrevista ativado: IA analisando falas em tempo real.'
    );
  };

  // Incoming Speech or Simulation Chunk.
  const handleIncomingTranscript = useCallback(
    async (speaker: 'Entrevistador (PM)' | 'Usuário / Stakeholder', text: string) => {
      const context = getActiveSessionContext();
      if (!context) return;
      const { project: activeProject, session: activeSession } = context;

      const lowered = text.toLowerCase();
      const newSeg: TranscriptSegment = {
        id: 'seg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        speaker,
        text,
        timestamp: new Date().toLocaleTimeString('pt-BR', { minute: '2-digit', second: '2-digit' }),
        isFinal: true,
        highlightType:
          lowered.includes('trava') || lowered.includes('caos') || lowered.includes('dor')
            ? 'pain'
            : lowered.includes('queria') || lowered.includes('se tivesse')
              ? 'jtbd'
              : undefined
      };

      const { project: withSegment, triggeredAutoUpdate } = recordIncomingSegment(
        activeProject.id,
        activeSession.id,
        newSeg,
        {
          autoInterval: autoUpdateIntervalRef.current,
          paused: isInformalChatRef.current
        }
      );
      if (withSegment) refresh();

      // Modo Bate-Papo Informal (pausado): salva a fala sem acionar IA (economiza tokens e preserva foco)
      if (isInformalChatRef.current) return;

      // Assistente ligado: acompanha cada fala nova, conforme o tipo da conversa
      if (activeSession.assistant?.enabled) {
        void runAssistant(activeProject.id, activeSession.id).then(updated => {
          if (updated) refresh();
        });
      }

      if (!triggeredAutoUpdate) return;

      const recent = [...activeSession.rawTranscript, newSeg].slice(-4).map(s => ({ speaker: s.speaker, text: s.text }));
      const analysis = await geminiService.analyzeLiveConversation(recent, activeProject.description, {
        type: activeSession.type,
        focus: activeSession.focus
      });
      if (analysis.error) {
        // Evita repetir o mesmo aviso a cada fala
        if (analysis.error !== lastAiErrorRef.current) {
          lastAiErrorRef.current = analysis.error;
          showNotice('info', `IA offline: ${analysis.error}`);
        }
      } else {
        lastAiErrorRef.current = '';
      }

      const withAnalysis = applyLiveAnalysis(activeProject.id, activeSession.id, analysis);
      if (withAnalysis) refresh();
    },
    [showNotice, refresh]
  );

  // Audio Capture Controls
  const handleStartRecording = useCallback(
    async (source: 'mic' | 'tab') => {
      const onTranscript = (text: string, isFinal: boolean) => {
        if (!text.trim()) return;
        if (isFinal) {
          handleIncomingTranscript('Usuário / Stakeholder', text);
        }
      };

      const onStatus = (status: AudioStatus) => {
        if (status.state === 'listening') {
          showNotice('success', status.message || 'Microfone conectado! Falando agora...');
        } else if (status.state === 'error') {
          showNotice('error', status.message || 'Erro na captura de áudio.');
          setIsRecording(false);
        } else if (status.state === 'unsupported') {
          showNotice('error', status.message || 'Navegador não suporta Web Speech API.');
          setIsRecording(false);
        } else if (status.state === 'stopped') {
          setIsRecording(false);
        }
      };

      const startStandardCapture = async () => {
        if (source === 'mic') {
          await audioService.startMicrophoneCapture(onTranscript, onStatus);
        } else {
          await audioService.startTabAudioCapture(onTranscript, onStatus);
        }
        activeCaptureRef.current = 'standard';
        setTranscriptionMode('standard');
        setIsRecording(true);
      };

      // Realtime primeiro (E12.5): microfone + chave OpenAI + WebRTC no navegador.
      // Qualquer falha — token, microfone, WebRTC, erro no meio da sessão — cai para
      // o fluxo normal de gravação, sem quebrar a sala. Sem chave ou sem WebRTC,
      // nada muda: vai direto para o fluxo normal.
      if (source === 'mic') {
        const key = storageService.getOpenAiApiKey();
        if (key && isRealtimeTranscriptionSupported()) {
          let fallbackDone = false;
          const fallbackToStandard = async (reason: string) => {
            if (fallbackDone || activeCaptureRef.current !== 'realtime') return;
            fallbackDone = true;
            fallbackInProgressRef.current = true;
            try {
              realtimeTranscriptionService.stop();
              showNotice('info', `Transcrição em tempo real indisponível (${reason}) — continuando no modo normal.`);
              await startStandardCapture();
            } catch (e: unknown) {
              const message = e instanceof Error && e.message ? e.message : String(e);
              showNotice('error', `Não foi possível iniciar a captura: ${message}`);
              setIsRecording(false);
            } finally {
              fallbackInProgressRef.current = false;
            }
          };

          const onRealtimeStatus = (status: AudioStatus) => {
            if (status.state === 'listening') {
              showNotice('success', 'Transcrição em tempo real ativa (OpenAI Realtime).');
            } else if (status.state === 'error') {
              void fallbackToStandard(status.message || 'erro na conexão');
            } else if (status.state === 'stopped') {
              if (!fallbackInProgressRef.current) setIsRecording(false);
            }
          };

          try {
            activeCaptureRef.current = 'realtime';
            await realtimeTranscriptionService.start(key, {
              prompt: buildWhisperPrompt(project, session),
              onTranscript,
              onStatus: onRealtimeStatus
            });
            setTranscriptionMode('realtime');
            setIsRecording(true);
            return;
          } catch (e: unknown) {
            const message = e instanceof Error && e.message ? e.message : String(e);
            await fallbackToStandard(message);
            return;
          }
        }
      }

      try {
        await startStandardCapture();
      } catch (e: unknown) {
        const message = e instanceof Error && e.message ? e.message : String(e);
        showNotice('error', `Não foi possível iniciar a captura: ${message}`);
        setIsRecording(false);
      }
    },
    [handleIncomingTranscript, showNotice, project, session]
  );

  const handleStopRecording = useCallback(() => {
    if (activeCaptureRef.current === 'realtime') {
      realtimeTranscriptionService.stop();
    } else {
      audioService.stopCapture();
    }
    activeCaptureRef.current = null;
    setTranscriptionMode(null);
    setIsRecording(false);
  }, []);

  // Análise manual ou por lote acionada pelo usuário para toda a conversa
  const handleAnalyzeSessionWithAI = async () => {
    if (!session || !project) return;

    if (session.rawTranscript.length === 0) {
      showNotice('info', 'Nenhuma fala registrada nesta sessão. Grave pelo microfone, anote um insight ou importe um arquivo.');
      return;
    }

    setIsAnalyzingLive(true);
    try {
      const speechSlice = session.rawTranscript.slice(-12).map(s => ({
        speaker: s.speaker,
        text: s.text
      }));

      const analysis = await geminiService.analyzeLiveConversation(speechSlice, project.description, {
        type: session.type,
        focus: session.focus
      });

      if (analysis.error) {
        showNotice('info', `Análise local offline realizada (${analysis.error})`);
      }

      // O merge lê a sessão mais recente do storage: falas gravadas enquanto a IA respondia não se perdem
      const updated = applyLiveAnalysis(project.id, session.id, analysis);
      refresh();

      const after = updated?.sessions.find(s => s.id === session.id);
      const hadRoot = session.mindMapNodes.some(n => n.type === 'root');
      const addedQuestions = Math.max(0, (after?.liveQuestions.length ?? 0) - session.liveQuestions.length);
      const addedNodes = Math.max(0, (after?.mindMapNodes.length ?? 0) - session.mindMapNodes.length - (hadRoot ? 0 : 1));

      showNotice('success', `Análise concluída com sucesso! +${addedQuestions} perguntas contextuais e +${addedNodes} nós no mapa mental.`);
    } catch (err: unknown) {
      console.error('Erro na análise da sessão:', err);
      const message = err instanceof Error && err.message ? err.message : String(err);
      showNotice('error', `Falha ao processar análise: ${message}`);
    } finally {
      setIsAnalyzingLive(false);
    }
  };

  const handleImportTranscriptFile = async (segments: { speaker: string; text: string; timestamp: string }[]) => {
    if (!session || !project) return;
    const converted: TranscriptSegment[] = segments.map((s, idx) => ({
      id: 'import-' + Date.now() + '-' + idx,
      speaker: s.speaker as TranscriptSegment['speaker'],
      text: s.text,
      timestamp: s.timestamp,
      isFinal: true
    }));

    appendSegments(project.id, session.id, converted);
    refresh();

    showNotice('info', `${converted.length} falas importadas. Sintetizando mapa mental e perguntas...`);

    try {
      setIsAnalyzingLive(true);
      const speechSlice = [...session.rawTranscript, ...converted].slice(-12).map(s => ({ speaker: s.speaker, text: s.text }));
      const analysis = await geminiService.analyzeLiveConversation(speechSlice, project.description, {
        type: session.type,
        focus: session.focus
      });

      const updated = applyLiveAnalysis(project.id, session.id, analysis);
      refresh();

      const after = updated?.sessions.find(s => s.id === session.id);
      const addedQuestions = Math.max(0, (after?.liveQuestions.length ?? 0) - session.liveQuestions.length);
      showNotice('success', `Importação concluída! +${addedQuestions} perguntas e +${analysis.newMindMapNodes.length} tópicos gerados no mapa.`);
    } catch (e: unknown) {
      console.error('Erro ao analisar falas importadas:', e);
    } finally {
      setIsAnalyzingLive(false);
    }
  };

  const handleAudioWhisperUpload = async (file: File) => {
    const key = storageService.getOpenAiApiKey();
    if (!key) {
      showNotice('error', 'Chave da OpenAI não configurada. Configure sua chave nas Configurações para transcrever arquivos de áudio via Whisper.');
      openSettings();
      return;
    }

    try {
      setIsTranscribingAudio(true);
      showNotice('info', `🎙️ Enviando áudio "${file.name}" para o OpenAI Whisper... Transcrevendo com alta precisão...`);

      const prompt = buildWhisperPrompt(project, session);
      const result = await transcribeAudioWithWhisper(file, key, file.name, { prompt });

      if (!result.text && (!result.segments || result.segments.length === 0)) {
        showNotice('error', 'Nenhuma fala audível detectada neste arquivo de áudio.');
        return;
      }

      let parsedSegments: { speaker: string; text: string; timestamp: string }[] = [];

      if (result.segments && result.segments.length > 0) {
        const turns = inferSpeakerTurnsFromWhisper(result.segments);
        parsedSegments = turns.map(turn => ({
          speaker: turn.speaker,
          text: turn.text,
          timestamp: audioService.formatSecondsToTimestamp(turn.start)
        }));
      } else {
        const sentences = result.text.split(/(?<=[.?!])\s+/);
        parsedSegments = sentences.filter(s => s.trim().length > 0).map((sentence, idx) => ({
          speaker: idx % 2 === 0 ? 'Usuário / Stakeholder' : 'Entrevistador (PM)',
          text: sentence.trim(),
          timestamp: audioService.formatSecondsToTimestamp(idx * 8)
        }));
      }

      await handleImportTranscriptFile(parsedSegments);
      showNotice('success', `🎉 Transcrição Whisper concluída! ${parsedSegments.length} falas extraídas com precisão e sintetizadas.`);
    } catch (err: unknown) {
      console.error('Erro no upload Whisper:', err);
      const message = err instanceof Error && err.message ? err.message : String(err);
      showNotice('error', `Falha ao transcrever áudio com Whisper: ${message}`);
    } finally {
      setIsTranscribingAudio(false);
    }
  };

  return {
    isRecording,
    recordingDuration,
    isTranscribingAudio,
    isAnalyzingLive,
    isInformalChatMode,
    autoUpdateInterval,
    transcriptionMode,
    handleChangeAutoUpdateInterval,
    toggleInformalMode,
    handleIncomingTranscript,
    handleStartRecording,
    handleStopRecording,
    handleAnalyzeSessionWithAI,
    handleImportTranscriptFile,
    handleAudioWhisperUpload
  };
}
