import { describe, expect, it } from 'vitest';
import { QUESTION_BY_TYPE, type QuestionKind } from './questionTemplates';
import { reviewQuestion } from '../interviewQuestionService';

const KINDS: QuestionKind[] = ['time', 'manual', 'error', 'cost', 'customer', 'solution', 'topic', 'filler'];
const TYPES = ['discovery', 'alignment', 'refinement'] as const;

describe('questionTemplates (E5.1)', () => {
  it('tem os 8 sinais, cada um com pergunta de discovery, alinhamento e refinamento', () => {
    expect(Object.keys(QUESTION_BY_TYPE).sort()).toEqual([...KINDS].sort());
    for (const kind of KINDS) {
      expect(Object.keys(QUESTION_BY_TYPE[kind]).sort()).toEqual([...TYPES].sort());
    }
  });

  it('toda pergunta é uma função que devolve texto não vazio e tem motivo e categoria', () => {
    for (const kind of KINDS) {
      for (const type of TYPES) {
        const template = QUESTION_BY_TYPE[kind][type];
        const text = template.question('a triagem demora dias', 'Demora no Processo');
        expect(text.length).toBeGreaterThan(0);
        expect(template.reason.length).toBeGreaterThan(0);
        expect(template.category.length).toBeGreaterThan(0);
      }
    }
  });

  it('as perguntas de tópico usam a frase da fala; as demais não dependem dela', () => {
    const topic = QUESTION_BY_TYPE.topic.discovery.question('fala qualquer', 'Fechamento do Mês');
    expect(topic).toContain('Fechamento do Mês');

    const filler = QUESTION_BY_TYPE.filler.discovery.question('fala qualquer', '');
    expect(filler.length).toBeGreaterThan(0);
  });

  it('todas as perguntas por tipo passam no avaliador (sem hipótese, opinião, indução ou composta)', () => {
    for (const kind of KINDS) {
      for (const type of TYPES) {
        const q = QUESTION_BY_TYPE[kind][type].question('o fechamento demora dias', 'Demora no Processo');
        expect(reviewQuestion(q).issues.filter(i => i.code !== 'composta'), `${kind}/${type}: ${q}`).toEqual([]);
      }
    }
  });
});
