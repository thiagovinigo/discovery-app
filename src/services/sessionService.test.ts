import { beforeEach, describe, expect, it } from 'vitest';
import { storageService } from './storageService';
import {
  applyLiveAnalysis,
  appendSegment,
  appendSegments,
  closeMeeting,
  editMindMap,
  getActiveSessionContext,
  getLiveAutoInterval,
  markQuestionAsked,
  proposeFocusQuestions,
  recordIncomingSegment,
  refreshLivePanels,
  setLiveAutoInterval,
  setSessionFocus,
  shouldAutoUpdateLiveRoom
} from './sessionService';
import type { AnalysisResponse } from './geminiService';
import type { TranscriptSegment } from '../types/discovery';

const segment = (n: number): TranscriptSegment => ({
  id: `seg-${n}`,
  speaker: 'Usuário / Stakeholder',
  text: `fala ${n}`,
  timestamp: '00:00',
  isFinal: true,
});

const emptyAnalysis = (): AnalysisResponse => ({
  newQuestions: [],
  newPainPoints: [],
  newJtbds: [],
  newMindMapNodes: [],
  newUserFlowSteps: [],
});

const question = (text: string) => ({
  id: `q-${text}`, question: text, reason: 'r', category: 'mom_test' as const, asked: false, timestamp: '00:00',
});
const pain = (description: string) => ({ id: `p-${description}`, description, severity: 'high' }) as never;
const jtbd = (job: string) => ({ id: `j-${job}`, job, context: 'c', outcome: 'o' }) as never;
const node = (label: string) => ({ id: `n-${label}`, label, type: 'pain' as const, x: 1, y: 1 });
const step = (title: string) => ({
  id: `s-${title}`, stepNumber: 0, title, actor: 'a', systemAction: 's', frictionLevel: 'smooth' as const,
});

let projectId: string;
let sessionId: string;

const currentSession = () =>
  storageService.getAllProjects().find(p => p.id === projectId)!.sessions.find(s => s.id === sessionId)!;

beforeEach(() => {
  localStorage.clear();
  const project = storageService.createNewProject('Projeto', 'Desc');
  projectId = project.id;
  sessionId = storageService.createNewSession(projectId, 'Entrevista').id;
});

describe('appendSegment', () => {
  it('adiciona a fala ao fim da transcrição e persiste', () => {
    appendSegment(projectId, sessionId, segment(1));

    expect(currentSession().rawTranscript.map(s => s.id)).toEqual(['seg-1']);
  });

  it('não perde nenhuma de 50 falas seguidas, em ordem (E3.1)', () => {
    for (let n = 1; n <= 50; n++) appendSegment(projectId, sessionId, segment(n));

    const ids = currentSession().rawTranscript.map(s => s.id);
    expect(ids).toHaveLength(50);
    expect(ids[0]).toBe('seg-1');
    expect(ids[49]).toBe('seg-50');
  });

  it('devolve undefined e não altera nada quando o projeto ou a sessão não existem', () => {
    expect(appendSegment('nao-existe', sessionId, segment(1))).toBeUndefined();
    expect(appendSegment(projectId, 'nao-existe', segment(1))).toBeUndefined();
    expect(currentSession().rawTranscript).toEqual([]);
  });

  it('não mexe nas outras sessões do projeto', () => {
    const other = storageService.createNewSession(projectId, 'Outra');

    appendSegment(projectId, sessionId, segment(1));

    const otherSaved = storageService.getAllProjects().find(p => p.id === projectId)!.sessions.find(s => s.id === other.id)!;
    expect(otherSaved.rawTranscript).toEqual([]);
  });
});

