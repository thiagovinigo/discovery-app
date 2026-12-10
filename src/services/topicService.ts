import { plain, tokens } from './knowledgeService';
import type { LiveQuestionSuggestion, MeetingSession, MeetingType, TranscriptSegment } from '../types/discovery';

export interface TopicCoverage {
  /** Alguém contou um caso concreto. */
  example: boolean;
  /** Já se sabe com que frequência acontece. */
  frequency: boolean;
  /** Já há uma medida de tempo, dinheiro ou retrabalho. */
  impact: boolean;
  /** Já se sabe como resolvem hoje. */
  alternative: boolean;
}

export interface SessionTopic {
  id: string;
  /** Nome legível do assunto, a partir das palavras que mais aparecem nele. */
  title: string;
  /** Palavras-chave (no singular, sem acento), as principais primeiro. */
  keywords: string[];
  segmentIds: string[];
  mentions: number;
  coverage: TopicCoverage;
}

const INTERVIEWER: TranscriptSegment['speaker'] = 'Entrevistador (PM)';
const MAX_TOPICS = 8;
const MAX_KEYWORDS = 3;
/** Com tão poucas falas, qualquer assunto citado conta: o mapa precisa começar cedo. */
const FEW_SEGMENTS = 3;
const MAX_QUESTIONS_PER_TOPIC = 2;
const MAX_QUESTIONS = 6;

// Palavras de conversa que não são assunto (além das comuns que o `tokens` já ignora)
const FILLERS = new Set([
  'coisa', 'coisas', 'gente', 'entao', 'porque', 'assim', 'aqui', 'tipo', 'fica', 'ficar', 'nada', 'algo', 'cada', 'sempre',
  'todo', 'toda', 'todos', 'todas', 'vezes', 'pouco', 'mesmo', 'agora', 'depois', 'antes', 'hoje', 'ontem', 'semana',
  'passada', 'passado', 'dias', 'hora', 'horas', 'ano', 'anos', 'quatro', 'tres', 'cinco', 'perco', 'foi', 'sao', 'ser',
  'maior', 'menor', 'grande', 'pequeno', 'bom', 'boa', 'ruim', 'feito', 'feita', 'fazer', 'faz', 'fazem', 'tem', 'tinha'
]);

const PATTERNS = {
  example: /por exemplo|um caso|o caso|semana passada|m[eê]s passado|ontem|[uú]ltima vez|outro dia|teve um/i,
  frequency: /\btoda\b|\btodo\b|todos os|todas as|sempre|\bvezes\b|diari|semanal|mensal|por (dia|semana|m[eê]s)|frequen|\bcada\b/i,
  impact: /\d+|quatro|tr[eê]s|cinco|\bdias\b|\bhoras\b|reais|r\$|custa|custo|\bperd|preju[ií]zo|atraso|retrabalho|multa/i,
  alternative: /hoje (a gente|eu|n[oó]s|fa[cç]o|usamos?)|resolv|na m[aã]o|planilha|excel|gambiarra|workaround|manualmente|improvis|\buso o\b|usamos o/i
};

const intervieweeSegments = (session: MeetingSession): TranscriptSegment[] =>
  session.rawTranscript.filter(s => s.speaker !== INTERVIEWER && s.text.trim());

const termsOf = (text: string): Set<string> => new Set(tokens(text).filter(term => !FILLERS.has(term)));

/** Maior frequência, depois termo mais longo, depois ordem alfabética: sempre o mesmo resultado para o mesmo texto. */
const byImportance = (df: Map<string, number>) => (a: string, b: string) =>
  (df.get(b) ?? 0) - (df.get(a) ?? 0) || b.length - a.length || a.localeCompare(b);

/** Como a pessoa escreveu a palavra (com acento, plural), para o título ficar legível. */
function surfaceForms(segments: TranscriptSegment[]): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  for (const segment of segments) {
    for (const word of segment.text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      const term = tokens(word)[0];
      if (!term) continue;
      const forms = counts.get(term) ?? new Map<string, number>();
      forms.set(word, (forms.get(word) ?? 0) + 1);
      counts.set(term, forms);
    }
  }
  const result = new Map<string, string>();
  for (const [term, forms] of counts) {
    result.set(term, [...forms.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]);
  }
  return result;
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function coverageOf(text: string): TopicCoverage {
  return {
    example: PATTERNS.example.test(text),
    frequency: PATTERNS.frequency.test(text),
    impact: PATTERNS.impact.test(text),
    alternative: PATTERNS.alternative.test(text)
  };
}

