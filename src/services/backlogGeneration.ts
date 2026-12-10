import { geminiService } from './geminiService';
import type { BacklogResponse } from './ai/types';
import { buildGenerationInput } from './generationInput';
import { planBacklogProposals } from './backlogProposals';
import type { Proposal } from './backlogProposals';
import type { BacklogData } from './backlogMerge';
import { storageService } from './storageService';
import { loadPendingReview } from '../state/pendingReviewStore';
import type { PendingReview } from '../state/pendingReviewStore';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';

export interface GeneratedProposals {
  proposals: Proposal[];
  /** Resposta bruta da IA (o botão usa para preencher o PRD quando ainda é rascunho vazio). */
  result: BacklogResponse;
  /** Backlog mais recente, lido depois da geração (o que o usuário editou durante ela não é pisado). */
  latestData: BacklogData;
}

/** Verdadeiro quando há algo para gerar a partir das reuniões: falas, dores ou JTBDs. */
export function hasGenerationInput(sessions: MeetingSession[]): boolean {
  return sessions.some(s => s.rawTranscript.length > 0 || s.painPoints.length > 0 || s.jtbds.length > 0);
}

/**
 * O caminho de geração do botão "Gerar propostas para o backlog", extraído para ser reusado pelo encerramento
 * automático (E8.4): monta a entrada a partir das reuniões, chama a IA e planeja as propostas item a item sobre o
 * backlog mais recente. Não grava nada: quem chama decide o que fazer com o pacote.
 */
export async function generateProposalsForSessions(
  project: DiscoveryProject,
  sessions: MeetingSession[]
): Promise<GeneratedProposals> {
  const input = buildGenerationInput(sessions);
  const result = await geminiService.generateFullBacklogAndPRD(
    project.name + ' - ' + project.description,
    input.transcript,
    input.painPoints,
    input.jtbds
  );
  const latest = storageService.getAllProjects().find(p => p.id === project.id) ?? project;
  const latestData: BacklogData = { okrs: latest.okrs, epics: latest.epics, prd: latest.prd };
  return { proposals: planBacklogProposals(latestData, result), result, latestData };
}

/**
 * Gera o pacote de propostas do encerramento de uma reunião (E8.4), pelo mesmo caminho do botão. Devolve null quando
 * não há pacote — e nunca lança erro, para a geração nunca falhar o encerramento:
 * - sessão vazia (sem falas, dores ou JTBDs): nada a propor;
 * - já existe um pacote pendente (o usuário gerou manualmente, ou um encerramento anterior): reusa o existente, sem
 *   chamar a IA e sem sobrescrever nem duplicar (o armazenamento guarda um só pacote, então um pacote de outro
 *   projeto também não é pisado);
 * - geração offline (sem chave de IA, ou falha da IA com chave): o gerador devolveria o backlog de exemplo fixo,
 *   que não é proposta da reunião — sem pacote;
 * - a IA não trouxe nada novo nem diferente: sem pacote vazio.
 * O pacote carrega o tipo da sessão, então a revisão mostra primeiro o que importa para aquela conversa (E7.4),
 * como no botão.
 */
export async function generateClosingReview(projectId: string, sessionId: string): Promise<PendingReview | null> {
  const project = storageService.getAllProjects().find(p => p.id === projectId);
  const session = project?.sessions.find(s => s.id === sessionId);
  if (!project || !session) return null;
  if (!hasGenerationInput([session])) return null;
  if (loadPendingReview()) return null;
  try {
    const { proposals, result } = await generateProposalsForSessions(project, [session]);
    if (result.source !== 'ai' || proposals.length === 0) return null;
    return { projectId, sessionId, type: session.type, source: 'ai', proposals };
  } catch {
    return null;
  }
}