describe('getActiveSessionContext', () => {
  it('devolve o projeto ativo e a sessão marcada como ativa', () => {
    const other = storageService.createNewSession(projectId, 'Outra'); // vira a ativa

    const context = getActiveSessionContext();

    expect(context?.project.id).toBe(projectId);
    expect(context?.session.id).toBe(other.id);
  });

  it('sem sessão ativa marcada, cai na primeira sessão do projeto', () => {
    storageService.updateProject(projectId, p => ({ ...p, activeSessionId: undefined }));

    expect(getActiveSessionContext()?.session.id).toBe(sessionId);
  });

  it('devolve null quando o projeto ativo não tem sessões', () => {
    const empty = storageService.createNewProject('Sem sessões', '');

    expect(getActiveSessionContext()).toBeNull();
    expect(storageService.getActiveProject()?.id).toBe(empty.id);
  });

  it('devolve null quando não há nenhum projeto', () => {
    storageService.clearAllProjects();

    expect(getActiveSessionContext()).toBeNull();
  });
});

describe('appendSegments', () => {
  it('acrescenta várias falas de uma vez, em ordem, depois das que já existem', () => {
    appendSegment(projectId, sessionId, segment(0));

    appendSegments(projectId, sessionId, [segment(1), segment(2), segment(3)]);

    expect(currentSession().rawTranscript.map(s => s.id)).toEqual(['seg-0', 'seg-1', 'seg-2', 'seg-3']);
  });

  it('uma lista vazia não altera a transcrição', () => {
    appendSegment(projectId, sessionId, segment(1));

    appendSegments(projectId, sessionId, []);

    expect(currentSession().rawTranscript).toHaveLength(1);
  });

  it('devolve undefined quando o projeto ou a sessão não existem', () => {
    expect(appendSegments('nao-existe', sessionId, [segment(1)])).toBeUndefined();
    expect(appendSegments(projectId, 'nao-existe', [segment(1)])).toBeUndefined();
  });
});

describe('markQuestionAsked', () => {
  it('marca só a pergunta indicada como feita e persiste', () => {
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newQuestions: [question('A'), question('B')] });

    markQuestionAsked(projectId, sessionId, 'q-A');

    const byText = Object.fromEntries(currentSession().liveQuestions.map(q => [q.question, q.asked]));
    expect(byText).toEqual({ A: true, B: false });
  });

  it('é idempotente: marcar de novo não muda nada', () => {
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newQuestions: [question('A')] });

    markQuestionAsked(projectId, sessionId, 'q-A');
    markQuestionAsked(projectId, sessionId, 'q-A');

    expect(currentSession().liveQuestions).toHaveLength(1);
    expect(currentSession().liveQuestions[0].asked).toBe(true);
  });

  it('devolve undefined quando a sessão não existe', () => {
    expect(markQuestionAsked(projectId, 'nao-existe', 'q-A')).toBeUndefined();
  });
});