/**
 * Descobre os assuntos da conversa a partir do que o entrevistado disse (as falas do entrevistador não contam).
 * Agrupa as falas pelas palavras que mais se repetem, funciona em qualquer domínio e dá sempre o mesmo resultado para
 * o mesmo texto. Cada assunto traz o que já foi coberto: caso real, frequência, impacto e alternativa atual.
 */
export function extractTopics(session: MeetingSession): SessionTopic[] {
  const segments = intervieweeSegments(session);
  if (segments.length === 0) return [];

  const minMentions = segments.length <= FEW_SEGMENTS ? 1 : 2;
  const forms = surfaceForms(segments);
  const termsBySegment = new Map(segments.map(s => [s.id, termsOf(s.text)]));
  const unassigned = new Set(segments.map(s => s.id));
  const topics: SessionTopic[] = [];

  while (topics.length < MAX_TOPICS && unassigned.size > 0) {
    const df = new Map<string, number>();
    for (const id of unassigned) for (const term of termsBySegment.get(id)!) df.set(term, (df.get(term) ?? 0) + 1);

    const candidates = [...df.entries()].filter(([, count]) => count >= minMentions).map(([term]) => term);
    if (candidates.length === 0) break;
    const seed = candidates.sort(byImportance(df))[0];

    const members = segments.filter(s => unassigned.has(s.id) && termsBySegment.get(s.id)!.has(seed));
    const inTopic = new Map<string, number>();
    for (const member of members) for (const term of termsBySegment.get(member.id)!) inTopic.set(term, (inTopic.get(term) ?? 0) + 1);
    const others = [...inTopic.keys()].filter(term => term !== seed).sort(byImportance(inTopic));
    const keywords = [seed, ...others].slice(0, MAX_KEYWORDS);

    const shown = keywords.slice(0, 2).map(term => forms.get(term) ?? term);
    topics.push({
      id: `topic-${seed}`,
      title: capitalize(shown.length > 1 ? `${shown[0]} e ${shown[1]}` : shown[0]),
      keywords,
      segmentIds: members.map(m => m.id),
      mentions: members.length,
      coverage: coverageOf(members.map(m => m.text).join(' . '))
    });
    for (const member of members) unassigned.delete(member.id);
  }

  return topics;
}

type Dimension = keyof TopicCoverage;

interface TopicQuestionStep {
  dimension: string;
  category: LiveQuestionSuggestion['category'];
  reason: string;
  ask: (title: string) => string;
  /** A conversa já cobre isto? Discovery lê `topic.coverage`; os outros tipos leem o texto do tópico. */
  covered: (topic: SessionTopic, text: string) => boolean;
}

const byCoverage = (dimension: Dimension): TopicQuestionStep['covered'] => (topic) => topic.coverage[dimension];
const byPattern = (pattern: RegExp): TopicQuestionStep['covered'] => (_topic, text) => pattern.test(plain(text));

// Ordem em que as perguntas valem a pena: primeiro um caso real, depois o tamanho do problema
const DISCOVERY_PLAN: TopicQuestionStep[] = [
  {
    dimension: 'example', category: 'mom_test',
    reason: 'Mom Test: um fato do passado recente vale mais do que uma opinião.',
    ask: title => `Pode me contar o último caso real de "${title}"? Quando foi, quem estava envolvido e o que você fez em seguida?`,
    covered: byCoverage('example')
  },
  {
    dimension: 'impact', category: 'quantification',
    reason: 'Sem um número aproximado de tempo, dinheiro ou retrabalho, não dá para saber se vale resolver.',
    ask: title => `Na última vez que "${title}" aconteceu, quanto tempo, dinheiro ou retrabalho isso custou? Pode dar um número, mesmo aproximado?`,
    covered: byCoverage('impact')
  },
  {
    dimension: 'frequency', category: 'quantification',
    reason: 'A frequência mostra se é uma dor constante ou um caso raro.',
    ask: title => `Qual a frequência de "${title}"? Nas últimas quatro semanas, quantas vezes aconteceu?`,
    covered: byCoverage('frequency')
  },
  {
    dimension: 'alternative', category: 'jtbd',
    reason: 'O que a pessoa faz hoje revela o que realmente incomoda e o que ela aceita como solução.',
    ask: title => `O que vocês fazem hoje quando "${title}" acontece? Descreva o passo a passo da última vez, incluindo as ferramentas usadas.`,
    covered: byCoverage('alternative')
  }
];

