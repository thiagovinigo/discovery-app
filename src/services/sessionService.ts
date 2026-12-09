import { storageService } from './storageService';
import { newId } from './ids';
import type { AnalysisResponse } from './geminiService';
import { syncJourney } from './journeyService';
import { withMinutes } from './minutesService';
import { syncMindMap } from './mindMapService';
import { suggestFollowUps } from './interviewQuestionService';
import { syncStoryMap } from './storyMapService';
import { suggestFocusQuestions, suggestTopicQuestions } from './topicService';
import type { DiscoveryProject, MeetingSession, TranscriptSegment } from '../types/discovery';

const STORAGE_KEY_LIVE_AUTO_INTERVAL = 'discovery_done_live_auto_interval_v1';

/** Lê o intervalo (a cada N falas) configurado para atualizar os painéis e acionar a IA na sala ao vivo. Padrão: 2. */
export function getLiveAutoInterval(): number {
  const raw = Number(localStorage.getItem(STORAGE_KEY_LIVE_AUTO_INTERVAL));
  if (!Number.isFinite(raw) || raw < 1) return 2;
  return Math.min(10, Math.round(raw));
}

/** Salva o intervalo (a cada N falas) de atualização automática da sala ao vivo. */
export function setLiveAutoInterval(interval: number): void {
  const clamped = Math.max(1, Math.min(10, Math.round(interval || 2)));
  localStorage.setItem(STORAGE_KEY_LIVE_AUTO_INTERVAL, String(clamped));
}

/**
 * Decide se a chegada da N-ésima fala deve disparar a atualização automática dos painéis e da IA.
 * Com `paused = true` (Modo Bate-Papo), nunca dispara.
 */
export function shouldAutoUpdateLiveRoom(
  transcriptCount: number,
  interval: number = getLiveAutoInterval(),
  paused = false
): boolean {
  if (paused || interval <= 0 || transcriptCount <= 0) return false;
  return transcriptCount % interval === 0;
}

/**
 * Atualiza uma sessão lendo sempre o estado mais recente do storage. Assim, callbacks de longa
 * duração (captura de áudio, resposta da IA) nunca gravam em cima de uma cópia desatualizada.
 * Devolve `undefined` se o projeto ou a sessão não existirem.
 */
function updateSession(
  projectId: string,
  sessionId: string,
  update: (session: MeetingSession, project: DiscoveryProject) => MeetingSession
): DiscoveryProject | undefined {
  const project = storageService.getAllProjects().find(p => p.id === projectId);
  if (!project || !project.sessions.some(s => s.id === sessionId)) return undefined;
  return storageService.updateProject(projectId, p => ({
    ...p,
    sessions: p.sessions.map(s => (s.id === sessionId ? update(s, p) : s))
  }));
}

const normalize = (text: string): string => text.toLowerCase().trim();

/** A fala do entrevistado leva o id de quem a sala marcou como "falando agora", se houver. */
function withSpeaker(segment: TranscriptSegment, session: MeetingSession): TranscriptSegment {
  const isInterviewee = segment.speaker === 'Usuário / Stakeholder';
  if (!isInterviewee || !session.currentSpeakerId || segment.speakerStakeholderId) return segment;
  return { ...segment, speakerStakeholderId: session.currentSpeakerId };
}

/** Sincroniza perguntas (aprofundamento e tópicos), mapa mental, jornada e story map com regras locais, sem IA. */
export function syncLivePanels(session: MeetingSession, project: DiscoveryProject): MeetingSession {
  const withQuestions: MeetingSession = {
    ...session,
    liveQuestions: [...suggestFollowUps(session), ...suggestTopicQuestions(session), ...session.liveQuestions]
  };
  const stakeholders = project.stakeholders ?? [];
  return syncStoryMap(syncJourney(syncMindMap(withQuestions, project.name, stakeholders), stakeholders));
}