describe('applyLiveAnalysis', () => {
  it('uma análise tardia não apaga falas gravadas enquanto a IA respondia (E3.1)', () => {
    appendSegment(projectId, sessionId, segment(1));
    // a IA ainda está analisando a fala 1; o usuário continua falando
    for (let n = 2; n <= 50; n++) appendSegment(projectId, sessionId, segment(n));

    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newQuestions: [question('Por quê?')] });

    const session = currentSession();
    expect(session.rawTranscript).toHaveLength(50);
    expect(session.liveQuestions.map(q => q.question)).toEqual(['Por quê?']);
  });

  it('ignora perguntas, dores e jobs repetidos, sem diferenciar maiúsculas', () => {
    applyLiveAnalysis(projectId, sessionId, {
      ...emptyAnalysis(),
      newQuestions: [question('Quanto custa?')],
      newPainPoints: [pain('Planilha trava')],
      newJtbds: [jtbd('Fechar o mês')],
    });
    applyLiveAnalysis(projectId, sessionId, {
      ...emptyAnalysis(),
      newQuestions: [question('  QUANTO CUSTA?  ')],
      newPainPoints: [pain('planilha TRAVA')],
      newJtbds: [jtbd('fechar o mês')],
    });

    const session = currentSession();
    expect(session.liveQuestions).toHaveLength(1);
    expect(session.painPoints).toHaveLength(1);
    expect(session.jtbds).toHaveLength(1);
  });

  it('coloca perguntas novas no topo e dores novas no fim', () => {
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newQuestions: [question('A')], newPainPoints: [pain('p1')] });
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newQuestions: [question('B')], newPainPoints: [pain('p2')] });

    const session = currentSession();
    expect(session.liveQuestions.map(q => q.question)).toEqual(['B', 'A']);
    expect(session.painPoints.map(p => p.description)).toEqual(['p1', 'p2']);
  });

  it('liga cada nó novo do mapa mental à raiz e não repete rótulos', () => {
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newMindMapNodes: [node('Dor X')] });
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newMindMapNodes: [node('dor x'), node('Dor Y')] });

    const session = currentSession();
    const root = session.mindMapNodes.find(n => n.type === 'root')!;
    expect(session.mindMapNodes.map(n => n.label)).toEqual([root.label, 'Dor X', 'Dor Y']);
    expect(session.mindMapEdges).toHaveLength(2);
    expect(session.mindMapEdges.every(e => e.source === root.id)).toBe(true);
  });

  it('cria a raiz do mapa quando a sessão veio sem ela', () => {
    storageService.updateProject(projectId, p => ({
      ...p,
      sessions: p.sessions.map(s => (s.id === sessionId ? { ...s, mindMapNodes: [] } : s)),
    }));

    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newMindMapNodes: [node('Dor X')] });

    const session = currentSession();
    expect(session.mindMapNodes[0].type).toBe('root');
    expect(session.mindMapEdges[0].source).toBe(session.mindMapNodes[0].id);
  });

  it('numera as etapas novas do fluxo em sequência e ignora títulos repetidos', () => {
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newUserFlowSteps: [step('Abrir'), step('Enviar')] });
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newUserFlowSteps: [step('ABRIR'), step('Revisar')] });

    expect(currentSession().userFlowSteps.map(s => [s.title, s.stepNumber])).toEqual([
      ['Abrir', 1], ['Enviar', 2], ['Revisar', 3],
    ]);
  });

  it('devolve undefined quando a sessão não existe', () => {
    expect(applyLiveAnalysis(projectId, 'nao-existe', emptyAnalysis())).toBeUndefined();
  });

  it('acrescenta perguntas pelo que a conversa ainda não respondeu em cada assunto', () => {
    appendSegments(projectId, sessionId, [
      { ...segment(1), text: 'O cadastro de fornecedores é um problema' },
      { ...segment(2), text: 'O cadastro de fornecedores incomoda muito' },
    ]);

    applyLiveAnalysis(projectId, sessionId, emptyAnalysis());

    const questions = currentSession().liveQuestions.filter(q => q.id.startsWith('tq-'));
    expect(questions.length).toBeGreaterThan(0);
    expect(questions.every(q => q.question.toLowerCase().includes('cadastro'))).toBe(true);
  });

  it('acrescenta pergunta de aprofundamento ancorada na última fala do entrevistado', () => {
    appendSegments(projectId, sessionId, [
      { ...segment(1), text: 'Os relatórios sempre chegam errados do financeiro' },
    ]);

    applyLiveAnalysis(projectId, sessionId, emptyAnalysis());

    const followUp = currentSession().liveQuestions.find(q => q.id.startsWith('fu-'));
    expect(followUp?.question).toContain('sempre chegam errados');
    expect(followUp?.question).toMatch(/última vez/i);
  });

  it('mantém como vieram as perguntas da própria análise (o filtro de subjetivas fica no geminiService)', () => {
    applyLiveAnalysis(projectId, sessionId, { ...emptyAnalysis(), newQuestions: [question('Quanto custa?')] });

    expect(currentSession().liveQuestions.map(q => q.question)).toContain('Quanto custa?');
  });

  it('não repete as perguntas por tópico numa segunda análise', () => {
    appendSegments(projectId, sessionId, [
      { ...segment(1), text: 'O cadastro de fornecedores é um problema' },
      { ...segment(2), text: 'O cadastro de fornecedores incomoda muito' },
    ]);

    applyLiveAnalysis(projectId, sessionId, emptyAnalysis());
    const once = currentSession().liveQuestions.length;
    applyLiveAnalysis(projectId, sessionId, emptyAnalysis());

    expect(currentSession().liveQuestions).toHaveLength(once);
  });
});

