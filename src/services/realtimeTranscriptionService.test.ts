import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  buildRealtimeSdpUrl,
  isRealtimeTranscriptionSupported,
  parseRealtimeTranscriptionEvent,
  realtimeTranscriptionService,
  RealtimeTranscriptionService,
  REALTIME_EVENTS_CHANNEL,
  type RealtimeTranscriptionDeps
} from './realtimeTranscriptionService';
import type { AudioStatus } from './audioService';

describe('parseRealtimeTranscriptionEvent (E12.5)', () => {
  it('delta vira trecho parcial (isFinal false)', () => {
    expect(
      parseRealtimeTranscriptionEvent({
        type: 'conversation.item.input_audio_transcription.delta',
        item_id: 'item_003',
        content_index: 0,
        delta: 'O sistema trava'
      })
    ).toEqual({ text: 'O sistema trava', isFinal: false });
  });

  it('completed vira trecho final (isFinal true)', () => {
    expect(
      parseRealtimeTranscriptionEvent({
        type: 'conversation.item.input_audio_transcription.completed',
        item_id: 'item_003',
        content_index: 0,
        transcript: 'O sistema trava toda manhã.'
      })
    ).toEqual({ text: 'O sistema trava toda manhã.', isFinal: true });
  });

  it('ignora eventos que não são de transcrição (session.created, error, speech_started)', () => {
    expect(parseRealtimeTranscriptionEvent({ type: 'session.created' })).toBeNull();
    expect(parseRealtimeTranscriptionEvent({ type: 'error', error: { message: 'x' } })).toBeNull();
    expect(parseRealtimeTranscriptionEvent({ type: 'input_audio_buffer.speech_started' })).toBeNull();
  });

  it('ignora evento malformado, sem texto ou com texto vazio', () => {
    expect(parseRealtimeTranscriptionEvent(null)).toBeNull();
    expect(parseRealtimeTranscriptionEvent('texto solto')).toBeNull();
    expect(parseRealtimeTranscriptionEvent({ type: 'conversation.item.input_audio_transcription.delta' })).toBeNull();
    expect(
      parseRealtimeTranscriptionEvent({
        type: 'conversation.item.input_audio_transcription.delta',
        delta: '   '
      })
    ).toBeNull();
    expect(
      parseRealtimeTranscriptionEvent({
        type: 'conversation.item.input_audio_transcription.completed',
        transcript: ''
      })
    ).toBeNull();
  });
});

describe('buildRealtimeSdpUrl (E12.5)', () => {
  it('aponta para o endpoint WebRTC do Realtime com o modelo da sessão', () => {
    expect(buildRealtimeSdpUrl('gpt-4o-transcribe')).toBe(
      'https://api.openai.com/v1/realtime?model=gpt-4o-transcribe'
    );
  });
});

describe('isRealtimeTranscriptionSupported (E12.5)', () => {
  it('é falso em jsdom (sem RTCPeerConnection)', () => {
    expect(isRealtimeTranscriptionSupported()).toBe(false);
  });

  it('é verdadeiro quando há RTCPeerConnection e getUserMedia', () => {
    vi.stubGlobal('RTCPeerConnection', class {});
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn() } });
    expect(isRealtimeTranscriptionSupported()).toBe(true);
  });

  it('é falso sem getUserMedia mesmo com RTCPeerConnection', () => {
    vi.stubGlobal('RTCPeerConnection', class {});
    vi.stubGlobal('navigator', { mediaDevices: {} });
    expect(isRealtimeTranscriptionSupported()).toBe(false);
  });
});