/** Alinhamento: o que falta saber é decisão, responsável, prazo e bloqueio — não caso real nem JTBD. */
const ALIGNMENT_PLAN: TopicQuestionStep[] = [
  {
    dimension: 'decision', category: 'decision',
    reason: 'Alinhamento: sem uma decisão registrada, o assunto volta na próxima reunião.',
    ask: title => `Sobre "${title}": o que já foi decidido e o que ainda está em aberto?`,
    covered: byPattern(/decidid|combinad|acordad|aprovad|fechamos|definid/)
  },
  {
    dimension: 'owner', category: 'owner',
    reason: 'Alinhamento: sem um responsável nomeado, ninguém leva o assunto adiante.',
    ask: title => `Quem ficou responsável por "${title}" e como vocês acompanham o andamento?`,
    covered: byPattern(/responsavel|fica com|ficou com|dono|quem vai/)
  },
  {
    dimension: 'deadline', category: 'deadline',
    reason: 'Alinhamento: sem prazo, a decisão não tem quando ser cobrada.',
    ask: title => `Qual é o prazo combinado para "${title}" e o que acontece se ele estourar?`,
    covered: byPattern(/prazo|ate o dia|dia \d|segunda|terca|quarta|quinta|sexta|data|quando/)
  },
  {
    dimension: 'blocker', category: 'blocker',
    reason: 'Alinhamento: o que trava o assunto precisa de um nome para desbloquear.',
    ask: title => `O que está bloqueando "${title}" e quem pode desbloquear?`,
    covered: byPattern(/bloqueio|bloquead|impedimento|depende|risco|preocup|travad/)
  }
];

/** Refinamento: o que falta saber é aceite, escopo, dependência e estimativa. */
const REFINEMENT_PLAN: TopicQuestionStep[] = [
  {
    dimension: 'acceptance', category: 'acceptance',
    reason: 'Refinamento: sem critério de aceite observável, a história não pode ser verificada.',
    ask: title => `Qual critério de aceite mostra que "${title}" está pronto e como ele é verificado?`,
    covered: byPattern(/criterio|aceite|pronto quando|como saber|validar|teste|testar/)
  },
  {
    dimension: 'scope', category: 'scope',
    reason: 'Refinamento: deixar o limite explícito evita que o escopo cresça sem querer.',
    ask: title => `O que entra no escopo de "${title}" e o que fica para depois?`,
    covered: byPattern(/escopo|fora|dentro|inclui|nao entra|fica para depois|limite/)
  },
  {
    dimension: 'dependency', category: 'dependency',
    reason: 'Refinamento: dependências escondidas são a principal causa de atraso.',
    ask: title => `De quais partes do sistema ou de quais times "${title}" depende para ser entregue?`,
    covered: byPattern(/depende|dependencia|precisa de|outro time|integra/)
  },
  {
    dimension: 'estimate', category: 'estimate',
    reason: 'Refinamento: a incerteza declarada mostra onde falta conversar antes de começar.',
    ask: title => `O que ainda é incerto na estimativa de "${title}" e o que falta para estimar?`,
    covered: byPattern(/pontos|estimativa|quanto tempo|esforco|horas|dias de trabalho/)
  }
];

const QUESTION_PLANS: Record<'discovery' | 'alignment' | 'refinement', TopicQuestionStep[]> = {
  discovery: DISCOVERY_PLAN,
  alignment: ALIGNMENT_PLAN,
  refinement: REFINEMENT_PLAN
};

/**
 * Perguntas para fazer agora, uma por lacuna de cada assunto da conversa, conforme o tipo da sessão: discovery pede
 * caso real, impacto, frequência e alternativa atual; alinhamento pede decisão, responsável, prazo e bloqueio;
 * refinamento pede aceite, escopo, dependência e estimativa. Não repete o que a conversa já respondeu nem o que já
 * está na lista da sala, feito ou não. Os ids são estáveis, então a sala pode juntar as perguntas novas sem duplicar.
 */