describe('closeMeeting', () => {
  const talkAbout = () => appendSegments(projectId, sessionId, [
    { ...segment(1), text: 'Primeiro eu baixo o extrato do banco' },
    { ...segment(2), text: 'Depois confiro cada linha, a fórmula quebra toda semana' },
    { ...segment(3), text: 'Ficou decidido que vamos adotar a conciliação automática' },
  ]);

  it('gera a ata e atualiza mapa e jornada com o que foi dito', () => {
    talkAbout();

    closeMeeting(projectId, sessionId);

    const session = currentSession();
    expect(session.minutes?.decisions).toHaveLength(1);
    expect(session.userFlowSteps.length).toBe(2);
    expect(session.mindMapNodes.some(n => n.type === 'topic')).toBe(true);
  });

  it('devolve undefined quando a sessão não existe', () => {
    expect(closeMeeting(projectId, 'nao-existe')).toBeUndefined();
  });
});

describe('E12.4: atualização automática ao vivo a cada N falas e modo pausado', () => {
  it('shouldAutoUpdateLiveRoom respeita o intervalo configurado e o modo pausado', () => {
    expect(shouldAutoUpdateLiveRoom(1, 2, false)).toBe(false);
    expect(shouldAutoUpdateLiveRoom(2, 2, false)).toBe(true);
    expect(shouldAutoUpdateLiveRoom(4, 2, false)).toBe(true);
    expect(shouldAutoUpdateLiveRoom(2, 2, true)).toBe(false);
  });

  it('getLiveAutoInterval e setLiveAutoInterval persistem o intervalo (padrão 2)', () => {
    expect(getLiveAutoInterval()).toBe(2);
    setLiveAutoInterval(3);
    expect(getLiveAutoInterval()).toBe(3);
  });

  it('recordIncomingSegment atualiza mapa, jornada, story map e perguntas automaticamente a cada N falas sem clique', () => {
    const r1 = recordIncomingSegment(
      projectId,
      sessionId,
      { ...segment(1), text: 'Primeiro recebemos o pedido de compra dos clientes corporativos' },
      { autoInterval: 2, paused: false }
    );
    expect(r1.triggeredAutoUpdate).toBe(false);

    const r2 = recordIncomingSegment(
      projectId,
      sessionId,
      { ...segment(2), text: 'Depois conferimos os pedidos de compra e sempre atrasa duas horas' },
      { autoInterval: 2, paused: false }
    );
    expect(r2.triggeredAutoUpdate).toBe(true);

    const session = currentSession();
    expect(session.userFlowSteps.length).toBeGreaterThanOrEqual(2);
    expect(session.mindMapNodes.some(n => n.type === 'topic')).toBe(true);
    expect((session.storyMapCards ?? []).length).toBeGreaterThan(0);
    expect(session.liveQuestions.length).toBeGreaterThan(0);
  });

  it('no modo pausado (Bate-Papo), grava a fala mas não dispara atualização automática nem chama IA', () => {
    const r1 = recordIncomingSegment(
      projectId,
      sessionId,
      { ...segment(1), text: 'Primeiro abrimos o painel' },
      { autoInterval: 1, paused: true }
    );
    expect(r1.triggeredAutoUpdate).toBe(false);
    expect(currentSession().rawTranscript).toHaveLength(1);
    expect(currentSession().userFlowSteps).toHaveLength(0);
  });

  it('refreshLivePanels sincroniza perguntas, mapa, jornada e story map sem IA', () => {
    appendSegments(projectId, sessionId, [
      { ...segment(1), text: 'Primeiro cadastramos o prontuário médico do paciente' },
      { ...segment(2), text: 'Depois revisamos o prontuário médico e sempre dá erro no convênio' }
    ]);

    refreshLivePanels(projectId, sessionId);

    const session = currentSession();
    expect(session.userFlowSteps.length).toBe(2);
    expect(session.mindMapNodes.some(n => n.type === 'topic')).toBe(true);
  });
});

