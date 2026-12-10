import { callAI, parseJsonLoose } from './aiClient';
import { newId } from './ids';
import { logChange, stampOrigin } from './backlogItemService';
import { storageService } from './storageService';
import type {
  AcceptanceCriteria,
  DiscoveryProject,
  Epic,
  JTBDItem,
  PainPoint,
  StoryRefinement,
  StoryStatus,
  UserStory
} from '../types/discovery';

/** Rótulos das colunas do kanban — os mesmos status de task que o app já usa. */
export const STORY_STATUS_LABELS: Record<StoryStatus, string> = {
  todo: 'A fazer',
  in_progress: 'Em andamento',
  done: 'Concluído'
};

/** Ordem das colunas do kanban. */
export const STORY_STATUS_ORDER: StoryStatus[] = ['todo', 'in_progress', 'done'];

const clip = (text: string, max: number): string => {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
};

const norm = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const isFilled = (value?: string): boolean => !!value && value.trim() !== '';

const wordsOf = (text: string): Set<string> =>
  new Set(norm(text).split(' ').filter(word => word.length >= 4));

/**
 * Dois textos falam do mesmo assunto quando um contém o outro ou quando metade das palavras
 * relevantes de um aparece no outro. Só serve para ligar a história às dores/JTBDs da sessão —
 * nunca para inventar conteúdo novo.
 */
function overlaps(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na.includes(nb) || nb.includes(na)) return true;
  const wa = wordsOf(a);
  const wb = wordsOf(b);
  if (wa.size === 0 || wb.size === 0) return false;
  let shared = 0;
  for (const word of wa) if (wb.has(word)) shared++;
  return shared / Math.min(wa.size, wb.size) >= 0.5;
}

/**
 * Status da história no kanban, derivado das tasks — a história não tem campo próprio de status,
 * então não há segunda fonte de verdade: sem tasks fica "A fazer"; todas concluídas, "Concluído";
 * qualquer progresso, "Em andamento".
 */
export function deriveStoryStatus(story: UserStory): StoryStatus {
  const tasks = story.tasks ?? [];
  if (tasks.length === 0) return 'todo';
  if (tasks.every(t => t.status === 'done')) return 'done';
  if (tasks.some(t => t.status === 'in_progress' || t.status === 'done')) return 'in_progress';
  return 'todo';
}

export interface RefinementInputs {
  pains: PainPoint[];
  jtbds: JTBDItem[];
}

/** Dores e JTBDs das sessões do projeto que falam do mesmo assunto da história. */
export function collectStoryInputs(story: UserStory, project?: DiscoveryProject): RefinementInputs {
  if (!project) return { pains: [], jtbds: [] };
  const storyText = [story.title, story.asA, story.iWantTo, story.soThat, story.evidenceQuote?.text ?? ''].join(' ');
  const sessions = project.sessions ?? [];
  const pains = sessions
    .flatMap(s => s.painPoints ?? [])
    .filter(p => overlaps(p.description, storyText) || (p.quote ? overlaps(p.quote, storyText) : false));
  const jtbds = sessions
    .flatMap(s => s.jtbds ?? [])
    .filter(j => overlaps(j.job, storyText) || overlaps(j.outcome, storyText));
  return { pains, jtbds };
}

const criteriaKey = (c: AcceptanceCriteria): string => norm([c.scenario, c.given, c.when, c.then].join('|'));

/**
 * Um critério completo (Dado/Quando/Então preenchidos) vira um cenário de teste mecânico:
 * "Validar <cenário>: dado que …, quando …, então …". Critério incompleto não gera cenário —
 * completar o passo seria inventar o comportamento esperado.
 */
function testScenariosFromCriteria(criteria: AcceptanceCriteria[]): string[] {
  return criteria
    .filter(c => isFilled(c.given) && isFilled(c.when) && isFilled(c.then))
    .map(c => `Validar "${c.scenario}": dado que ${c.given}, quando ${c.when}, então ${c.then}.`);
}

/** Critério derivado de uma dor real, no mesmo padrão do gerador offline (`offlineBacklog.ts`). */
function painCriterion(pain: PainPoint): AcceptanceCriteria {
  return {
    id: newId('ac-ref'),
    scenario: `Dor resolvida — ${clip(pain.description, 48)}`,
    given: `que a dor foi relatada na reunião: "${clip(pain.quote ?? pain.description, 100)}"`,
    when: 'a solução é entregue',
    then: 'a dor não se repete'
  };
}

