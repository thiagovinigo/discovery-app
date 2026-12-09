import { describe, expect, it } from 'vitest';
import { heuristicAnalysis } from './heuristics';
import { reviewQuestion } from '../interviewQuestionService';

/**
 * E7.2: a mesma fala gera perguntas diferentes conforme o tipo da sessão.
 * A extração de evidências (dores, JTBDs, mapa, jornada) é a mesma em todos os tipos;
 * o que muda é o que se pergunta a seguir: discovery (Mom Test/JTBD/5 Porquês),
 * alinhamento (decisões, responsáveis, prazos, bloqueios e riscos) e refinamento
 * (critérios de aceite, escopo, dependências, estimativa e DoR).
 */
const SPEECH =
  'O fechamento demora dias, perdemos dinheiro com multa, o cliente reclama no suporte e queria um botão novo';

describe('heuristicAnalysis por tipo de sessão (E7.2)', () => {
  it('sem tipo, mantém o comportamento de discovery de hoje', () => {
    const result = heuristicAnalysis(SPEECH);

    expect(result.newQuestions.map(q => q.category)).toContain('quantification');
    expect(result.newQuestions.map(q => q.category)).toContain('risk_validation');
    expect(result.newQuestions.map(q => q.question)).toEqual(heuristicAnalysis(SPEECH, { type: 'discovery' }).newQuestions.map(q => q.question));
  });

  it('a mesma fala gera perguntas diferentes em discovery, alinhamento e refinamento', () => {
    const byType = (type: 'discovery' | 'alignment' | 'refinement') =>
      heuristicAnalysis(SPEECH, { type }).newQuestions.map(q => q.question);

    expect(byType('alignment')).not.toEqual(byType('discovery'));
    expect(byType('refinement')).not.toEqual(byType('discovery'));
    expect(byType('refinement')).not.toEqual(byType('alignment'));
  });

  it('em alinhamento, as perguntas são sobre decisão, responsável, prazo ou bloqueio', () => {
    const questions = heuristicAnalysis(SPEECH, { type: 'alignment' }).newQuestions;

    expect(questions.length).toBeGreaterThan(0);
    expect(questions.some(q => /responsável|decidido|decisão|prazo|bloqueio/i.test(q.question))).toBe(true);
    expect(questions.map(q => q.category)).toEqual(expect.arrayContaining(['decision', 'owner']));
    expect(questions.every(q => q.reason.length > 0 && q.asked === false)).toBe(true);
  });

  it('em refinamento, as perguntas são sobre aceite, escopo, dependência ou estimativa', () => {
    const questions = heuristicAnalysis(SPEECH, { type: 'refinement' }).newQuestions;

    expect(questions.length).toBeGreaterThan(0);
    expect(questions.some(q => /critério de aceite|escopo|depende|estimativa/i.test(q.question))).toBe(true);
    expect(questions.map(q => q.category)).toEqual(expect.arrayContaining(['acceptance', 'scope', 'dependency']));
  });

  it('entrevista (o PO é entrevistado) usa as perguntas de discovery', () => {
    expect(heuristicAnalysis(SPEECH, { type: 'interview' }).newQuestions.map(q => q.question)).toEqual(
      heuristicAnalysis(SPEECH, { type: 'discovery' }).newQuestions.map(q => q.question)
    );
  });

  it('a extração de dores, JTBDs, mapa e jornada não muda com o tipo', () => {
    const discovery = heuristicAnalysis(SPEECH, { type: 'discovery' });
    const alignment = heuristicAnalysis(SPEECH, { type: 'alignment' });

    expect(alignment.newPainPoints.map(p => p.description)).toEqual(discovery.newPainPoints.map(p => p.description));
    expect(alignment.newJtbds.map(j => j.job)).toEqual(discovery.newJtbds.map(j => j.job));
    expect(alignment.newMindMapNodes.map(n => n.label)).toEqual(discovery.newMindMapNodes.map(n => n.label));
  });

  it('todas as perguntas por tipo passam no avaliador (sem hipótese, opinião, indução ou composta)', () => {
    for (const type of ['discovery', 'alignment', 'refinement'] as const) {
      for (const q of heuristicAnalysis(SPEECH, { type }).newQuestions) {
        expect(reviewQuestion(q.question).issues.filter(i => i.code !== 'composta'), `${type}: ${q.question}`).toEqual([]);
      }
    }
  });
});

describe('heuristicAnalysis com foco da sessão (E7.3)', () => {
  it('com foco, a primeira pergunta é sobre o foco, com as palavras do PO', () => {
    const result = heuristicAnalysis(SPEECH, { focus: 'fechamento do mês' });

    expect(result.newQuestions[0].question).toContain('fechamento do mês');
  });

  it('o foco muda a pergunta conforme o tipo, sem apagar as perguntas da fala', () => {
    const discovery = heuristicAnalysis(SPEECH, { type: 'discovery', focus: 'fechamento do mês' });
    const alignment = heuristicAnalysis(SPEECH, { type: 'alignment', focus: 'fechamento do mês' });

    expect(discovery.newQuestions[0].question).not.toEqual(alignment.newQuestions[0].question);
    expect(discovery.newQuestions.length).toBeGreaterThan(1);
    expect(alignment.newQuestions.some(q => /decidido|responsável|prazo/i.test(q.question))).toBe(true);
  });

  it('mudar o foco muda a pergunta de foco; sem foco, não há pergunta de foco', () => {
    const a = heuristicAnalysis(SPEECH, { focus: 'fechamento do mês' }).newQuestions[0].question;
    const b = heuristicAnalysis(SPEECH, { focus: 'repasse aos lojistas' }).newQuestions[0].question;

    expect(a).not.toEqual(b);
    expect(b).toContain('repasse aos lojistas');
    expect(heuristicAnalysis(SPEECH).newQuestions[0].question).not.toContain('fechamento do mês');
  });

  it('foco em branco é ignorado', () => {
    expect(heuristicAnalysis(SPEECH, { focus: '   ' }).newQuestions.map(q => q.question)).toEqual(
      heuristicAnalysis(SPEECH).newQuestions.map(q => q.question)
    );
  });
});