describe('setSessionFocus (E7.3)', () => {
  it('salva o foco aparado e sessões antigas seguem sem foco', () => {
    expect(currentSession().focus).toBeUndefined();

    setSessionFocus(projectId, sessionId, '  decidir o prazo do fechamento  ');

    expect(currentSession().focus).toBe('decidir o prazo do fechamento');
  });

  it('foco vazio limpa o foco, sem inventar texto', () => {
    setSessionFocus(projectId, sessionId, 'decidir o prazo');
    setSessionFocus(projectId, sessionId, '   ');

    expect(currentSession().focus).toBeUndefined();
  });

  it('não mexe nas outras sessões e devolve undefined quando a sessão não existe', () => {
    const otherId = storageService.createNewSession(projectId, 'Outra').id;
    setSessionFocus(projectId, sessionId, 'foco da primeira');

    expect(storageService.getAllProjects().find(p => p.id === projectId)!.sessions.find(s => s.id === otherId)!.focus).toBeUndefined();
    expect(setSessionFocus(projectId, 'nao-existe', 'x')).toBeUndefined();
  });
});

describe('proposeFocusQuestions (E7.3)', () => {
  const withFocus = (focus: string, type: 'discovery' | 'alignment' | 'refinement' = 'discovery') => {
    editMindMap(projectId, sessionId, s => ({ ...s, type, focus }));
  };

  it('acrescenta as perguntas do foco no topo da lista, sem apagar as anteriores', () => {
    appendSegment(projectId, sessionId, { ...segment(1), text: 'O cadastro de fornecedores é um problema' });
    refreshLivePanels(projectId, sessionId);
    const before = currentSession().liveQuestions.map(q => q.id);
    withFocus('fechamento do mês');

    proposeFocusQuestions(projectId, sessionId);

    const after = currentSession().liveQuestions;
    expect(after.length).toBeGreaterThan(before.length);
    expect(after.slice(0, after.length - before.length).every(q => q.question.includes('fechamento do mês'))).toBe(true);
    expect(after.slice(after.length - before.length).map(q => q.id)).toEqual(before);
  });

  it('sem foco, não acrescenta nada', () => {
    expect(proposeFocusQuestions(projectId, sessionId)).toBeDefined();
    expect(currentSession().liveQuestions).toEqual([]);
  });

  it('chamar de novo não duplica: as perguntas do foco já estão na lista', () => {
    withFocus('fechamento do mês');
    proposeFocusQuestions(projectId, sessionId);
    const first = currentSession().liveQuestions.map(q => q.id);

    proposeFocusQuestions(projectId, sessionId);

    expect(currentSession().liveQuestions.map(q => q.id)).toEqual(first);
  });

  it('mudar o foco propõe perguntas novas, sem apagar as do foco anterior', () => {
    withFocus('fechamento do mês');
    proposeFocusQuestions(projectId, sessionId);
    withFocus('repasse aos lojistas');

    proposeFocusQuestions(projectId, sessionId);

    const questions = currentSession().liveQuestions.map(q => q.question);
    expect(questions.some(q => q.includes('fechamento do mês'))).toBe(true);
    expect(questions.some(q => q.includes('repasse aos lojistas'))).toBe(true);
  });

  it('as perguntas do foco seguem o tipo da sessão', () => {
    withFocus('fechamento do mês', 'alignment');

    proposeFocusQuestions(projectId, sessionId);

    expect(currentSession().liveQuestions.some(q => /decidido|responsável|prazo/i.test(q.question))).toBe(true);
  });

  it('devolve undefined quando a sessão não existe', () => {
    expect(proposeFocusQuestions(projectId, 'nao-existe')).toBeUndefined();
  });
});

