import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useRecording } from './useRecording';
import { storageService } from '../services/storageService';
import { audioService, type AudioStatusCallback } from '../services/audioService';
import { geminiService } from '../services/geminiService';
import { transcribeAudioWithWhisper, inferSpeakerTurnsFromWhisper } from '../services/openAiClient';
import { realtimeTranscriptionService, isRealtimeTranscriptionSupported } from '../services/realtimeTranscriptionService';
import { runAssistant } from '../services/assistantService';
import { appendSegment, setLiveAutoInterval } from '../services/sessionService';
import type { AnalysisResponse } from '../services/ai/types';

vi.mock('../services/audioService', () => ({
  audioService: {
    startMicrophoneCapture: vi.fn(),
    startTabAudioCapture: vi.fn(),
    stopCapture: vi.fn(),
    formatSecondsToTimestamp: vi.fn((seconds: number) => `00:${String(Math.floor(seconds)).padStart(2, '0')}`)
  }
}));
vi.mock('../services/geminiService', () => ({
  geminiService: { analyzeLiveConversation: vi.fn() }
}));
vi.mock('../services/openAiClient', () => ({
  transcribeAudioWithWhisper: vi.fn(),
  inferSpeakerTurnsFromWhisper: vi.fn()
}));
vi.mock('../services/assistantService', () => ({
  runAssistant: vi.fn()
}));
vi.mock('../services/realtimeTranscriptionService', () => ({
  realtimeTranscriptionService: {
    start: vi.fn(),
    stop: vi.fn(),
    getState: vi.fn(() => 'idle')
  },
  isRealtimeTranscriptionSupported: vi.fn(() => true)
}));

const micMock = vi.mocked(audioService.startMicrophoneCapture);
const tabMock = vi.mocked(audioService.startTabAudioCapture);
const stopMock = vi.mocked(audioService.stopCapture);
const analyzeMock = vi.mocked(geminiService.analyzeLiveConversation);
const transcribeMock = vi.mocked(transcribeAudioWithWhisper);
const inferTurnsMock = vi.mocked(inferSpeakerTurnsFromWhisper);
const runAssistantMock = vi.mocked(runAssistant);
const realtimeStartMock = vi.mocked(realtimeTranscriptionService.start);
const realtimeStopMock = vi.mocked(realtimeTranscriptionService.stop);
const realtimeSupportedMock = vi.mocked(isRealtimeTranscriptionSupported);

const cannedAnalysis: AnalysisResponse = {
  newQuestions: [
    {
      id: 'q-teste-1',
      question: 'Quando foi a última vez que o sistema travou?',
      reason: 'Caso recente',
      category: 'mom_test',
      asked: false,
      timestamp: '10:00:00'
    }
  ],
  newPainPoints: [],
  newJtbds: [],
  newMindMapNodes: [],
  newUserFlowSteps: []
};
const emptyAnalysis: AnalysisResponse = {
  newQuestions: [],
  newPainPoints: [],
  newJtbds: [],
  newMindMapNodes: [],
  newUserFlowSteps: []
};

const loadProject = () => storageService.getAllProjects()[0];
const loadSession = () => loadProject().sessions[0];

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  analyzeMock.mockResolvedValue({ ...emptyAnalysis });
  runAssistantMock.mockResolvedValue(undefined);
  transcribeMock.mockResolvedValue({ text: '', segments: [] });
  inferTurnsMock.mockReturnValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

const renderRecording = (overrides?: { project?: ReturnType<typeof loadProject> | null; session?: ReturnType<typeof loadSession> }) => {
  const refresh = vi.fn();
  const showNotice = vi.fn();
  const openSettings = vi.fn();
  const initialProps = overrides
    ? { project: overrides.project ?? null, session: overrides.session }
    : { project: loadProject(), session: loadSession() };
  const utils = renderHook(
    ({ project, session }) => useRecording({ project, session, refresh, showNotice, openSettings }),
    { initialProps }
  );
  return { ...utils, refresh, showNotice, openSettings };
};