/**
 * Refinamento por regras locais, a partir dos dados reais da história: os 3Ws são os campos crus
 * (`asA`/`iWantTo`/`soThat`), os critérios são os que já existem mais um por dor relacionada da
 * sessão, e os cenários de teste derivam dos critérios completos. Campo sem dado real fica vazio —
 * nunca inventado (lição do top 5 #1).
 */
export function refineStoryLocal(story: UserStory, project?: DiscoveryProject): StoryRefinement {
  const { pains } = collectStoryInputs(story, project);
  const criteria: AcceptanceCriteria[] = [...story.acceptanceCriteria];
  for (const pain of pains) {
    const derived = painCriterion(pain);
    if (criteria.some(c => norm(c.scenario) === norm(derived.scenario))) continue;
    criteria.push(derived);
  }
  return {
    threeWs: { who: story.asA.trim(), what: story.iWantTo.trim(), why: story.soThat.trim() },
    acceptanceCriteria: criteria,
    testScenarios: testScenariosFromCriteria(criteria),
    source: 'local',
    refinedAt: new Date().toISOString(),
    evidenceQuote: story.evidenceQuote?.text ? clip(story.evidenceQuote.text, 200) : undefined
  };
}

/** O refinamento não produziu nada aplicável: sem 3Ws, sem critérios e sem cenários. */
export function isRefinementEmpty(refinement: StoryRefinement): boolean {
  const { who, what, why } = refinement.threeWs;
  return !isFilled(who) && !isFilled(what) && !isFilled(why) && refinement.acceptanceCriteria.length === 0 && refinement.testScenarios.length === 0;
}

export interface RefineStoryResult {
  refinement: StoryRefinement;
  /** A IA foi tentada (havia chave configurada). */
  aiAttempted: boolean;
  /** A IA foi tentada e falhou: o refinamento veio das regras locais. */
  aiFailed: boolean;
}

const REFINEMENT_SYSTEM_PROMPT =
  'Você refina histórias de usuário para um Product Owner. Use SOMENTE os dados da história, ' +
  'da evidência e das dores/jobs informados. Campo sem dado real fica vazio (string vazia): nunca ' +
  'invente persona, números, prazos ou cenários, e nunca preencha com exemplo. Devolva só JSON.';

function buildRefinementPrompt(story: UserStory, project?: DiscoveryProject): string {
  const { pains, jtbds } = collectStoryInputs(story, project);
  const lines = [
    `História: ${story.title}`,
    `Como: ${story.asA || '(não informado)'}`,
    `Eu quero: ${story.iWantTo || '(não informado)'}`,
    `Para que: ${story.soThat || '(não informado)'}`,
    ''
  ];
  if (story.evidenceQuote) {
    lines.push(`Evidência da entrevista (${story.evidenceQuote.speaker}): "${story.evidenceQuote.text}"`, '');
  }
  if (story.acceptanceCriteria.length > 0) {
    lines.push('Critérios de aceite atuais:');
    for (const c of story.acceptanceCriteria) {
      lines.push(`- Cenário: ${c.scenario} | Dado: ${c.given} | Quando: ${c.when} | Então: ${c.then}`);
    }
    lines.push('');
  }
  if (pains.length > 0) {
    lines.push('Dores relacionadas da reunião:');
    for (const p of pains) lines.push(`- ${p.description}${p.quote ? ` (fala: "${p.quote}")` : ''}`);
    lines.push('');
  }
  if (jtbds.length > 0) {
    lines.push('Jobs relacionados da reunião:');
    for (const j of jtbds) lines.push(`- Quando ${j.context}, eu quero ${j.job}, para que ${j.outcome}`);
    lines.push('');
  }
  lines.push(
    'Refine a história e devolva JSON: {"threeWs": {"who": "", "what": "", "why": ""}, ' +
      '"acceptanceCriteria": [{"scenario": "", "given": "", "when": "", "then": ""}], "testScenarios": [""]}. ' +
      'Mantenha e melhore os critérios atuais quando fizer sentido; só acrescente o que deriva dos dados acima.'
  );
  return lines.join('\n');
}

const asText = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

interface AiRefinementJson {
  threeWs?: { who?: unknown; what?: unknown; why?: unknown };
  acceptanceCriteria?: unknown;
  testScenarios?: unknown;
}

/**
 * Valida a resposta da IA: só entram strings reais; critério sem nenhum campo preenchido é
 * descartado; no máximo 10 critérios e 10 cenários. JSON inválido ou sem `threeWs` devolve `null`
 * e o chamador cai para as regras locais.
 */