describe('closeMeeting por tipo de conversa (E7.4)', () => {
  const talkAbout = () => appendSegments(projectId, sessionId, [
    { ...segment(1), text: 'Primeiro eu baixo o extrato do banco' },
    { ...segment(2), text: 'Depois confiro cada linha, a fórmula quebra toda semana' },
    { ...segment(3), text: 'Ficou decidido que vamos adotar a conciliação automática' },
    { ...segment(4), text: 'Eu vou mandar o relatório até sexta' },
  ]);

  it('alinhamento: as decisões da ata entram no Decision Log, com a ata e as ações combinadas', () => {
    editMindMap(projectId, sessionId, s => ({ ...s, type: 'alignment' }));
    talkAbout();

    closeMeeting(projectId, sessionId);

    const project = storageService.getAllProjects().find(p => p.id === projectId)!;
    const session = project.sessions.find(s => s.id === sessionId)!;
    expect(session.minutes?.decisions).toHaveLength(1);
    expect(session.minutes?.actionItems.length).toBeGreaterThan(0);
    expect(project.decisionLog).toHaveLength(1);
    expect(project.decisionLog[0]).toMatchObject({
      decision: expect.stringContaining('conciliação automática'),
      status: 'approved'
    });
    expect(project.decisionLog[0].context).toContain(session.title);
  });

  it('alinhamento: encerrar duas vezes não duplica a decisão no Decision Log', () => {
    editMindMap(projectId, sessionId, s => ({ ...s, type: 'alignment' }));
    talkAbout();

    closeMeeting(projectId, sessionId);
    closeMeeting(projectId, sessionId);

    expect(storageService.getAllProjects().find(p => p.id === projectId)!.decisionLog).toHaveLength(1);
  });

  it('discovery: a ata registra a decisão, mas o Decision Log não ganha entrada (a saída é dores, JTBD e mapa)', () => {
    editMindMap(projectId, sessionId, s => ({
      ...s,
      painPoints: [{ id: 'p1', description: 'Fechamento demora dias', severity: 'high', frequencyScore: 4 }],
      jtbds: [{ id: 'j1', context: 'No fechamento', job: 'Fechar sem planilha', outcome: 'Ganhar tempo', frequency: 'Mensal' }]
    }));
    talkAbout();

    closeMeeting(projectId, sessionId);

    const project = storageService.getAllProjects().find(p => p.id === projectId)!;
    const session = project.sessions.find(s => s.id === sessionId)!;
    expect(session.minutes?.decisions).toHaveLength(1);
    expect(session.painPoints).toHaveLength(1);
    expect(session.jtbds).toHaveLength(1);
    expect(session.mindMapNodes.some(n => n.type === 'topic')).toBe(true);
    expect(project.decisionLog).toEqual([]);
  });

  it('refinamento: o encerramento gera ata e mapa, e o backlog continua pela revisão (nada entra direto)', () => {
    editMindMap(projectId, sessionId, s => ({ ...s, type: 'refinement' }));
    talkAbout();

    closeMeeting(projectId, sessionId);

    const project = storageService.getAllProjects().find(p => p.id === projectId)!;
    const session = project.sessions.find(s => s.id === sessionId)!;
    expect(session.minutes).toBeDefined();
    expect(project.epics).toEqual([]);
    expect(project.decisionLog).toEqual([]);
  });
});