const setupProjectWithSession = () => {
  const project = storageService.createNewProject('Meu produto', 'Descrição do produto');
  const session = storageService.createNewSession(project.id, 'Entrevista');
  return { projectId: project.id, sessionId: session.id };
};

describe('useRecording: iniciar e parar (E4.3 parte 3)', () => {
  it('inicia a gravação pelo microfone e marca que está gravando', async () => {
    setupProjectWithSession();
    micMock.mockResolvedValue(true);
    const { result } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(micMock).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(true);
  });

  it('inicia a gravação pela aba do navegador', async () => {
    setupProjectWithSession();
    tabMock.mockResolvedValue(true);
    const { result } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('tab');
    });

    expect(tabMock).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(true);
  });

  it('falha ao iniciar mostra o erro e não fica gravando', async () => {
    setupProjectWithSession();
    micMock.mockRejectedValue(new Error('microfone bloqueado'));
    const { result, showNotice } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(result.current.isRecording).toBe(false);
    expect(showNotice).toHaveBeenCalledWith('error', expect.stringContaining('microfone bloqueado'));
  });

  it('parar a gravação chama o serviço e zera a duração', async () => {
    setupProjectWithSession();
    micMock.mockResolvedValue(true);
    const { result } = renderRecording();
    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    act(() => result.current.handleStopRecording());

    expect(stopMock).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(false);
    expect(result.current.recordingDuration).toBe(0);
  });

  it('a duração avança 1 segundo por segundo enquanto grava', async () => {
    vi.useFakeTimers();
    setupProjectWithSession();
    micMock.mockResolvedValue(true);
    const { result } = renderRecording();
    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.recordingDuration).toBe(3);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(result.current.recordingDuration).toBe(5);
  });
});

describe('useRecording: transcrição ao vivo (E4.3 parte 3)', () => {
  it('a fala final do microfone entra na sessão e atualiza a tela', async () => {
    setupProjectWithSession();
    micMock.mockImplementation(async (onTranscript) => {
      onTranscript('o sistema trava todo dia de manhã', true);
      return true;
    });
    const { result, refresh } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(loadSession().rawTranscript).toHaveLength(1);
    expect(loadSession().rawTranscript[0].text).toBe('o sistema trava todo dia de manhã');
    expect(refresh).toHaveBeenCalled();
  });

  it('transcrição parcial (não final) é ignorada', async () => {
    setupProjectWithSession();
    micMock.mockImplementation(async (onTranscript) => {
      onTranscript('o sistema trava', false);
      return true;
    });
    const { result } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(loadSession().rawTranscript).toHaveLength(0);
  });

  it('erro na captura mostra o aviso e para a gravação', async () => {
    setupProjectWithSession();
    let onStatusCb: AudioStatusCallback | null = null;
    micMock.mockImplementation(async (_onTranscript, onStatus) => {
      onStatusCb = onStatus ?? null;
      return true;
    });
    const { result, showNotice } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });
    expect(result.current.isRecording).toBe(true);

    // O erro chega depois de a captura já ter começado (como no áudio real)
    act(() => onStatusCb?.({ state: 'error', message: 'Microfone desconectado.' }));

    expect(showNotice).toHaveBeenCalledWith('error', 'Microfone desconectado.');
    expect(result.current.isRecording).toBe(false);
  });

  it('fala sem sessão ativa não quebra e não atualiza nada', async () => {
    localStorage.clear();
    const { result, refresh } = renderRecording({ project: null });

    await act(async () => {
      await result.current.handleIncomingTranscript('Usuário / Stakeholder', 'oi');
    });

    expect(refresh).not.toHaveBeenCalled();
  });

  it('no modo bate-papo a fala é gravada mas a IA não é acionada', async () => {
    setupProjectWithSession();
    const { result, showNotice } = renderRecording();

    act(() => result.current.toggleInformalMode());
    expect(result.current.isInformalChatMode).toBe(true);

    await act(async () => {
      await result.current.handleIncomingTranscript('Usuário / Stakeholder', 'a gente trava todo dia');
    });

    expect(loadSession().rawTranscript).toHaveLength(1);
    expect(analyzeMock).not.toHaveBeenCalled();
    expect(showNotice).toHaveBeenCalledWith('info', expect.stringContaining('Bate-Papo'));
  });

  it('ao atingir o intervalo, a análise é acionada e mesclada na sessão', async () => {
    setLiveAutoInterval(1);
    setupProjectWithSession();
    analyzeMock.mockResolvedValue({ ...cannedAnalysis });
    const { result, refresh } = renderRecording();

    await act(async () => {
      await result.current.handleIncomingTranscript('Usuário / Stakeholder', 'o sistema travou de novo');
    });

    expect(analyzeMock).toHaveBeenCalledTimes(1);
    expect(loadSession().liveQuestions.map(q => q.question)).toContain(
      'Quando foi a última vez que o sistema travou?'
    );
    expect(refresh).toHaveBeenCalled();
  });

  it('erro da IA avisa uma só vez, sem repetir a cada fala', async () => {
    setLiveAutoInterval(1);
    setupProjectWithSession();
    analyzeMock.mockResolvedValue({ ...emptyAnalysis, error: 'cota excedida' });
    const { result, showNotice } = renderRecording();

    await act(async () => {
      await result.current.handleIncomingTranscript('Usuário / Stakeholder', 'primeira fala');
    });
    await act(async () => {
      await result.current.handleIncomingTranscript('Usuário / Stakeholder', 'segunda fala');
    });

    const offlineNotices = showNotice.mock.calls.filter(
      ([type, text]) => type === 'info' && String(text).includes('IA offline')
    );
    expect(offlineNotices).toHaveLength(1);
  });
});