function sanitizeAiRefinement(parsed: unknown, story: UserStory): StoryRefinement | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const raw = parsed as AiRefinementJson;
  if (!raw.threeWs || typeof raw.threeWs !== 'object') return null;
  const acceptanceCriteria: AcceptanceCriteria[] = (Array.isArray(raw.acceptanceCriteria) ? raw.acceptanceCriteria : [])
    .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
    .map(c => ({ scenario: asText(c.scenario), given: asText(c.given), when: asText(c.when), then: asText(c.then) }))
    .filter(c => c.scenario || c.given || c.when || c.then)
    .slice(0, 10)
    .map(c => ({ id: newId('ac-ref'), ...c }));
  const testScenarios = (Array.isArray(raw.testScenarios) ? raw.testScenarios : [])
    .map(asText)
    .filter(Boolean)
    .slice(0, 10);
  return {
    threeWs: { who: asText(raw.threeWs.who), what: asText(raw.threeWs.what), why: asText(raw.threeWs.why) },
    acceptanceCriteria,
    testScenarios,
    source: 'ai',
    refinedAt: new Date().toISOString(),
    evidenceQuote: story.evidenceQuote?.text ? clip(story.evidenceQuote.text, 200) : undefined
  };
}

/**
 * Refina uma história. Com chave de IA, usa a IA; sem chave ou com qualquer falha (rede, JSON
 * inválido), usa as regras locais — e nunca sobrescreve nada: o resultado é uma proposta que o
 * PO aplica, não uma escrita direta no backlog.
 */
export async function refineStory(story: UserStory, project?: DiscoveryProject): Promise<RefineStoryResult> {
  const apiKey = storageService.getApiKey();
  if (!apiKey.trim()) {
    return { refinement: refineStoryLocal(story, project), aiAttempted: false, aiFailed: false };
  }
  try {
    const raw = await callAI({
      systemPrompt: REFINEMENT_SYSTEM_PROMPT,
      userPrompt: buildRefinementPrompt(story, project),
      json: true,
      temperature: 0.3
    });
    const sanitized = sanitizeAiRefinement(parseJsonLoose(raw), story);
    if (!sanitized) throw new Error('Resposta da IA sem o formato esperado.');
    // Os critérios que já existem na história são preservados junto aos novos da IA.
    const merged: AcceptanceCriteria[] = [...story.acceptanceCriteria];
    for (const c of sanitized.acceptanceCriteria) {
      if (!merged.some(existing => criteriaKey(existing) === criteriaKey(c))) merged.push(c);
    }
    const refinement: StoryRefinement = {
      ...sanitized,
      acceptanceCriteria: merged,
      testScenarios:
        sanitized.testScenarios.length > 0 ? sanitized.testScenarios : testScenariosFromCriteria(merged)
    };
    return { refinement, aiAttempted: true, aiFailed: false };
  } catch {
    return { refinement: refineStoryLocal(story, project), aiAttempted: true, aiFailed: true };
  }
}

export interface ApplyRefinementOptions {
  /** Quando o refinamento foi aplicado, em ISO-8601. */
  at: string;
  sessionId?: string;
}

/**
 * Aplica um refinamento aceito pelo PO: grava o `refinement` na história (com a origem de quem o
 * gerou) e acrescenta os critérios propostos que ainda não existem — sem duplicar e sem tocar nos
 * campos crus (`asA`/`iWantTo`/`soThat`). Puro: devolve novos épicos.
 */
export function applyStoryRefinement(
  epics: Epic[],
  storyId: string,
  refinement: StoryRefinement,
  opts: ApplyRefinementOptions
): Epic[] {
  return epics.map(epic => ({
    ...epic,
    features: epic.features.map(feat => ({
      ...feat,
      userStories: feat.userStories.map(story => {
        if (story.id !== storyId) return story;
        const existing = new Set(story.acceptanceCriteria.map(criteriaKey));
        const extra = refinement.acceptanceCriteria.filter(c => !existing.has(criteriaKey(c)));
        const withRefinement: UserStory = {
          ...story,
          refinement,
          acceptanceCriteria: [...story.acceptanceCriteria, ...extra]
        };
        const stamped = stampOrigin(withRefinement, { author: refinement.source, sessionId: opts.sessionId }, opts.at);
        return logChange(
          stamped,
          `Refinamento aplicado (${refinement.source === 'ai' ? 'IA' : 'regras locais'})`,
          opts.at,
          opts.sessionId
        );
      })
    }))
  }));
}
