import { describe, expect, it } from 'vitest';
import { buildOfflineBacklog } from './offlineBacklog';
import type { JTBDItem, PainPoint } from '../types/discovery';

const pain = (over: Partial<PainPoint> = {}): PainPoint => ({
  id: 'p1',
  description: 'O fechamento mensal demora três dias em planilhas',
  severity: 'high',
  quote: 'O fechamento mensal demora três dias',
  frequencyScore: 4,
  ...over
});
const jtbd = (over: Partial<JTBDItem> = {}): JTBDItem => ({
  id: 'j1',
  context: 'fechar o mês',
  job: 'fechar o mês sem planilhas',
  outcome: 'fechar em um dia',
  frequency: 'mensal',
  ...over
});
const build = (over: Partial<Parameters<typeof buildOfflineBacklog>[0]> = {}) =>
  buildOfflineBacklog({ projectContext: 'Projeto X - Descrição', transcript: '', painPoints: [], jtbds: [], ...over });

/** Textos fixos do antigo backlog de exemplo: nenhum pode aparecer no resultado offline. */
const FORBIDDEN = [
  'Fluxo Principal',
  'ÉPICO 01',
  'RICE 120',
  'Redução de 50%',
  'Zero bloqueios',
  'Sprint 1 a 3',
  'Usuários e stakeholders entrevistados',
  'Eliminação de retrabalho',
  'Simplificação e Automação da Etapa Crítica'
];

describe('buildOfflineBacklog', () => {
  it('cada dor vira um épico com feature e história derivados da dor, sem estimativas inventadas', () => {
    const result = build({ painPoints: [pain()] });

    expect(result.okrs).toEqual([]);
    expect(result.epics).toHaveLength(1);
    const epic = result.epics[0];
    expect(epic.title).toContain('fechamento mensal demora três dias');
    expect(epic.objective).toContain('fechamento mensal demora três dias');
    expect(epic.features).toHaveLength(1);
    const story = epic.features[0].userStories[0];
    expect(story.title).toContain('fechamento mensal demora três dias');
    expect(story.storyPoints).toBeUndefined();
    expect(story.tasks).toEqual([]);
    expect(epic.features[0].riceScore).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain('estimatedHours');
    for (const fixed of FORBIDDEN) expect(JSON.stringify(result)).not.toContain(fixed);
  });

  it('cada JTBD vira história com quero = job e para que = outcome', () => {
    const result = build({ jtbds: [jtbd()] });

    const story = result.epics[0].features[0].userStories[0];
    expect(story.title).toContain('fechar o mês sem planilhas');
    expect(story.iWantTo).toContain('fechar o mês sem planilhas');
    expect(story.soThat).toContain('fechar em um dia');
    expect(story.storyPoints).toBeUndefined();
    expect(story.tasks).toEqual([]);
  });

  it('cada item carrega a origem: a fala/dor real que o gerou', () => {
    const result = build({ painPoints: [pain()], jtbds: [jtbd()] });

    const stories = result.epics.flatMap(e => e.features.flatMap(f => f.userStories));
    expect(stories).toHaveLength(2);
    expect(stories[0].evidenceQuote?.text).toContain('fechamento mensal demora três dias');
    expect(stories[1].evidenceQuote?.text).toContain('fechar o mês sem planilhas');
    expect(result.epics[0].objective).toContain('fechamento mensal demora três dias');
  });

  it('sem dores nem JTBDs registrados, deriva dores da fala real com a heurística offline', () => {
    const result = build({ transcript: 'A planilha de fechamento trava todo dia e a gente confere linha por linha' });

    expect(result.epics.length).toBeGreaterThan(0);
    const serialized = JSON.stringify(result).toLowerCase();
    expect(serialized).toContain('planilha');
    for (const fixed of FORBIDDEN) expect(JSON.stringify(result)).not.toContain(fixed);
  });

  it('sem dores, JTBDs ou falas com sinal, nada é gerado', () => {
    const result = build({ transcript: 'Ontem fomos almoçar juntos' });

    expect(result.okrs).toEqual([]);
    expect(result.epics).toEqual([]);
    expect(result.prd.problemStatement).toBe('');
    expect(result.prd.targetAudience).toBe('');
    expect(result.prd.valueProposition).toBe('');
  });

  it('o PRD só preenche o problema com as dores reais; o resto fica vazio', () => {
    const result = build({ painPoints: [pain()], jtbds: [jtbd()] });

    expect(result.prd.title).toBe('PRD: Projeto X - Descrição');
    expect(result.prd.problemStatement).toContain('fechamento mensal demora três dias');
    expect(result.prd.problemStatement).toContain('fechar o mês sem planilhas');
    expect(result.prd.targetAudience).toBe('');
    expect(result.prd.valueProposition).toBe('');
    expect(result.prd.inScope).toEqual([]);
    expect(result.prd.successMetrics).toEqual([]);
    expect(result.prd.assumptions).toEqual([]);
    expect(result.prd.risksAndMitigations).toEqual([]);
  });

  it('dores repetidas entram uma vez só', () => {
    const result = build({ painPoints: [pain(), pain({ id: 'p2' }), pain({ id: 'p3', description: 'O FECHAMENTO MENSAL DEMORA TRÊS DIAS EM PLANILHAS' })] });

    expect(result.epics).toHaveLength(1);
  });

  it('nenhum texto fixo de exemplo aparece no resultado inteiro', () => {
    const result = build({ painPoints: [pain()], jtbds: [jtbd()], transcript: 'a planilha trava' });
    const serialized = JSON.stringify(result);

    for (const fixed of FORBIDDEN) expect(serialized).not.toContain(fixed);
    const stories = result.epics.flatMap(e => e.features.flatMap(f => f.userStories));
    expect(stories.every(s => s.storyPoints === undefined)).toBe(true);
    expect(result.epics.every(e => e.features.every(f => f.riceScore === undefined))).toBe(true);
  });
});