describe('useRecording: análise, importação e Whisper (E4.3 parte 3)', () => {
  it('analisar sem falas avisa e não chama a IA', async () => {
    setupProjectWithSession();
    const { result, showNotice } = renderRecording();

    await act(async () => {
      await result.current.handleAnalyzeSessionWithAI();
    });

    expect(analyzeMock).not.toHaveBeenCalled();
    expect(showNotice).toHaveBeenCalledWith('info', expect.stringContaining('Nenhuma fala registrada'));
  });

  it('analisar a sessão com falas mescla a análise e avisa o resultado', async () => {
    setupProjectWithSession();
    analyzeMock.mockResolvedValue({ ...cannedAnalysis });
    const { result, showNotice, rerender } = renderRecording();
    // Fala registrada direto no storage antes de analisar
    appendSegment(loadProject().id, loadSession().id, {
      id: 'seg-1',
      speaker: 'Usuário / Stakeholder',
      text: 'o sistema travou de novo',
      timestamp: '10:00',
      isFinal: true
    });
    rerender({ project: loadProject(), session: loadSession() });

    await act(async () => {
      await result.current.handleAnalyzeSessionWithAI();
    });

    expect(analyzeMock).toHaveBeenCalledTimes(1);
    expect(loadSession().liveQuestions.map(q => q.question)).toContain(
      'Quando foi a última vez que o sistema travou?'
    );
    expect(showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Análise concluída'));
    expect(result.current.isAnalyzingLive).toBe(false);
  });

  it('importar transcrição acrescenta as falas e analisa', async () => {
    setupProjectWithSession();
    analyzeMock.mockResolvedValue({ ...cannedAnalysis });
    const { result, showNotice } = renderRecording();

    await act(async () => {
      await result.current.handleImportTranscriptFile([
        { speaker: 'Usuário / Stakeholder', text: 'o sistema travou', timestamp: '10:00' },
        { speaker: 'Entrevistador (PM)', text: 'quando foi a última vez?', timestamp: '10:01' }
      ]);
    });

    expect(loadSession().rawTranscript).toHaveLength(2);
    expect(analyzeMock).toHaveBeenCalledTimes(1);
    expect(showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Importação concluída'));
    expect(result.current.isAnalyzingLive).toBe(false);
  });

  it('mudar o intervalo de atualização automática persiste o novo valor', () => {
    setupProjectWithSession();
    const { result } = renderRecording();

    act(() => result.current.handleChangeAutoUpdateInterval(5));

    expect(result.current.autoUpdateInterval).toBe(5);
  });

  it('Whisper sem chave da OpenAI avisa e abre as configurações', async () => {
    setupProjectWithSession();
    const { result, showNotice, openSettings } = renderRecording();
    const file = new File(['audio'], 'entrevista.webm', { type: 'audio/webm' });

    await act(async () => {
      await result.current.handleAudioWhisperUpload(file);
    });

    expect(showNotice).toHaveBeenCalledWith('error', expect.stringContaining('Chave da OpenAI não configurada'));
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(transcribeMock).not.toHaveBeenCalled();
    expect(result.current.isTranscribingAudio).toBe(false);
  });

  it('Whisper com chave transcreve, importa as falas e avisa', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-whisper');
    transcribeMock.mockResolvedValue({
      text: '',
      segments: [{ id: 0, start: 0, end: 8, text: 'o sistema travou' }]
    });
    inferTurnsMock.mockReturnValue([
      { speaker: 'Usuário / Stakeholder', text: 'o sistema travou', start: 0, end: 8 }
    ]);
    analyzeMock.mockResolvedValue({ ...emptyAnalysis });
    const { result, showNotice } = renderRecording();
    const file = new File(['audio'], 'entrevista.webm', { type: 'audio/webm' });

    await act(async () => {
      await result.current.handleAudioWhisperUpload(file);
    });

    expect(transcribeMock).toHaveBeenCalledTimes(1);
    expect(loadSession().rawTranscript).toHaveLength(1);
    expect(loadSession().rawTranscript[0].text).toBe('o sistema travou');
    expect(showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Transcrição Whisper concluída'));
    expect(result.current.isTranscribingAudio).toBe(false);
  });

  it('Whisper sem fala audível no arquivo avisa o erro', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-whisper');
    transcribeMock.mockResolvedValue({ text: '', segments: [] });
    const { result, showNotice } = renderRecording();
    const file = new File(['audio'], 'silencio.webm', { type: 'audio/webm' });

    await act(async () => {
      await result.current.handleAudioWhisperUpload(file);
    });

    expect(showNotice).toHaveBeenCalledWith('error', 'Nenhuma fala audível detectada neste arquivo de áudio.');
    expect(result.current.isTranscribingAudio).toBe(false);
  });
});

describe('useRecording: transcrição em tempo real (E12.5)', () => {
  it('microfone com chave usa o Realtime e não o fluxo normal', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-realtime');
    realtimeStartMock.mockResolvedValue(undefined);
    const { result } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(realtimeStartMock).toHaveBeenCalledTimes(1);
    expect(realtimeStartMock).toHaveBeenCalledWith(
      'sk-test-realtime',
      expect.objectContaining({
        prompt: expect.any(String),
        onTranscript: expect.any(Function),
        onStatus: expect.any(Function)
      })
    );
    expect(micMock).not.toHaveBeenCalled();
    expect(result.current.isRecording).toBe(true);
    expect(result.current.transcriptionMode).toBe('realtime');
  });

  it('falha ao abrir o Realtime cai para o fluxo normal e avisa', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-realtime');
    realtimeStartMock.mockRejectedValue(new Error('Chave de API da OpenAI inválida ou sem permissão.'));
    micMock.mockResolvedValue(true);
    const { result, showNotice } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(micMock).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(true);
    expect(result.current.transcriptionMode).toBe('standard');
    expect(showNotice).toHaveBeenCalledWith('info', expect.stringContaining('modo normal'));
  });

  it('microfone sem chave nem tenta o Realtime (nada muda)', async () => {
    setupProjectWithSession();
    micMock.mockResolvedValue(true);
    const { result } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(realtimeStartMock).not.toHaveBeenCalled();
    expect(micMock).toHaveBeenCalledTimes(1);
    expect(result.current.transcriptionMode).toBe('standard');
  });

  it('captura de aba com chave continua no fluxo normal (Realtime é só microfone)', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-realtime');
    tabMock.mockResolvedValue(true);
    const { result } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('tab');
    });

    expect(realtimeStartMock).not.toHaveBeenCalled();
    expect(tabMock).toHaveBeenCalledTimes(1);
    expect(result.current.transcriptionMode).toBe('standard');
  });

  it('navegador sem WebRTC usa o fluxo normal sem tentar o Realtime', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-realtime');
    realtimeSupportedMock.mockReturnValueOnce(false);
    micMock.mockResolvedValue(true);
    const { result } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    expect(realtimeStartMock).not.toHaveBeenCalled();
    expect(micMock).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(true);
  });

  it('erro do Realtime no meio da sessão cai para o fluxo normal sem parar a gravação', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-realtime');
    let realtimeStatusCb: AudioStatusCallback | null = null;
    realtimeStartMock.mockImplementation(async (_key, opts) => {
      realtimeStatusCb = opts?.onStatus ?? null;
    });
    micMock.mockResolvedValue(true);
    const { result, showNotice } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });
    expect(result.current.transcriptionMode).toBe('realtime');

    await act(async () => {
      realtimeStatusCb?.({ state: 'error', message: 'Conexão WebRTC com a OpenAI falhou.' });
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(realtimeStopMock).toHaveBeenCalledTimes(1);
    expect(micMock).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(true);
    expect(result.current.transcriptionMode).toBe('standard');
    expect(showNotice).toHaveBeenCalledWith('info', expect.stringContaining('modo normal'));
  });

  it('fala final do Realtime entra na sessão pelo mesmo fluxo do microfone', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-realtime');
    let realtimeTranscriptCb: ((text: string, isFinal: boolean) => void) | null = null;
    realtimeStartMock.mockImplementation(async (_key, opts) => {
      realtimeTranscriptCb = opts?.onTranscript ?? null;
    });
    const { result, refresh } = renderRecording();

    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    await act(async () => {
      realtimeTranscriptCb?.('o sistema trava todo dia de manhã', true);
    });

    expect(loadSession().rawTranscript).toHaveLength(1);
    expect(loadSession().rawTranscript[0].text).toBe('o sistema trava todo dia de manhã');
    expect(refresh).toHaveBeenCalled();
  });

  it('parar a gravação no modo Realtime para o serviço Realtime, não o áudio normal', async () => {
    setupProjectWithSession();
    storageService.setOpenAiApiKey('sk-test-realtime');
    realtimeStartMock.mockResolvedValue(undefined);
    const { result } = renderRecording();
    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    act(() => result.current.handleStopRecording());

    expect(realtimeStopMock).toHaveBeenCalledTimes(1);
    expect(stopMock).not.toHaveBeenCalled();
    expect(result.current.isRecording).toBe(false);
    expect(result.current.transcriptionMode).toBe(null);
  });

  it('parar a gravação no modo normal continua parando o áudio normal', async () => {
    setupProjectWithSession();
    micMock.mockResolvedValue(true);
    const { result } = renderRecording();
    await act(async () => {
      await result.current.handleStartRecording('mic');
    });

    act(() => result.current.handleStopRecording());

    expect(realtimeStopMock).not.toHaveBeenCalled();
    expect(stopMock).toHaveBeenCalledTimes(1);
    expect(result.current.isRecording).toBe(false);
  });
});
