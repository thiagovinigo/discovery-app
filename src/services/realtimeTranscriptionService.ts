// Transcrição em fluxo via OpenAI Realtime por WebRTC (E12.5).
// O token efêmero vem de `createRealtimeTranscriptionSession` (a chave do usuário
// nunca sai do navegador); o áudio do microfone vai direto para a OpenAI pela
// RTCPeerConnection e os trechos transcritos chegam pelo canal de dados `oai-events`
// nos eventos `conversation.item.input_audio_transcription.delta` (parcial) e
// `.completed` (final). Os callbacks são os mesmos do caminho atual de gravação
// (`onTranscript(text, isFinal)` + `onStatus`), para reutilizar o fluxo existente.
// Sem WebRTC no navegador, sem chave ou em qualquer falha, `start()` rejeita e o
// chamador cai para o fluxo normal de gravação (Web Speech) — nada quebra.
import { createRealtimeTranscriptionSession, type RealtimeTranscriptionSessionInfo } from './openAiClient';
import type { AudioStatusCallback, TranscriptCallback } from './audioService';

export const REALTIME_TRANSCRIPTION_MODEL = 'gpt-4o-transcribe';
export const REALTIME_EVENTS_CHANNEL = 'oai-events';

/** URL do handshake WebRTC do Realtime (oferta SDP vai no corpo, resposta SDP volta no corpo). */
export function buildRealtimeSdpUrl(model: string): string {
  return `https://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`;
}

export interface RealtimeTranscriptEvent {
  text: string;
  isFinal: boolean;
}

/**
 * Extrai o trecho transcrito de um evento do servidor Realtime (função pura).
 * Delta é parcial; completed é o turno final. Qualquer outro evento ou payload
 * malformado/vazio devolve null (o chamador ignora).
 */
export function parseRealtimeTranscriptionEvent(event: unknown): RealtimeTranscriptEvent | null {
  if (!event || typeof event !== 'object') return null;
  const type = (event as { type?: unknown }).type;
  if (type === 'conversation.item.input_audio_transcription.delta') {
    const delta = (event as { delta?: unknown }).delta;
    if (typeof delta !== 'string' || !delta.trim()) return null;
    return { text: delta, isFinal: false };
  }
  if (type === 'conversation.item.input_audio_transcription.completed') {
    const transcript = (event as { transcript?: unknown }).transcript;
    if (typeof transcript !== 'string' || !transcript.trim()) return null;
    return { text: transcript, isFinal: true };
  }
  return null;
}

