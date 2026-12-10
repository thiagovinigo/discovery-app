import { heuristicAnalysis } from './ai/heuristics';
import { newId } from './ids';
import type { BacklogResponse } from './ai/types';
import type { Epic, Feature, JTBDItem, PainPoint, PRDDocument, UserStory } from '../types/discovery';

export interface OfflineBacklogInput {
  projectContext: string;
  transcript: string;
  painPoints: PainPoint[];
  jtbds: JTBDItem[];
}

const clip = (text: string, max: number): string => {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
};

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
 * Uma dor vira um épico com uma feature e uma história. Tudo deriva da dor: títulos e objetivo são a descrição
 * relatada, a história carrega a fala de origem em `evidenceQuote` e o critério de aceite é a própria dor
 * resolvida. Sem pontos, sem tasks, sem RICE: estimativa só existe quando vem de dado real, e aqui não há nenhum.
 */
function painEpic(pain: PainPoint): Epic {
  const short = clip(pain.description, 80);
  const quote = clip(pain.quote ?? pain.description, 120);
  const story: UserStory = {
    id: newId('us-off'),
    featureId: '',
    title: short,
    asA: 'Entrevistado',
    iWantTo: `resolver: ${clip(pain.description, 60)}`,
    soThat: '',
    acceptanceCriteria: [
      {
        id: newId('ac-off'),
        scenario: `Dor resolvida — ${clip(pain.description, 48)}`,
        given: `que a dor foi relatada na reunião: "${clip(pain.quote ?? pain.description, 100)}"`,
        when: 'a solução é entregue',
        then: 'a dor não se repete'
      }
    ],
    tasks: [],
    evidenceQuote: { speaker: 'Entrevistado', text: quote }
  };
  const feature: Feature = {
    id: newId('feat-off'),
    epicId: '',
    title: `Resolver: ${clip(pain.description, 60)}`,
    description: pain.description,
    valueProposition: '',
    // Esforço é obrigatório no tipo, mas não há dado real para estimá-lo: 'M' é o meio neutro, para revisar.
    effort: 'M',
    userStories: [{ ...story, featureId: '' }]
  };
  const epic: Epic = {
    id: newId('epic-off'),
    title: short,
    objective: clip(pain.description, 200),
    businessValue: '',
    status: 'discovery',
    features: []
  };
  feature.epicId = epic.id;
  feature.userStories[0].featureId = feature.id;
  return { ...epic, features: [feature] };
}

/** Um JTBD vira um épico com uma feature e uma história: quero = job, para que = outcome, quando = contexto. */
function jtbdEpic(item: JTBDItem): Epic {
  const short = clip(item.job, 80);
  const story: UserStory = {
    id: newId('us-off'),
    featureId: '',
    title: short,
    asA: 'Entrevistado',
    iWantTo: item.job,
    soThat: item.outcome,
    acceptanceCriteria: [
      {
        id: newId('ac-off'),
        scenario: `Job atendido — ${clip(item.job, 48)}`,
        given: `quando ${item.context}`,
        when: 'a solução é entregue',
        then: item.outcome
      }
    ],
    tasks: [],
    evidenceQuote: { speaker: 'Entrevistado', text: clip(item.job, 120) }
  };
  const feature: Feature = {
    id: newId('feat-off'),
    epicId: '',
    title: `Atender: ${clip(item.job, 60)}`,
    description: item.job,
    valueProposition: item.outcome,
    effort: 'M',
    userStories: [{ ...story, featureId: '' }]
  };
  const epic: Epic = {
    id: newId('epic-off'),
    title: short,
    objective: clip(item.job, 200),
    businessValue: item.outcome,
    status: 'discovery',
    features: []
  };
  feature.epicId = epic.id;
  feature.userStories[0].featureId = feature.id;
  return { ...epic, features: [feature] };
}

/** O problema do PRD é só a lista das dores e jobs reais; sem eles, fica vazio — nunca genérico. */
function problemStatement(painPoints: PainPoint[], jtbds: JTBDItem[]): string {
  const lines: string[] = [];
  if (painPoints.length) {
    lines.push('Dores relatadas na reunião:');
    lines.push(...painPoints.map(p => `• ${p.description}`));
  }
  if (jtbds.length) {
    lines.push('Jobs relatados na reunião:');
    lines.push(...jtbds.map(j => `• ${j.job} — para ${j.outcome}`));
  }
  return lines.join('\n');
}

/**
 * Gera backlog e PRD com regras locais a partir das dores e JTBDs reais da reunião — o caminho offline do botão
 * "Gerar backlog", sem chave de API ou quando a IA falha. Cada item deriva de uma dor, um JTBD ou um trecho real
 * da transcrição (via a heurística offline, quando a reunião não tem dores nem JTBDs registrados) e carrega a
 * origem; nada aqui é texto fixo de exemplo: sem OKRs, sem pontos, sem tasks e sem RICE inventados. O PRD só
 * ganha o problema, com as dores reais; os outros campos ficam vazios ("Não informado").
 */
export function buildOfflineBacklog(input: OfflineBacklogInput): BacklogResponse {
  let painPoints = uniqueBy(input.painPoints, p => p.description);
  let jtbds = uniqueBy(input.jtbds, j => j.job);

  // Sem dores nem JTBDs registrados, a heurística offline extrai dores e jobs das próprias falas.
  if (painPoints.length === 0 && jtbds.length === 0 && input.transcript.trim()) {
    const derived = heuristicAnalysis(input.transcript);
    painPoints = uniqueBy(derived.newPainPoints, p => p.description);
    jtbds = uniqueBy(derived.newJtbds, j => j.job);
  }

  const epics: Epic[] = [...painPoints.map(painEpic), ...jtbds.map(jtbdEpic)];
  const prd: PRDDocument = {
    id: newId('prd-off'),
    title: `PRD: ${input.projectContext?.trim() || 'Projeto'}`,
    version: '1.0.0 (Gerado sem IA, a partir das dores da reunião)',
    lastUpdated: new Date().toLocaleDateString('pt-BR'),
    problemStatement: problemStatement(painPoints, jtbds),
    targetAudience: '',
    valueProposition: '',
    inScope: [],
    outOfScope: [],
    successMetrics: [],
    assumptions: [],
    risksAndMitigations: []
  };
  return { okrs: [], epics, prd, source: 'offline' };
}
