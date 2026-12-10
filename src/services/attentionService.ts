import { validationOf } from './backlogItemService';
import type { AppView } from '../components/Sidebar';
import type {
  BacklogMeta,
  DecisionLogEntry,
  DiscoveryProject,
  Epic,
  ValidationEvidence
} from '../types/discovery';

export type AttentionGroup = 'unvalidated' | 'contested' | 'unansweredQuestions' | 'openDecisions';

/** Rótulo de cada grupo, na ordem em que o painel os mostra. */
export const ATTENTION_GROUP_LABELS: Record<AttentionGroup, string> = {
  unvalidated: 'Hipóteses sem validação',
  contested: 'Histórias contestadas',
  unansweredQuestions: 'Perguntas sem resposta',
  openDecisions: 'Decisões em aberto'
};

export const ATTENTION_GROUP_ORDER: AttentionGroup[] = [
  'unvalidated',
  'contested',
  'unansweredQuestions',
  'openDecisions'
];

export interface AttentionItem {
  id: string;
  group: AttentionGroup;
  title: string;
  /** Contexto derivado dos dados (nível do item, fala que contestou, motivo da pergunta, contexto da decisão). */
  detail: string;
  origin: {
    kind: 'backlog-item' | 'session' | 'decision';
    id: string;
    /** Rótulo legível da origem: item-pai do backlog, título da reunião ou data da decisão. */
    label: string;
  };
  destination: {
    /** Tela que sabe agir sobre o item. A âncora é o id do registro de origem. */
    view: AppView;
    anchorId: string;
  };
}

export interface AttentionGroupSummary {
  group: AttentionGroup;
  items: AttentionItem[];
}

type BacklogLevel = 'épico' | 'feature' | 'história';

interface BacklogEntry {
  level: BacklogLevel;
  id: string;
  title: string;
  /** Onde o item mora no backlog, para a origem dizer mais que o próprio título. */
  parentLabel: string;
  meta: BacklogMeta;
}

function backlogEntries(epics: Epic[]): BacklogEntry[] {
  const entries: BacklogEntry[] = [];
  for (const epic of epics) {
    entries.push({ level: 'épico', id: epic.id, title: epic.title, parentLabel: 'Épico do backlog', meta: epic });
    for (const feature of epic.features) {
      entries.push({
        level: 'feature', id: feature.id, title: feature.title,
        parentLabel: `Feature em "${epic.title}"`, meta: feature
      });
      for (const story of feature.userStories) {
        entries.push({
          level: 'história', id: story.id, title: story.title,
          parentLabel: `História em "${feature.title}"`, meta: story
        });
      }
    }
  }
  return entries;
}

const levelLabel = (level: BacklogLevel): string =>
  level === 'épico' ? 'Épico' : level === 'feature' ? 'Feature' : 'História';

function unvalidatedItems(epics: Epic[]): AttentionItem[] {
  return backlogEntries(epics)
    .filter(entry => validationOf(entry.meta) === 'hypothesis')
    .map(entry => ({
      id: `att-unvalidated-${entry.id}`,
      group: 'unvalidated' as const,
      title: entry.title,
      detail: `${levelLabel(entry.level)} sem validação — ainda é uma hipótese.`,
      origin: { kind: 'backlog-item' as const, id: entry.id, label: entry.parentLabel },
      destination: { view: 'backlog' as const, anchorId: entry.id }
    }));
}

const latestContestingEvidence = (meta: BacklogMeta): ValidationEvidence | undefined => {
  const evidences = meta.validation?.evidences ?? [];
  let latest: ValidationEvidence | undefined;
  for (const evidence of evidences) {
    if (evidence.stance !== 'contests') continue;
    if (!latest || evidence.at >= latest.at) latest = evidence;
  }
  return latest;
};

function contestedItems(epics: Epic[]): AttentionItem[] {
  return backlogEntries(epics)
    .filter(entry => validationOf(entry.meta) === 'contested')
    .map(entry => {
      const evidence = latestContestingEvidence(entry.meta);
      const detail = evidence
        ? `Contestada em "${evidence.sessionTitle ?? 'reunião sem título'}" — "${evidence.quote}"`
        : `${levelLabel(entry.level)} com validação contestada.`;
      return {
        id: `att-contested-${entry.id}`,
        group: 'contested' as const,
        title: entry.title,
        detail,
        origin: { kind: 'backlog-item' as const, id: entry.id, label: entry.parentLabel },
        destination: { view: 'backlog' as const, anchorId: entry.id }
      };
    });
}

/** A sala ativa é a marcada, ou a primeira do projeto — o mesmo critério que App.tsx usa para a sala atual. */
function activeSessionId(project: DiscoveryProject): string | undefined {
  const sessions = project.sessions ?? [];
  return project.activeSessionId ?? sessions[0]?.id;
}

function unansweredQuestionItems(project: DiscoveryProject): AttentionItem[] {
  const activeId = activeSessionId(project);
  const items: AttentionItem[] = [];
  for (const session of project.sessions ?? []) {
    // A sala ativa já mostra as perguntas no prompter: o painel só cobra as reuniões antigas.
    if (session.id === activeId) continue;
    for (const question of session.liveQuestions ?? []) {
      if (question.asked) continue;
      items.push({
        id: `att-question-${session.id}-${question.id}`,
        group: 'unansweredQuestions',
        title: question.question,
        detail: question.reason,
        origin: { kind: 'session', id: session.id, label: session.title },
        destination: { view: 'live_room', anchorId: session.id }
      });
    }
  }
  return items;
}

function openDecisionItems(decisionLog: DecisionLogEntry[]): AttentionItem[] {
  return (decisionLog ?? [])
    // 'revisiting' é o único status em aberto: 'approved' e 'superseded' estão fechadas.
    .filter(entry => entry.status === 'revisiting')
    .map(entry => ({
      id: `att-decision-${entry.id}`,
      group: 'openDecisions' as const,
      title: entry.decision,
      detail: entry.context || (entry.driver ? `Motivada por ${entry.driver}.` : ''),
      origin: { kind: 'decision' as const, id: entry.id, label: `Decision Log · ${entry.date}` },
      destination: { view: 'documentation' as const, anchorId: entry.id }
    }));
}

/**
 * O que precisa da atenção do PO, derivado só do projeto — sem inventar nada: hipótese sem validação no backlog,
 * história contestada, pergunta sem resposta de reunião antiga (nunca a da sala ativa) e decisão em revisão.
 * Sem dados, devolve lista vazia. Não altera o projeto.
 */
export function collectAttentionItems(project: DiscoveryProject): AttentionItem[] {
  const epics = project.epics ?? [];
  return [
    ...unvalidatedItems(epics),
    ...contestedItems(epics),
    ...unansweredQuestionItems(project),
    ...openDecisionItems(project.decisionLog ?? [])
  ];
}

/** Os quatro grupos na ordem fixa do painel, mesmo vazios, para o painel mostrar a contagem de cada um. */
export function attentionGroups(project: DiscoveryProject): AttentionGroupSummary[] {
  const items = collectAttentionItems(project);
  return ATTENTION_GROUP_ORDER.map(group => ({
    group,
    items: items.filter(item => item.group === group)
  }));
}