/** Canal de dados falso: close() não dispara onclose sozinho (o serviço destaca os handlers antes de fechar). */
class FakeDataChannel {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onopen: (() => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: (() => void) | null = null;
  send = vi.fn();
  close = vi.fn();
}

class FakePeerConnection {
  addTrack = vi.fn();
  createDataChannel = vi.fn((_label: string) => {
    this.channel = new FakeDataChannel();
    return this.channel;
  });
  createOffer = vi.fn(async () => ({ type: 'offer' as const, sdp: 'v=0 fake offer' }));
  setLocalDescription = vi.fn(async () => {
    this.localDescription = { type: 'offer', sdp: 'v=0 fake offer' };
  });
  setRemoteDescription = vi.fn(async () => undefined);
  close = vi.fn();
  localDescription: { type: string; sdp: string } | null = null;
  connectionState: RTCPeerConnectionState = 'new';
  onconnectionstatechange: (() => void) | null = null;
  channel: FakeDataChannel | null = null;
}

describe('RealtimeTranscriptionService (E12.5)', () => {
  const apiKey = 'sk-test-realtime';
  let track: { stop: ReturnType<typeof vi.fn> };
  let stream: MediaStream;
  let createSession: Mock<NonNullable<RealtimeTranscriptionDeps['createSession']>>;
  let getUserMedia: Mock<NonNullable<RealtimeTranscriptionDeps['getUserMedia']>>;
  let exchangeSdp: Mock<NonNullable<RealtimeTranscriptionDeps['exchangeSdp']>>;
  let createPeerConnection: Mock<NonNullable<RealtimeTranscriptionDeps['createPeerConnection']>>;
  let peerConnection: FakePeerConnection;
  let service: RealtimeTranscriptionService;

  beforeEach(() => {
    vi.unstubAllGlobals();
    track = { stop: vi.fn() };
    stream = { getTracks: () => [track as unknown as MediaStreamTrack] } as unknown as MediaStream;
    createSession = vi.fn(async () => ({
      sessionId: 'sess_rt_1',
      ephemeralToken: 'ek_live_ephemeral_token',
      model: 'gpt-4o-transcribe' as const
    }));
    getUserMedia = vi.fn(async () => stream);
    exchangeSdp = vi.fn(async () => 'v=0 fake answer');
    peerConnection = new FakePeerConnection();
    createPeerConnection = vi.fn(() => peerConnection as unknown as RTCPeerConnection);
    service = new RealtimeTranscriptionService({
      createSession,
      getUserMedia,
      createPeerConnection,
      exchangeSdp
    });
  });

  const startListening = async (overrides: { prompt?: string } = {}) => {
    const onTranscript = vi.fn();
    const onStatus = vi.fn();
    await service.start(apiKey, { prompt: overrides.prompt ?? 'Projeto Teste', onTranscript, onStatus });
    return { onTranscript, onStatus };
  };

  it('pede o token efêmero, abre o WebRTC com o microfone e troca o SDP com o token', async () => {
    const { onStatus } = await startListening();

    expect(createSession).toHaveBeenCalledWith(apiKey, { prompt: 'Projeto Teste', model: undefined });
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    expect(createPeerConnection).toHaveBeenCalledTimes(1);
    expect(peerConnection.addTrack).toHaveBeenCalledWith(track, stream);
    expect(peerConnection.createDataChannel).toHaveBeenCalledWith(REALTIME_EVENTS_CHANNEL);
    expect(peerConnection.createOffer).toHaveBeenCalledTimes(1);
    expect(peerConnection.setLocalDescription).toHaveBeenCalledTimes(1);
    expect(exchangeSdp).toHaveBeenCalledWith('ek_live_ephemeral_token', 'gpt-4o-transcribe', 'v=0 fake offer');
    expect(peerConnection.setRemoteDescription).toHaveBeenCalledWith({ type: 'answer', sdp: 'v=0 fake answer' });
    expect(service.getState()).toBe('listening');
    expect(onStatus).toHaveBeenCalledWith({ state: 'listening', message: expect.any(String) });
  });

  it('entrega delta como parcial e completed como final no mesmo formato do caminho atual', async () => {
    const { onTranscript } = await startListening();
    const channel = peerConnection.channel as FakeDataChannel;

    channel.onmessage?.({ data: JSON.stringify({ type: 'conversation.item.input_audio_transcription.delta', delta: 'o sistema' }) } as MessageEvent);
    channel.onmessage?.({ data: JSON.stringify({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'o sistema trava toda manhã.' }) } as MessageEvent);
    channel.onmessage?.({ data: JSON.stringify({ type: 'session.created' }) } as MessageEvent);
    channel.onmessage?.({ data: 'não-json' } as MessageEvent);

    expect(onTranscript).toHaveBeenCalledTimes(2);
    expect(onTranscript).toHaveBeenNthCalledWith(1, 'o sistema', false);
    expect(onTranscript).toHaveBeenNthCalledWith(2, 'o sistema trava toda manhã.', true);
  });

  it('evento de erro do servidor vira status de erro e limpa a conexão', async () => {
    const { onStatus } = await startListening();
    const channel = peerConnection.channel as FakeDataChannel;

    channel.onmessage?.(
      { data: JSON.stringify({ type: 'error', error: { message: 'token expirado' } }) } as MessageEvent
    );

    expect(service.getState()).toBe('error');
    expect(onStatus).toHaveBeenCalledWith({ state: 'error', message: expect.stringContaining('token expirado') });
    expect(peerConnection.close).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('falha no token não abre microfone nem peer connection', async () => {
    createSession.mockRejectedValueOnce(new Error('Chave de API da OpenAI inválida ou sem permissão.'));
    const onTranscript = vi.fn();
    const onStatus = vi.fn();

    await expect(service.start(apiKey, { onTranscript, onStatus })).rejects.toThrow('Chave de API');
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(createPeerConnection).not.toHaveBeenCalled();
    expect(service.getState()).toBe('error');
  });

  it('falha na troca de SDP limpa microfone e peer connection', async () => {
    exchangeSdp.mockRejectedValueOnce(new Error('Falha na negociação WebRTC com a OpenAI (HTTP 401).'));
    const onTranscript = vi.fn();
    const onStatus = vi.fn();

    await expect(service.start(apiKey, { onTranscript, onStatus })).rejects.toThrow('HTTP 401');
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(peerConnection.close).toHaveBeenCalledTimes(1);
    expect(service.getState()).toBe('error');
  });

  it('sem chave nem tenta abrir a sessão', async () => {
    await expect(service.start('', { onTranscript: vi.fn() })).rejects.toThrow('Chave da OpenAI');
    expect(createSession).not.toHaveBeenCalled();
  });

  it('sem WebRTC no ambiente, start rejeita com erro claro e sem vazar o microfone', async () => {
    const noWebRtc = new RealtimeTranscriptionService({ createSession, getUserMedia });
    await expect(noWebRtc.start(apiKey, { onTranscript: vi.fn() })).rejects.toThrow('não suportada');
    // O microfone chegou a ser aberto antes de descobrir a falta do WebRTC: precisa ser parado
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(noWebRtc.getState()).toBe('error');
  });

  it('stop() fecha canal, conexão e microfone e avisa que parou', async () => {
    const { onStatus } = await startListening();
    const channel = peerConnection.channel as FakeDataChannel;

    service.stop();

    expect(channel.close).toHaveBeenCalledTimes(1);
    expect(peerConnection.close).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(service.getState()).toBe('stopped');
    expect(onStatus).toHaveBeenCalledWith({ state: 'stopped', message: expect.any(String) });
  });

  it('stop() é idempotente e não avisa duas vezes', async () => {
    const { onStatus } = await startListening();
    service.stop();
    service.stop();
    const stoppedNotices = onStatus.mock.calls.filter(
      call => (call[0] as AudioStatus).state === 'stopped'
    );
    expect(stoppedNotices).toHaveLength(1);
    expect(peerConnection.close).toHaveBeenCalledTimes(1);
  });

  it('fechar o canal no meio da escuta vira erro (para o hook cair para o modo normal)', async () => {
    const { onStatus } = await startListening();
    const channel = peerConnection.channel as FakeDataChannel;

    channel.onclose?.();

    expect(service.getState()).toBe('error');
    expect(onStatus).toHaveBeenCalledWith({ state: 'error', message: expect.any(String) });
  });

  it('o singleton exportado é uma instância do serviço', () => {
    expect(realtimeTranscriptionService).toBeInstanceOf(RealtimeTranscriptionService);
    expect(realtimeTranscriptionService.getState()).toBe('idle');
  });
});
