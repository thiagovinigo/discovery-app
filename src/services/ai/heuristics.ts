import type { JTBDItem, LiveQuestionSuggestion, MeetingType, MindMapNode, PainPoint, UserFlowStep } from '../../types/discovery';
import { focusQuestions } from '../topicService';
import type { AnalysisResponse } from './types';
import { QUESTION_BY_TYPE } from './questionTemplates';
import type { QuestionKind } from './questionTemplates';

const STOP_WORDS = new Set([
  'para', 'como', 'mais', 'isso', 'esse', 'essa', 'este', 'esta', 'muito', 'muita', 'tudo', 'onde', 'quando',
  'quem', 'qual', 'pelo', 'pela', 'sobre', 'está', 'estava', 'fazer', 'fazemos', 'vamos', 'você', 'eles',
  'elas', 'nossa', 'nosso', 'minha', 'meu', 'pode', 'hoje', 'ontem', 'sempre', 'toda', 'todo', 'numa', 'num',
  'porque', 'então', 'aqui', 'ali', 'cada', 'outro', 'outra', 'mesmo', 'ainda', 'depois', 'antes'
]);

const cleanSpeakerPrefix = (line: string): string =>
  line.replace(/^(Usuário|Entrevistador|Stakeholder|PM|Entrevistado)[\s\w()/]*:\s*/i, '').replace(/["']/g, '').trim();

const capitalize = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Separa o bloco de falas em frases limpas (sem o rótulo do falante). */
function splitClauses(rawText: string): string[] {
  return rawText
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map(cleanSpeakerPrefix)
    .map(s => s.replace(/[.!?]+$/, '').trim())
    .filter(Boolean);
}

/** Encontra a última frase que bate no padrão, ou usa a última fala disponível. */
function findClause(clauses: string[], pattern: RegExp, fallback: string): string {
  for (let i = clauses.length - 1; i >= 0; i--) {
    if (pattern.test(clauses[i])) return clauses[i];
  }
  return fallback;
}

/** Extrai de 2 a 4 palavras substantivas da frase para nomear nós ou etapas com os termos reais da conversa. */
function extractKeyPhrase(clause: string, fallback: string): string {
  const words = clause
    .split(/\s+/)
    .map(w => w.replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, ''))
    .filter(w => w.length > 3 && !STOP_WORDS.has(w.toLowerCase()));
  if (words.length === 0) return fallback;
  return words
    .slice(0, 4)
    .map(w => capitalize(w.toLowerCase()))
    .join(' ')
    .slice(0, 48);
}


// Motor heurístico offline agnóstico de domínio: extrai dores, JTBDs, nós e etapas a partir das próprias falas
export function heuristicAnalysis(text: string, opts: { type?: MeetingType; focus?: string } = {}): AnalysisResponse {
  const clauses = splitClauses(text);
  const cleanQuote = clauses.join('. ').trim() || cleanSpeakerPrefix(text);
  const lower = cleanQuote.toLowerCase();

  const questions: LiveQuestionSuggestion[] = [];
  const painPoints: PainPoint[] = [];
  const jtbds: JTBDItem[] = [];
  const mindMapNodes: MindMapNode[] = [];
  const userFlowSteps: UserFlowStep[] = [];

  const nowTimestamp = new Date().toLocaleTimeString('pt-BR', { minute: '2-digit', second: '2-digit' });
  const effectiveType = opts.type === 'alignment' || opts.type === 'refinement' ? opts.type : 'discovery';

  const pushQuestion = (kind: QuestionKind, clause: string, phrase: string): void => {
    const template = QUESTION_BY_TYPE[kind][effectiveType];
    questions.push({
      id: `hq-${kind}-` + Date.now(),
      question: template.question(clause, phrase),
      reason: template.reason,
      category: template.category,
      asked: false,
      timestamp: nowTimestamp
    });
  };

  // Foco da sessão (E7.3): a primeira pergunta é sobre o foco, com as palavras do PO, no tipo da sessão.
  const focus = opts.focus?.trim();
  if (focus) {
    const [firstFocusQuestion] = focusQuestions(focus, effectiveType);
    if (firstFocusQuestion) questions.push(firstFocusQuestion);
  }

  // 1. Detecção de Tempo, Espera, Fila ou Atraso
  const timeRegex = /\b(hora|horas|dia|dias|semana|semanas|tempo|demora|demorado|lento|lentidão|atraso|atrasa|espera|gargalo|fila)\b/i;
  if (timeRegex.test(lower)) {
    const clause = findClause(clauses, timeRegex, cleanQuote);
    const phrase = extractKeyPhrase(clause, 'Demora no Processo');
    pushQuestion('time', clause, phrase);
    painPoints.push({
      id: 'hp-time-' + Date.now(),
      description: capitalize(clause).slice(0, 120),
      severity: 'high',
      quote: clause.slice(0, 120),
      frequencyScore: 4
    });
    mindMapNodes.push({
      id: 'hm-time-' + Date.now(),
      label: `Demora: ${phrase}`.slice(0, 48),
      type: 'pain',
      x: 190 + (Math.random() * 40 - 20),
      y: 150 + (Math.random() * 40 - 20),
      color: '#f43f5e'
    });
    userFlowSteps.push({
      id: 'hs-time-' + Date.now(),
      stepNumber: 2,
      title: phrase,
      actor: 'Entrevistado',
      systemAction: capitalize(clause).slice(0, 90),
      frictionLevel: 'critical',
      painPointDetected: capitalize(clause).slice(0, 90)
    });
  }

  // 2. Detecção de Planilha, Trabalho Manual ou Conferência
  const manualRegex = /\b(planilha|planilhas|excel|csv|manual|manualmente|digitar|mão|papel|copiar|colar|conferência|conferir)\b/i;
  if (manualRegex.test(lower)) {
    const clause = findClause(clauses, manualRegex, cleanQuote);
    const phrase = extractKeyPhrase(clause, 'Trabalho Manual');
    pushQuestion('manual', clause, phrase);
    painPoints.push({
      id: 'hp-manual-' + Date.now(),
      description: capitalize(clause).slice(0, 120),
      severity: 'high',
      quote: clause.slice(0, 120),
      frequencyScore: 5
    });
    mindMapNodes.push({
      id: 'hm-manual-' + Date.now(),
      label: `Manual: ${phrase}`.slice(0, 48),
      type: 'pain',
      x: 180 + (Math.random() * 40 - 20),
      y: 330 + (Math.random() * 40 - 20),
      color: '#f43f5e'
    });
    jtbds.push({
      id: 'hj-manual-' + Date.now(),
      context: `Ao executar ${phrase.toLowerCase()}`,
      job: `Deixar de depender de controle manual: ${capitalize(clause).slice(0, 90)}`,
      outcome: 'Reduzir retrabalho e erros manuais relatados na entrevista',
      frequency: 'Relato em discovery'
    });
  }

  // 3. Detecção de Erros, Travas, Bugs ou Falhas
  const errorRegex = /\b(trava|travou|erro|falha|bug|quebra|rejeição|problema|inconsistente)\b/i;
  if (errorRegex.test(lower)) {
    const clause = findClause(clauses, errorRegex, cleanQuote);
    const phrase = extractKeyPhrase(clause, 'Falha Relatada');
    pushQuestion('error', clause, phrase);
    painPoints.push({
      id: 'hp-error-' + Date.now(),
      description: capitalize(clause).slice(0, 120),
      severity: 'high',
      quote: clause.slice(0, 120),
      frequencyScore: 4
    });
    mindMapNodes.push({
      id: 'hm-error-' + Date.now(),
      label: `Falha: ${phrase}`.slice(0, 48),
      type: 'pain',
      x: 230 + (Math.random() * 40 - 20),
      y: 240 + (Math.random() * 40 - 20),
      color: '#f43f5e'
    });
  }

  // 4. Detecção de Custos, Perdas ou Multas
  const costRegex = /\b(dinheiro|custo|custos|perda|perdemos|prejuízo|gasto|taxa|multa|estorno|valor|faturamento)\b/i;
  if (costRegex.test(lower)) {
    const clause = findClause(clauses, costRegex, cleanQuote);
    const phrase = extractKeyPhrase(clause, 'Custo Relatado');
    pushQuestion('cost', clause, phrase);
    mindMapNodes.push({
      id: 'hm-cost-' + Date.now(),
      label: `Impacto: ${phrase}`.slice(0, 48),
      type: 'pain',
      x: 380 + (Math.random() * 40 - 20),
      y: 110 + (Math.random() * 40 - 20),
      color: '#f43f5e'
    });
  }

  // 5. Detecção de Clientes, Usuários, Suporte ou Reclamação
  const customerRegex = /\b(cliente|clientes|usuário|usuários|lojista|lojistas|paciente|pacientes|aluno|alunos|suporte|sac|reclamação|reclamam|reclama|furioso|insatisfeito|churn|cancelar)\b/i;
  if (customerRegex.test(lower)) {
    const clause = findClause(clauses, customerRegex, cleanQuote);
    const phrase = extractKeyPhrase(clause, 'Experiência do Usuário');
    pushQuestion('customer', clause, phrase);
    mindMapNodes.push({
      id: 'hm-cust-' + Date.now(),
      label: `Relato: ${phrase}`.slice(0, 48),
      type: 'opportunity',
      x: 620 + (Math.random() * 40 - 20),
      y: 170 + (Math.random() * 40 - 20),
      color: '#8b5cf6'
    });
    jtbds.push({
      id: 'hj-cust-' + Date.now(),
      context: `Quando ocorre ${phrase.toLowerCase()}`,
      job: `Resolver o problema relatado: ${capitalize(clause).slice(0, 90)}`,
      outcome: 'Evitar insatisfação, retrabalho no suporte ou cancelamento',
      frequency: 'Ponto focal em discovery'
    });
  }

  // 6. Detecção de Desejo de Solução / Feature ("queria um botão", "precisamos de tela", etc.)
  const solutionRegex = /\b(queria|gostaria|se tivesse|precisamos|botão|tela|dashboard|notificação|funcionalidade|recurso|aplicativo)\b/i;
  if (solutionRegex.test(lower)) {
    const clause = findClause(clauses, solutionRegex, cleanQuote);
    const phrase = extractKeyPhrase(clause, 'Pedido de Solução');
    pushQuestion('solution', clause, phrase);
    mindMapNodes.push({
      id: 'hm-sol-' + Date.now(),
      label: `Pedido: ${phrase}`.slice(0, 48),
      type: 'solution',
      x: 420 + (Math.random() * 40 - 20),
      y: 390 + (Math.random() * 40 - 20),
      color: '#06b6d4'
    });
  }

  // 7. Extrator Universal de Tópico (garante que qualquer fala adicione nó e pergunta contextual)
  if (mindMapNodes.length === 0) {
    const topicLabel = extractKeyPhrase(cleanQuote, 'Assunto Relatado');

    mindMapNodes.push({
      id: 'hm-topic-' + Date.now(),
      label: topicLabel.slice(0, 24),
      type: 'opportunity',
      x: 600 + (Math.random() * 40 - 20),
      y: 250 + (Math.random() * 60 - 30),
      color: '#10b981'
    });

    pushQuestion('topic', cleanQuote, topicLabel);
  }

  // 8. Pergunta de 5 Porquês para aprofundamento contínuo
  if (questions.length < 2) {
    pushQuestion('filler', cleanQuote, '');
  }

  return {
    newQuestions: questions,
    newPainPoints: painPoints,
    newJtbds: jtbds,
    newMindMapNodes: mindMapNodes,
    newUserFlowSteps: userFlowSteps
  };
}
