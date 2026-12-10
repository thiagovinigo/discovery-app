import type { JTBDItem, MeetingSession, PainPoint } from '../types/discovery';
import { contestedItemIds } from './guidedReviewService';

export interface GenerationInput {
  transcript: string;
  painPoints: PainPoint[];
  jtbds: JTBDItem[];
  sessionCount: number;
}

const linesOf = (session: MeetingSession): string => session.rawTranscript.map(t => `${t.speaker}: ${t.text}`).join('\n');

/** Mantém o primeiro de cada item, comparando sem diferenciar maiúsculas. */
function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter(item => {
    const k = key(item).trim().toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Monta o que a IA recebe para gerar o backlog a partir de uma ou mais reuniões. Com uma sessão, a transcrição é só as
 * falas; com várias, cada trecho vem sob o título da reunião de onde saiu. Dores e JTBDs repetidos entre as reuniões
 * entram uma vez só. Dores e JTBDs que o PO contestou na revisão guiada (Fase 2) não entram: contestar é dizer que
 * o item foi mal entendido, então gerar proposta dele de novo seria repropor o que já foi recusado.
 */
export function buildGenerationInput(sessions: MeetingSession[]): GenerationInput {
  const withSpeech = sessions.filter(s => s.rawTranscript.length > 0);
  const transcript =
    sessions.length === 1
      ? linesOf(sessions[0])
      : withSpeech.map(s => `### Reunião: ${s.title} (${s.date})\n${linesOf(s)}`).join('\n\n');

  const contestedPains = new Set(sessions.flatMap(s => [...contestedItemIds(s, 'pain')]));
  const contestedJtbds = new Set(sessions.flatMap(s => [...contestedItemIds(s, 'jtbd')]));

  return {
    transcript,
    painPoints: uniqueBy(sessions.flatMap(s => s.painPoints).filter(p => !contestedPains.has(p.id)), p => p.description),
    jtbds: uniqueBy(sessions.flatMap(s => s.jtbds).filter(j => !contestedJtbds.has(j.id)), j => j.job),
    sessionCount: sessions.length
  };
}