export function suggestTopicQuestions(session: MeetingSession): LiveQuestionSuggestion[] {
  const known = new Set(session.liveQuestions.flatMap(q => [q.id, plain(q.question).trim()]));
  const suggestions: LiveQuestionSuggestion[] = [];
  const pendingOf = (prefix: string): number => session.liveQuestions.filter(q => !q.asked && q.id.startsWith(prefix)).length;
  const pendingTotal = pendingOf('tq-');
  const plan = QUESTION_PLANS[session.type === 'alignment' || session.type === 'refinement' ? session.type : 'discovery'];
  const byId = new Map(session.rawTranscript.map(s => [s.id, s]));

  for (const topic of [...extractTopics(session)].sort((a, b) => b.mentions - a.mentions)) {
    // Perguntas deste assunto ainda por fazer contam no limite: a lista só cresce depois que o PO pergunta
    let forTopic = pendingOf(`tq-${topic.id}-`);
    const text = topic.segmentIds.map(id => byId.get(id)?.text ?? '').join(' . ');
    for (const step of plan) {
      if (forTopic >= MAX_QUESTIONS_PER_TOPIC) break;
      if (step.covered(topic, text)) continue;
      const question = step.ask(topic.title);
      const id = `tq-${topic.id}-${step.dimension}`;
      if (known.has(id) || known.has(plain(question).trim())) continue;
      suggestions.push({
        id,
        question,
        reason: step.reason,
        category: step.category,
        asked: false,
        timestamp: new Date().toISOString(),
        sourceText: byId.get(topic.segmentIds[0])?.text ?? ''
      });
      forTopic++;
    }
  }
  return suggestions.slice(0, Math.max(0, MAX_QUESTIONS - pendingTotal));
}

const focusSlug = (focus: string): string =>
  plain(focus).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'foco';

interface FocusQuestionTemplate {
  category: LiveQuestionSuggestion['category'];
  reason: string;
  ask: (focus: string) => string;
}

/** Perguntas ancoradas no foco da sessão (E7.3), por tipo: o id carrega o foco, então mudar o foco gera perguntas novas. */
const FOCUS_TEMPLATES: Record<'discovery' | 'alignment' | 'refinement', FocusQuestionTemplate[]> = {
  discovery: [
    {
      category: 'mom_test',
      reason: 'Mom Test: o foco da sessão pede um fato do passado recente, não uma opinião.',
      ask: focus => `Sobre "${focus}": qual foi o último caso real em que isso apareceu?`
    },
    {
      category: 'quantification',
      reason: 'Sem um número, não dá para saber se o foco vale resolver agora.',
      ask: focus => `Sobre "${focus}": quanto tempo, dinheiro ou retrabalho isso custou na última vez?`
    },
    {
      category: 'jtbd',
      reason: 'O que a pessoa faz hoje sobre o foco revela o que realmente incomoda.',
      ask: focus => `Sobre "${focus}": o que vocês fazem hoje quando isso acontece?`
    }
  ],
  alignment: [
    {
      category: 'decision',
      reason: 'Alinhamento: o foco só avança com decisão, responsável e prazo combinados.',
      ask: focus => `Sobre "${focus}": o que já foi decidido, quem é o responsável e qual é o prazo?`
    },
    {
      category: 'blocker',
      reason: 'Alinhamento: o que trava a decisão precisa de um nome para desbloquear.',
      ask: focus => `Sobre "${focus}": o que está bloqueando a decisão e quem pode desbloquear?`
    }
  ],
  refinement: [
    {
      category: 'acceptance',
      reason: 'Refinamento: o foco precisa de um critério de aceite observável.',
      ask: focus => `Sobre "${focus}": qual critério de aceite mostra que está pronto?`
    },
    {
      category: 'scope',
      reason: 'Refinamento: deixar o limite explícito evita que o escopo cresça.',
      ask: focus => `Sobre "${focus}": o que entra no escopo e o que fica para depois?`
    },
    {
      category: 'dependency',
      reason: 'Refinamento: dependências escondidas são a principal causa de atraso.',
      ask: focus => `Sobre "${focus}": de quais partes do sistema ou de quais times isso depende?`
    }
  ]
};

/** Perguntas sobre o foco, sem olhar a lista da sala (para propor, use `suggestFocusQuestions`, que dedupa). */
export function focusQuestions(focus: string, type: MeetingType = 'discovery'): LiveQuestionSuggestion[] {
  const clean = focus.trim();
  if (!clean) return [];
  const effective = type === 'alignment' || type === 'refinement' ? type : 'discovery';
  return FOCUS_TEMPLATES[effective].map((template, i) => ({
    id: `fq-${focusSlug(clean)}-${i}`,
    question: template.ask(clean),
    reason: template.reason,
    category: template.category,
    asked: false,
    timestamp: new Date().toISOString(),
    sourceText: clean
  }));
}

/** Perguntas sobre o foco da sessão que ainda não estão na lista da sala. Sem foco, não há perguntas. */
export function suggestFocusQuestions(session: MeetingSession): LiveQuestionSuggestion[] {
  const focus = session.focus?.trim();
  if (!focus) return [];
  const known = new Set(session.liveQuestions.flatMap(q => [q.id, plain(q.question).trim()]));
  return focusQuestions(focus, session.type ?? 'discovery').filter(
    q => !known.has(q.id) && !known.has(plain(q.question).trim())
  );
}