/** WebRTC + microfone disponíveis neste navegador (jsdom e navegadores antigos devolvem false). */
export function isRealtimeTranscriptionSupported(): boolean {
  return (
    typeof RTCPeerConnection !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export type RealtimeState = 'idle' | 'requesting-token' | 'connecting' | 'listening' | 'error' | 'stopped';

export interface RealtimeTranscriptionOptions {
  /** Vocabulário do projeto e da sessão (mesmo prompt usado no Whisper). */
  prompt?: string;
  model?: 'gpt-4o-transcribe' | 'gpt-4o-mini-transcribe';
  onTranscript: TranscriptCallback;
  onStatus?: AudioStatusCallback;
}

export interface RealtimeTranscriptionDeps {
  createSession?: (
    apiKey: string,
    options?: { prompt?: string; model?: 'gpt-4o-transcribe' | 'gpt-4o-mini-transcribe' }
  ) => Promise<RealtimeTranscriptionSessionInfo>;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  createPeerConnection?: () => RTCPeerConnection;
  exchangeSdp?: (ephemeralToken: string, model: string, offerSdp: string) => Promise<string>;
}

async function defaultExchangeSdp(ephemeralToken: string, model: string, offerSdp: string): Promise<string> {
  const response = await fetch(buildRealtimeSdpUrl(model), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ephemeralToken}`,
      'Content-Type': 'application/sdp'
    },
    body: offerSdp
  });
  if (!response.ok) {
    throw new Error(`Falha na negociação WebRTC com a OpenAI (HTTP ${response.status}).`);
  }
  return response.text();
}

export class RealtimeTranscriptionService {
  private state: RealtimeState = 'idle';
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private mediaStream: MediaStream | null = null;
  private onTranscript: TranscriptCallback | null = null;
  private onStatus: AudioStatusCallback | null = null;

  constructor(private deps: RealtimeTranscriptionDeps = {}) {}

  getState(): RealtimeState {
    return this.state;
  }

  /**
   * Inicia a sessão Realtime. Resolve quando o handshake WebRTC termina e a escuta
   * está ativa; rejeita em qualquer falha (token, microfone, WebRTC, SDP) já com
   * tudo limpo, para o chamador cair para o fluxo normal. Falhas depois de ouvir
   * (erro do servidor, canal fechado, conexão perdida) chegam via `onStatus`
   * (`state: 'error'`) e também limpam tudo.
   */
  async start(apiKey: string, options: RealtimeTranscriptionOptions): Promise<void> {
    if (!apiKey?.trim()) {
      throw new Error('Chave da OpenAI não configurada para a transcrição em tempo real.');
    }
    // Recomeço limpo se já havia uma sessão (o stop() normal já limpa, isto é só defesa).
    this.cleanup();
    this.onTranscript = options.onTranscript;
    this.onStatus = options.onStatus ?? null;

    try {
      this.state = 'requesting-token';
      const createSession = this.deps.createSession ?? createRealtimeTranscriptionSession;
      const session = await createSession(apiKey, { prompt: options.prompt, model: options.model });

      this.state = 'connecting';
      const getUserMedia =
        this.deps.getUserMedia ??
        ((constraints: MediaStreamConstraints) => {
          if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
            throw new Error('Microfone indisponível neste navegador.');
          }
          return navigator.mediaDevices.getUserMedia(constraints);
        });
      this.mediaStream = await getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });

      const createPeerConnection =
        this.deps.createPeerConnection ??
        (() => {
          if (typeof RTCPeerConnection === 'undefined') {
            throw new Error('Transcrição em tempo real não suportada neste navegador (WebRTC indisponível).');
          }
          return new RTCPeerConnection();
        });
      const pc = createPeerConnection();
      this.peerConnection = pc;
      this.mediaStream.getTracks().forEach(track => pc.addTrack(track, this.mediaStream as MediaStream));

      const channel = pc.createDataChannel(REALTIME_EVENTS_CHANNEL);
      this.dataChannel = channel;
      channel.onmessage = event => this.handleDataChannelMessage(event);
      channel.onerror = () => this.fail('Erro no canal de eventos da transcrição em tempo real.');
      channel.onclose = () => {
        if (this.state === 'listening') {
          this.fail('Canal de eventos da transcrição em tempo real fechado.');
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' && this.state === 'listening') {
          this.fail('Conexão WebRTC com a OpenAI falhou.');
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const offerSdp = pc.localDescription?.sdp ?? offer.sdp ?? '';
      if (!offerSdp) {
        throw new Error('Não foi possível criar a oferta WebRTC para a transcrição em tempo real.');
      }
      const exchangeSdp = this.deps.exchangeSdp ?? defaultExchangeSdp;
      const answerSdp = await exchangeSdp(session.ephemeralToken, session.model, offerSdp);
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

      this.state = 'listening';
      this.onStatus?.({ state: 'listening', message: 'Transcrição em tempo real ativa.' });
    } catch (e) {
      this.cleanup();
      this.state = 'error';
      throw e instanceof Error ? e : new Error('Falha ao iniciar a transcrição em tempo real.');
    }
  }

  /** Para a sessão e limpa tudo (canal, conexão, trilhas do microfone). Idempotente. */
  stop(): void {
    const wasRunning =
      this.state === 'listening' || this.state === 'connecting' || this.state === 'requesting-token';
    this.cleanup();
    this.state = 'stopped';
    if (wasRunning) {
      this.onStatus?.({ state: 'stopped', message: 'Transcrição em tempo real parada.' });
    }
    this.onTranscript = null;
    this.onStatus = null;
  }

  private handleDataChannelMessage(event: MessageEvent): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(typeof event.data === 'string' ? event.data : '');
    } catch {
      return;
    }
    if (parsed && typeof parsed === 'object' && (parsed as { type?: unknown }).type === 'error') {
      const message = (parsed as { error?: { message?: unknown } }).error?.message;
      this.fail(
        typeof message === 'string' && message.trim()
          ? `OpenAI Realtime: ${message}`
          : 'Erro da OpenAI Realtime.'
      );
      return;
    }
    const transcript = parseRealtimeTranscriptionEvent(parsed);
    if (transcript) {
      this.onTranscript?.(transcript.text, transcript.isFinal);
    }
  }

  private fail(message: string): void {
    if (this.state !== 'listening' && this.state !== 'connecting') return;
    this.cleanup();
    this.state = 'error';
    this.onStatus?.({ state: 'error', message });
  }

  private cleanup(): void {
    // Destaca os handlers antes de fechar: fechar dispara onclose, que não pode
    // reentrar em fail() no meio da limpeza.
    const channel = this.dataChannel;
    this.dataChannel = null;
    if (channel) {
      channel.onmessage = null;
      channel.onerror = null;
      channel.onclose = null;
      try {
        channel.close();
      } catch {
        /* já fechado */
      }
    }
    const pc = this.peerConnection;
    this.peerConnection = null;
    if (pc) {
      pc.onconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        /* já fechado */
      }
    }
    const stream = this.mediaStream;
    this.mediaStream = null;
    stream?.getTracks().forEach(track => {
      try {
        track.stop();
      } catch {
        /* já parado */
      }
    });
  }
}

export const realtimeTranscriptionService = new RealtimeTranscriptionService();