/** Mescla o resultado de uma análise ao vivo na sessão, ignorando itens repetidos. */
function mergeAnalysis(session: MeetingSession, project: DiscoveryProject, analysis: AnalysisResponse): MeetingSession {
  const mindMapNodes = [...session.mindMapNodes];
  for (const node of analysis.newMindMapNodes) {
    if (mindMapNodes.some(n => normalize(n.label) === normalize(node.label))) continue;
    mindMapNodes.push(node);
  }

  const userFlowSteps = [...session.userFlowSteps];
  for (const step of analysis.newUserFlowSteps) {
    if (userFlowSteps.some(s => normalize(s.title) === normalize(step.title))) continue;
    userFlowSteps.push({ ...step, stepNumber: userFlowSteps.length + 1 });
  }

  const knownQuestions = new Set(session.liveQuestions.map(q => normalize(q.question)));
  const freshQuestions = analysis.newQuestions.filter(q => !knownQuestions.has(normalize(q.question)));

  const knownPains = new Set(session.painPoints.map(p => normalize(p.description)));
  const freshPains = analysis.newPainPoints.filter(p => !knownPains.has(normalize(p.description)));

  const knownJobs = new Set(session.jtbds.map(j => normalize(j.job)));
  const freshJobs = analysis.newJtbds.filter(j => !knownJobs.has(normalize(j.job)));

  const merged: MeetingSession = {
    ...session,
    liveQuestions: [...freshQuestions, ...session.liveQuestions],
    painPoints: [...session.painPoints, ...freshPains],
    jtbds: [...session.jtbds, ...freshJobs],
    mindMapNodes,
    userFlowSteps
  };
  return syncLivePanels(merged, project);
}

/** Chave de uma decisão no Decision Log, para não registrar a mesma decisão duas vezes ao encerrar de novo. */
const decisionKey = (decision: string, date: string): string =>
  `${date}::${decision.toLowerCase().replace(/\s+/g, ' ').trim()}`;

/**
 * Encerra a reunião: refaz mapa, jornada e story map com tudo o que foi dito e gera a ata. Não chama IA e não apaga
 * nada. A saída própria de cada tipo (E7.4): discovery mantém dores, JTBDs e mapa mental; alinhamento leva as
 * decisões da ata para o Decision Log (ata e ações combinadas já estão na ata); refinamento não cria backlog direto —
 * as histórias e os critérios entram pela revisão de propostas ("Gerar propostas para o backlog").
 */
export function closeMeeting(projectId: string, sessionId: string): DiscoveryProject | undefined {
  const project = storageService.getAllProjects().find(p => p.id === projectId);
  const session = project?.sessions.find(s => s.id === sessionId);
  if (!project || !session) return undefined;

  const stakeholders = project.stakeholders ?? [];
  const closed = withMinutes(syncStoryMap(syncJourney(syncMindMap(session, project.name, stakeholders), stakeholders)), stakeholders);

  let decisionLog = project.decisionLog;
  if ((session.type ?? 'discovery') === 'alignment' && closed.minutes) {
    const seen = new Set(decisionLog.map(d => decisionKey(d.decision, d.date)));
    const fresh = closed.minutes.decisions
      .filter(d => !seen.has(decisionKey(d.text, session.date)))
      .map(d => ({
        id: newId('dec'),
        date: session.date,
        decision: d.text,
        context: `Ata da reunião "${session.title}"`,
        driver: d.speaker,
        consequences: `Decisão registrada na ata de ${session.date}; ações combinadas na ata: ${closed.minutes!.actionItems.length}.`,
        status: 'approved' as const
      }));
    if (fresh.length > 0) decisionLog = [...decisionLog, ...fresh];
  }

  return storageService.updateProject(projectId, p => ({
    ...p,
    decisionLog,
    sessions: p.sessions.map(s => (s.id === sessionId ? closed : s))
  }));
}

/** Atualiza todos os painéis ao vivo (perguntas, mapa mental, jornada e story map) usando regras locais, sem IA. */
export function refreshLivePanels(projectId: string, sessionId: string): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, (s, p) => syncLivePanels(s, p));
}

/** Refaz a jornada e o story map com o que a conversa tem agora, sem chamar IA. */
export function refreshJourney(projectId: string, sessionId: string): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, (s, p) => syncStoryMap(syncJourney(s, p.stakeholders ?? [])));
}

/** Refaz o story map a partir da jornada, dores e JTBDs atuais da sessão, sem chamar IA. */
export function refreshStoryMap(projectId: string, sessionId: string): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, s => syncStoryMap(s));
}

/** Refaz o mapa mental com o que a sessão tem agora (transcrição, dores, JTBDs), sem chamar IA. */
export function refreshMindMap(projectId: string, sessionId: string): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, (s, p) => syncMindMap(s, p.name, p.stakeholders ?? []));
}

/** Edições do usuário no mapa: renomear, acrescentar e apagar nós. Valem mesmo quando a análise refaz o mapa. */
export function editMindMap(
  projectId: string,
  sessionId: string,
  edit: (session: MeetingSession) => MeetingSession
): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, s => edit(s));
}

/** Salva o foco da sessão (E7.3): "o que queremos resolver agora". Vazio limpa o foco; nunca inventa texto. */
export function setSessionFocus(projectId: string, sessionId: string, focus: string): DiscoveryProject | undefined {
  const trimmed = focus.trim();
  return updateSession(projectId, sessionId, s => ({ ...s, focus: trimmed || undefined }));
}

/**
 * Propõe as perguntas do foco atual (E7.3): entram no topo da lista, sem apagar as anteriores e sem duplicar
 * as que já estão lá. Mudar o foco propõe perguntas novas. Sem foco, não acrescenta nada.
 */
export function proposeFocusQuestions(projectId: string, sessionId: string): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, s => {
    const fresh = suggestFocusQuestions(s);
    if (fresh.length === 0) return s;
    return { ...s, liveQuestions: [...fresh, ...s.liveQuestions] };
  });
}

/**
 * Projeto ativo e a sessão em andamento dele, lidos do storage. Quando nenhuma sessão está marcada como ativa,
 * vale a primeira. Devolve `null` se não há projeto ou se o projeto ainda não tem sessões.
 */
export function getActiveSessionContext(): { project: DiscoveryProject; session: MeetingSession } | null {
  const project = storageService.getActiveProject();
  if (!project) return null;
  const session = project.sessions.find(s => s.id === project.activeSessionId) || project.sessions[0];
  return session ? { project, session } : null;
}

/** Acrescenta várias falas, em ordem, ao fim da transcrição da sessão e persiste. */
export function appendSegments(
  projectId: string,
  sessionId: string,
  segments: TranscriptSegment[]
): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, s => ({
    ...s,
    rawTranscript: [...s.rawTranscript, ...segments.map(seg => withSpeaker(seg, s))]
  }));
}

/** Acrescenta uma fala ao fim da transcrição da sessão e persiste. */
export function appendSegment(
  projectId: string,
  sessionId: string,
  segment: TranscriptSegment
): DiscoveryProject | undefined {
  return appendSegments(projectId, sessionId, [segment]);
}

/**
 * Registra uma fala recebida ao vivo e, quando atingir o intervalo configurado (`autoInterval`, padrão lido do storage)
 * e não estiver pausado (`paused = false`), sincroniza imediatamente tópicos/perguntas, mapa mental, jornada e story map.
 */
export function recordIncomingSegment(
  projectId: string,
  sessionId: string,
  segment: TranscriptSegment,
  options: { autoInterval?: number; paused?: boolean } = {}
): { project: DiscoveryProject | undefined; triggeredAutoUpdate: boolean } {
  const interval = options.autoInterval ?? getLiveAutoInterval();
  const paused = options.paused ?? false;
  let triggeredAutoUpdate = false;

  const project = updateSession(projectId, sessionId, (s, p) => {
    const withNewSeg: MeetingSession = {
      ...s,
      rawTranscript: [...s.rawTranscript, withSpeaker(segment, s)]
    };
    if (shouldAutoUpdateLiveRoom(withNewSeg.rawTranscript.length, interval, paused)) {
      triggeredAutoUpdate = true;
      return syncLivePanels(withNewSeg, p);
    }
    return withNewSeg;
  });

  return { project, triggeredAutoUpdate };
}

/** Marca uma pergunta do prompter como já feita. */
export function markQuestionAsked(
  projectId: string,
  sessionId: string,
  questionId: string
): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, s => ({
    ...s,
    liveQuestions: s.liveQuestions.map(q => (q.id === questionId ? { ...q, asked: true } : q))
  }));
}

/** Aplica o resultado de uma análise ao vivo sem tocar na transcrição, que pode ter crescido enquanto a IA respondia. */
export function applyLiveAnalysis(
  projectId: string,
  sessionId: string,
  analysis: AnalysisResponse
): DiscoveryProject | undefined {
  return updateSession(projectId, sessionId, (s, p) => mergeAnalysis(s, p, analysis));
}
