import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSessionActions } from './sessionActions';
import { storageService } from '../services/storageService';
import { geminiService } from '../services/geminiService';
import { appendSegment } from '../services/sessionService';
import { runAssistant } from '../services/assistantService';
import { generateMinutesWithAI } from '../services/minutesService';
import { generateJourneyWithAI } from '../services/journeyService';
import { generatePrototypeWithAI } from '../services/prototypeService';
import { loadPendingReview, savePendingReview } from './pendingReviewStore';
import type { Proposal } from '../services/backlogProposals';
import type { DiscoveryProject, Epic, MeetingSession } from '../types/discovery';

vi.mock('../services/geminiService', () => ({ geminiService: { generateFullBacklogAndPRD: vi.fn() } }));

vi.mock('../services/assistantService', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/assistantService')>();
  return { ...actual, runAssistant: vi.fn() };
});
vi.mock('../services/minutesService', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/minutesService')>();
  return { ...actual, generateMinutesWithAI: vi.fn() };
});
vi.mock('../services/journeyService', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/journeyService')>();
  return { ...actual, generateJourneyWithAI: vi.fn() };
});
vi.mock('../services/prototypeService', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/prototypeService')>();
  return { ...actual, generatePrototypeWithAI: vi.fn() };
});

const runAssistantMock = vi.mocked(runAssistant);
const generateMinutesAIMock = vi.mocked(generateMinutesWithAI);
const generateJourneyAIMock = vi.mocked(generateJourneyWithAI);
const generatePrototypeAIMock = vi.mocked(generatePrototypeWithAI);
const generateMock = vi.mocked(geminiService.generateFullBacklogAndPRD);

const loadProject = (): DiscoveryProject => storageService.getAllProjects()[0];
const loadSession = (): MeetingSession => loadProject().sessions[0];

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  runAssistantMock.mockResolvedValue(undefined);
  // Sem chave, a geração real devolveria o mock offline: o padrão aqui é o mesmo, sem pacote automático.
  generateMock.mockReset();
  generateMock.mockResolvedValue({ okrs: [], epics: [], prd: {} as never, source: 'offline' } as never);
});

const setup = () => {
  const project = storageService.createNewProject('Meu produto', 'Descrição do produto');
  const session = storageService.createNewSession(project.id, 'Entrevista');
  return { projectId: project.id, sessionId: session.id };
};

const seedSegment = (text: string, speaker: 'Entrevistador (PM)' | 'Usuário / Stakeholder' = 'Usuário / Stakeholder') =>
  appendSegment(loadProject().id, loadSession().id, {
    id: `seg-${Math.random().toString(36).slice(2, 8)}`,
    speaker,
    text,
    timestamp: '10:00',
    isFinal: true
  });

/** Etapas da jornada para o protótipo nascer com telas (sem depender da análise da transcrição). */
const seedSteps = (titles: string[]) => {
  storageService.updateProject(loadProject().id, p => ({
    ...p,
    sessions: p.sessions.map(s =>
      s.id === loadSession().id
        ? {
            ...s,
            userFlowSteps: titles.map((title, i) => ({
              id: `st-${i + 1}`,
              stepNumber: i + 1,
              title,
              actor: 'Analista',
              systemAction: '',
              frictionLevel: 'smooth' as const
            }))
          }
        : s
    )
  }));
};

const seedQuestion = (question = 'Quando foi a última vez que isso aconteceu?') => {
  storageService.updateProject(loadProject().id, p => ({
    ...p,
    sessions: p.sessions.map(s =>
      s.id === loadSession().id
        ? {
            ...s,
            liveQuestions: [
              ...s.liveQuestions,
              { id: 'q-1', question, reason: 'Caso recente', category: 'mom_test', asked: false, timestamp: '10:00:00' }
            ]
          }
        : s
    )
  }));
};

const actions = (overrides?: Partial<Parameters<typeof createSessionActions>[0]>) => {
  const deps = {
    project: loadProject(),
    session: loadSession(),
    refresh: vi.fn(),
    saveProject: (p: DiscoveryProject) => storageService.saveActiveProject(p),
    showNotice: vi.fn(),
    setPendingReview: vi.fn(),
    openBacklog: vi.fn(),
    setActiveRightTab: vi.fn(),
    isRecording: false,
    stopRecording: vi.fn(),
    setAssistantBusy: vi.fn(),
    setGeneratingPrototype: vi.fn(),
    ...overrides
  };
  return { ...createSessionActions(deps), deps };
};

describe('createSessionActions: perguntas e assistente (E4.3 parte 3)', () => {
  it('marca uma pergunta do prompter como feita', () => {
    setup();
    seedQuestion();
    const { handleMarkQuestionAsked, deps } = actions();

    handleMarkQuestionAsked('q-1');

    expect(loadSession().liveQuestions[0].asked).toBe(true);
    expect(deps.refresh).toHaveBeenCalled();
  });

  it('marca a próxima pergunta pendente e devolve true', () => {
    setup();
    seedQuestion();
    const { handleMarkNextQuestion } = actions();

    expect(handleMarkNextQuestion()).toBe(true);
    expect(loadSession().liveQuestions[0].asked).toBe(true);
  });

  it('sem pergunta pendente, não marca nada e devolve false', () => {
    setup();
    const { handleMarkNextQuestion, deps } = actions();

    expect(handleMarkNextQuestion()).toBe(false);
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it('muda o tipo da sessão e atualiza a tela', () => {
    setup();
    const { handleChangeSessionType, deps } = actions();

    handleChangeSessionType(loadSession().id, 'alignment');

    expect(loadSession().type).toBe('alignment');
    expect(deps.refresh).toHaveBeenCalled();
  });

  it('salvar o foco avisa, e limpar o foco avisa que foi removido', () => {
    setup();
    const { handleChangeSessionFocus, deps } = actions();

    handleChangeSessionFocus(loadSession().id, 'fechamento do mês');
    expect(loadSession().focus).toBe('fechamento do mês');
    expect(deps.showNotice).toHaveBeenCalledWith('success', 'Foco da sessão atualizado.');

    handleChangeSessionFocus(loadSession().id, '   ');
    expect(loadSession().focus).toBeUndefined();
    expect(deps.showNotice).toHaveBeenCalledWith('success', 'Foco da sessão removido.');
  });

  it('propor perguntas do foco acrescenta perguntas e avisa quantas', () => {
    setup();
    storageService.updateProject(loadProject().id, p => ({
      ...p,
      sessions: p.sessions.map(s => (s.id === loadSession().id ? { ...s, focus: 'fechamento do mês' } : s))
    }));
    const { handleProposeFocusQuestions, deps } = actions();

    handleProposeFocusQuestions(loadSession().id);

    expect(loadSession().liveQuestions.length).toBeGreaterThan(0);
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('pergunta(s) sobre o foco'));
  });

  it('ligar e desligar o assistente avisa o estado', () => {
    setup();
    const { handleToggleAssistant, deps } = actions();

    handleToggleAssistant(loadSession().id, true);
    expect(loadSession().assistant?.enabled).toBe(true);
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('Assistente ligado'));

    handleToggleAssistant(loadSession().id, false);
    expect(loadSession().assistant?.enabled).toBe(false);
  });

  it('rodar o assistente agora atualiza a tela e desliga o ocupado ao fim', async () => {
    setup();
    seedSegment('a gente trava todo dia no fechamento');
    runAssistantMock.mockResolvedValue(loadProject());
    const { handleRunAssistantNow, deps } = actions();

    await handleRunAssistantNow(loadSession().id);

    expect(runAssistantMock).toHaveBeenCalledWith(loadProject().id, loadSession().id, { force: true });
    expect(deps.refresh).toHaveBeenCalled();
    expect(deps.setAssistantBusy).toHaveBeenCalledWith(false);
  });

  it('rodar o assistente sem falas avisa que não há nada para analisar', async () => {
    setup();
    runAssistantMock.mockResolvedValue(undefined);
    const { handleRunAssistantNow, deps } = actions();

    await handleRunAssistantNow(loadSession().id);

    expect(deps.showNotice).toHaveBeenCalledWith('info', 'Não há falas para o assistente analisar ainda.');
    expect(deps.setAssistantBusy).toHaveBeenCalledWith(false);
  });
});

describe('createSessionActions: ciclo de vida da sessão (E4.3 parte 3)', () => {
  it('iniciar a primeira sessão cria uma sala nova', () => {
    setup();
    const { handleStartFirstSession, deps } = actions();

    handleStartFirstSession();

    expect(loadProject().sessions).toHaveLength(2);
    expect(deps.refresh).toHaveBeenCalled();
  });

  it('limpar a transcrição apaga falas, dores e perguntas, mas mantém a raiz do mapa', () => {
    setup();
    seedSegment('a gente trava todo dia');
    seedQuestion();
    const { handleClearCurrentSessionTranscript, deps } = actions();

    handleClearCurrentSessionTranscript();

    const session = loadSession();
    expect(session.rawTranscript).toEqual([]);
    expect(session.liveQuestions).toEqual([]);
    expect(session.mindMapNodes).toHaveLength(1);
    expect(session.mindMapNodes[0].type).toBe('root');
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('limpos'));
  });

  it('criar, selecionar e renomear salas', () => {
    setup();
    const { handleCreateSession, deps } = actions();

    handleCreateSession('Alinhamento semanal', []);
    const created = loadProject().sessions.find(s => s.id === loadProject().activeSessionId)!;
    expect(created.title).toBe('Alinhamento semanal');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('criada e ativa'));

    // A fábrica é recriada a cada render do App: depois de criar a sala, o projeto novo entra nas deps.
    const { handleSelectSession, handleRenameSession } = actions();

    handleSelectSession(created.id);
    expect(loadProject().activeSessionId).toBe(created.id);

    handleRenameSession(created.id, 'Alinhamento de segunda');
    expect(loadProject().sessions.find(s => s.id === created.id)?.title).toBe('Alinhamento de segunda');
  });

  it('encerrar a reunião para a gravação, gera a ata e abre a aba de atas', () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    const stopRecording = vi.fn();
    const { handleEndMeeting, deps } = actions({ isRecording: true, stopRecording });

    handleEndMeeting();

    expect(stopRecording).toHaveBeenCalledTimes(1);
    expect(loadSession().minutes).toBeDefined();
    expect(deps.setActiveRightTab).toHaveBeenCalledWith('minutes');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Reunião encerrada'));
  });

  it('encerrar sem gravação ligada não tenta parar nada', () => {
    setup();
    const stopRecording = vi.fn();
    const { handleEndMeeting } = actions({ isRecording: false, stopRecording });

    handleEndMeeting();

    expect(stopRecording).not.toHaveBeenCalled();
  });
});

describe('createSessionActions: mapa, jornada, ata e protótipo (E4.3 parte 3)', () => {
  it('atualizar o mapa mental a partir do que foi dito', () => {
    setup();
    seedSegment('a gente trava todo dia no fechamento, é um caos');
    const { handleRefreshMap, deps } = actions();

    handleRefreshMap();

    expect(loadSession().mindMapNodes.length).toBeGreaterThan(1);
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Mapa mental atualizado'));
  });

  it('gerar a ata a partir da conversa', () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    const { handleGenerateMinutes, deps } = actions();

    handleGenerateMinutes();

    expect(loadSession().minutes).toBeDefined();
    expect(deps.showNotice).toHaveBeenCalledWith('success', 'Ata gerada a partir da conversa.');
  });

  it('enriquecer a ata com IA aplica o resultado e avisa', async () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    const minutes = loadSession().minutes;
    generateMinutesAIMock.mockResolvedValue({
      ...(minutes ?? {
        generatedAt: new Date().toISOString(),
        participants: [],
        summary: '',
        topics: [],
        decisions: [],
        actionItems: [],
        openQuestions: [],
        painPoints: [],
        jobs: []
      }),
      decisions: [{ text: 'Adiar o lançamento', speaker: 'Usuário / Stakeholder', timestamp: '10:00' }]
    });
    const { handleGenerateMinutesAI, deps } = actions();

    await handleGenerateMinutesAI();

    expect(generateMinutesAIMock).toHaveBeenCalledTimes(1);
    expect(loadSession().minutes?.decisions.map(d => d.text)).toContain('Adiar o lançamento');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Ata enriquecida'));
  });

  it('atualizar a jornada a partir da sequência contada', () => {
    setup();
    seedSegment('primeiro a gente abre a planilha, depois confere linha por linha, por fim fecha o lote');
    const { handleRefreshJourney, deps } = actions();

    handleRefreshJourney();

    expect(loadSession().userFlowSteps.length).toBeGreaterThan(0);
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Jornada'));
  });

  it('enriquecer a jornada com IA sincroniza o story map junto', async () => {
    setup();
    const session = loadSession();
    generateJourneyAIMock.mockResolvedValue({
      ...session,
      userFlowSteps: [
        {
          id: 'jf-1',
          stepNumber: 1,
          title: 'Abrir a planilha',
          actor: 'Usuário',
          systemAction: 'Abrir',
          frictionLevel: 'warning' as const
        }
      ]
    });
    const { handleRefreshJourneyAI, deps } = actions();

    await handleRefreshJourneyAI();

    expect(generateJourneyAIMock).toHaveBeenCalledTimes(1);
    expect(loadSession().userFlowSteps.map(s => s.title)).toContain('Abrir a planilha');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('enriquecidos'));
  });

  it('enviar o story map para revisão sem cartões avisa que não há propostas', () => {
    setup();
    const { handleProposeStoryMapToBacklog, deps } = actions();

    handleProposeStoryMapToBacklog('mvp');

    expect(deps.setPendingReview).not.toHaveBeenCalled();
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('Nenhuma proposta nova'));
  });

  it('enviar o story map com cartões abre a revisão do backlog', () => {
    setup();
    storageService.updateProject(loadProject().id, p => ({
      ...p,
      sessions: p.sessions.map(s =>
        s.id === loadSession().id
          ? {
              ...s,
              userFlowSteps: [
                {
                  id: 'jf-1',
                  stepNumber: 1,
                  title: 'Abrir a planilha',
                  actor: 'Usuário',
                  systemAction: 'Abrir',
                  frictionLevel: 'smooth' as const
                }
              ],
              storyMapCards: [
                {
                  id: 'sm-1',
                  stepId: 'jf-1',
                  title: 'Ver o extrato',
                  asA: 'Analista',
                  iWantTo: 'ver o extrato',
                  soThat: 'conferir o lote',
                  release: 'mvp' as const
                }
              ]
            }
          : s
      )
    }));
    const { handleProposeStoryMapToBacklog, deps } = actions();

    handleProposeStoryMapToBacklog('mvp');

    expect(deps.setPendingReview).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: loadProject().id, sessionId: loadSession().id })
    );
    expect(deps.openBacklog).toHaveBeenCalledTimes(1);
  });

  it('nó do mapa mental já no backlog não gera proposta nova', () => {
    setup();
    const { handleProposeMindMapNodeToBacklog, deps } = actions();

    handleProposeMindMapNodeToBacklog('node-root');

    expect(deps.setPendingReview).not.toHaveBeenCalled();
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('já consta no backlog'));
  });

  it('nó de dor do mapa mental vira proposta de história', () => {
    setup();
    storageService.updateProject(loadProject().id, p => ({
      ...p,
      sessions: p.sessions.map(s =>
        s.id === loadSession().id
          ? {
              ...s,
              mindMapNodes: [
                ...s.mindMapNodes,
                { id: 'mm-dor-1', label: 'Fechamento trava todo dia', type: 'pain' as const, x: 100, y: 100, parentId: 'node-root' }
              ]
            }
          : s
      )
    }));
    const { handleProposeMindMapNodeToBacklog, deps } = actions();

    handleProposeMindMapNodeToBacklog('mm-dor-1');

    expect(deps.setPendingReview).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: loadProject().id })
    );
    expect(deps.openBacklog).toHaveBeenCalledTimes(1);
  });

  it('gerar o wireframe offline salva o protótipo na sessão', () => {
    setup();
    seedSegment('primeiro a gente abre a planilha, depois confere linha por linha, por fim fecha o lote');
    const { handleGenerateOfflinePrototype, deps } = actions();

    handleGenerateOfflinePrototype();

    expect(loadSession().prototype).toBeDefined();
    expect(loadSession().prototype?.source).toBe('offline');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Wireframe'));
  });

  it('gerar o protótipo com IA salva o resultado e desliga o ocupado ao fim', async () => {
    setup();
    generatePrototypeAIMock.mockResolvedValue({
      generatedAt: new Date().toISOString(),
      source: 'ai' as const,
      screens: [],
      html: '<h1>Protótipo</h1>'
    });
    const { handleGenerateAIPrototype, deps } = actions();

    await handleGenerateAIPrototype();

    expect(generatePrototypeAIMock).toHaveBeenCalledTimes(1);
    expect(loadSession().prototype?.source).toBe('ai');
    expect(deps.setGeneratingPrototype).toHaveBeenCalledWith(false);
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('alta fidelidade'));
  });

  it('regenerar o wireframe cria uma nova versão sem apagar a anterior', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha', 'Fechar o lote']);
    const { handleGenerateOfflinePrototype } = actions();

    handleGenerateOfflinePrototype();
    const htmlV1 = loadSession().prototype?.html;
    handleGenerateOfflinePrototype();

    const versions = loadSession().prototypeVersions ?? [];
    expect(versions.map(v => v.version)).toEqual([1, 2]);
    expect(versions[0].html).toBe(htmlV1);
    expect(loadSession().prototype?.html).toBe(versions[1].html);
  });

  it('restaurar uma versão antiga cria uma nova versão com o conteúdo dela, sem apagar as demais', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha', 'Fechar o lote']);
    const first = actions();
    first.handleGenerateOfflinePrototype();
    const htmlV1 = loadSession().prototype?.html;

    seedSteps(['Conferir o estoque', 'Aprovar a compra', 'Pagar o fornecedor']);
    const second = actions();
    second.handleGenerateOfflinePrototype();
    const htmlV2 = loadSession().prototype?.html;
    expect(htmlV2).not.toBe(htmlV1);

    second.handleRestorePrototypeVersion(1);

    const versions = loadSession().prototypeVersions ?? [];
    expect(versions.map(v => v.version)).toEqual([1, 2, 3]);
    expect(versions[2].origin).toBe('restauração');
    expect(versions[2].html).toBe(htmlV1);
    expect(versions[1].html).toBe(htmlV2);
    expect(loadSession().prototype?.html).toBe(htmlV1);
    expect(second.deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('restaurada'));
  });

  it('restaurar versão inexistente não cria versão e avisa', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha', 'Fechar o lote']);
    const { handleGenerateOfflinePrototype, handleRestorePrototypeVersion, deps } = actions();

    handleGenerateOfflinePrototype();
    handleRestorePrototypeVersion(99);

    expect(loadSession().prototypeVersions).toHaveLength(1);
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('não encontrada'));
  });

  it('aplicar uma proposta do chat cria uma nova versão com origin chat, sem apagar as anteriores', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha', 'Fechar o lote']);
    const { handleGenerateOfflinePrototype, handleApplyPrototypeChatEdit, deps } = actions();

    handleGenerateOfflinePrototype();
    const v1 = loadSession().prototypeVersions?.[0];
    expect(v1).toBeDefined();
    const renamedScreens = (v1?.screens ?? []).map(s =>
      s.stepNumber === 1 ? { ...s, title: 'Abrir a planilha de compras' } : s
    );

    handleApplyPrototypeChatEdit({
      screens: renamedScreens,
      html: '<!DOCTYPE html><html><body><h1>Abrir a planilha de compras</h1></body></html>',
      source: 'offline',
      diff: { oldVersion: 1, newVersion: 2, changes: [], hasChanges: true },
      summary: ['Tela 1 alterada: título alterado']
    });

    const versions = loadSession().prototypeVersions ?? [];
    expect(versions.map(v => v.version)).toEqual([1, 2]);
    expect(versions[1].origin).toBe('chat');
    expect(versions[1].screens[0].title).toBe('Abrir a planilha de compras');
    expect(versions[0].screens[0].title).toBe('Abrir a planilha');
    expect(loadSession().prototype?.screens[0].title).toBe('Abrir a planilha de compras');
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('versão 2'));
  });

  it('propor o protótipo ao backlog envia a mudança da tela para revisão, sem aplicar nada', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha', 'Fechar o lote']);
    storageService.updateProject(loadProject().id, p => ({
      ...p,
      epics: [
        {
          id: 'e1', title: 'Operação', objective: '', businessValue: '', status: 'discovery',
          features: [
            {
              id: 'f1', epicId: 'e1', title: 'Planilha', description: '', valueProposition: '', effort: 'M',
              userStories: [
                { id: 's1', featureId: 'f1', title: 'Abrir a planilha', asA: 'Analista', iWantTo: 'abrir a planilha', soThat: 'conferir o lote', acceptanceCriteria: [], tasks: [] }
              ]
            }
          ]
        }
      ]
    }));
    const first = actions();
    first.handleGenerateOfflinePrototype();
    const v1 = loadSession().prototypeVersions?.[0];
    const renamedScreens = (v1?.screens ?? []).map(s =>
      s.stepNumber === 1 ? { ...s, title: 'Abrir a planilha de compras' } : s
    );
    first.handleApplyPrototypeChatEdit({
      screens: renamedScreens,
      html: '<!DOCTYPE html><html><body><h1>Abrir a planilha de compras</h1></body></html>',
      source: 'offline',
      diff: { oldVersion: 1, newVersion: 2, changes: [], hasChanges: true },
      summary: ['Tela 1 alterada: título alterado']
    });

    const second = actions();
    second.handleProposePrototypeToBacklog();

    expect(second.deps.setPendingReview).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: loadProject().id,
        sessionId: loadSession().id,
        source: 'offline',
        proposals: expect.arrayContaining([expect.objectContaining({ kind: 'update', targetId: 's1' })])
      })
    );
    expect(second.deps.openBacklog).toHaveBeenCalled();
    expect(loadProject().epics[0].features[0].userStories[0].title).toBe('Abrir a planilha');
  });

  it('propor de novo não repete o que já está pendente na revisão', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha', 'Fechar o lote']);
    const first = actions();
    first.handleGenerateOfflinePrototype();
    const v1 = loadSession().prototypeVersions?.[0];
    const renamedScreens = (v1?.screens ?? []).map(s =>
      s.stepNumber === 1 ? { ...s, title: 'Abrir a planilha de compras' } : s
    );
    first.handleApplyPrototypeChatEdit({
      screens: renamedScreens,
      html: '<!DOCTYPE html><html></html>',
      source: 'offline',
      diff: { oldVersion: 1, newVersion: 2, changes: [], hasChanges: true },
      summary: ['Tela 1 alterada: título alterado']
    });
    const pending: Proposal[] = [{ id: 'update:story:s1', kind: 'update', level: 'story', label: 'Abrir a planilha', targetId: 's1', changes: [], patch: {} }];
    // A história com o título antigo existe no backlog: a proposta gerada teria o mesmo id da pendente.
    storageService.updateProject(loadProject().id, p => ({
      ...p,
      epics: [
        {
          id: 'e1', title: 'Operação', objective: '', businessValue: '', status: 'discovery',
          features: [
            {
              id: 'f1', epicId: 'e1', title: 'Planilha', description: '', valueProposition: '', effort: 'M',
              userStories: [
                { id: 's1', featureId: 'f1', title: 'Abrir a planilha', asA: 'Analista', iWantTo: 'abrir', soThat: 'conferir', acceptanceCriteria: [], tasks: [] }
              ]
            }
          ]
        }
      ]
    }));
    const second = actions({ pendingReview: { projectId: loadProject().id, sessionId: loadSession().id, proposals: pending } });

    second.handleProposePrototypeToBacklog();

    expect(second.deps.setPendingReview).not.toHaveBeenCalled();
    expect(second.deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('já estão na revisão'));
  });

  it('propor sem mudança desde a primeira versão só avisa', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha', 'Fechar o lote']);
    const { handleGenerateOfflinePrototype, handleProposePrototypeToBacklog, deps } = actions();

    handleGenerateOfflinePrototype();
    handleProposePrototypeToBacklog();

    expect(deps.setPendingReview).not.toHaveBeenCalled();
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('não mudou'));
  });

  it('regenerar tela desatualizada cria nova versão com origin mudança no backlog e limpa a marcação', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha']);
    storageService.updateProject(loadProject().id, p => ({
      ...p,
      sessions: p.sessions.map(s =>
        s.id === loadSession().id
          ? {
              ...s,
              storyMapCards: [
                { id: 'sm-1', stepId: 'st-1', title: 'Abrir a planilha', asA: 'Analista', iWantTo: 'abrir a planilha', soThat: 'conferir o lote', release: 'mvp' }
              ]
            }
          : s
      )
    }));
    const first = actions();
    first.handleGenerateOfflinePrototype();
    expect(loadSession().prototypeVersions?.[0].screens[0].storyTitles).toEqual(['Abrir a planilha']);
    storageService.updateProject(loadProject().id, p => ({
      ...p,
      sessions: p.sessions.map(s =>
        s.id === loadSession().id
          ? { ...s, prototypeStaleScreens: [{ screenId: 'proto-screen-st-1', storyTitle: 'Abrir a planilha', reason: 'deleted' }] }
          : s
      )
    }));

    const second = actions();
    second.handleRegenerateStaleScreen('proto-screen-st-1');

    const versions = loadSession().prototypeVersions ?? [];
    expect(versions.map(v => v.version)).toEqual([1, 2]);
    expect(versions[1].origin).toBe('mudança no backlog');
    expect(versions[1].screens[0].storyTitles).toEqual([]);
    expect(loadSession().prototypeStaleScreens ?? []).toEqual([]);
    expect(second.deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('regenerada'));
  });

  it('regenerar tela sem marcação não cria versão e avisa', () => {
    setup();
    seedSteps(['Abrir a planilha', 'Conferir linha por linha']);
    const { handleGenerateOfflinePrototype, handleRegenerateStaleScreen, deps } = actions();

    handleGenerateOfflinePrototype();
    handleRegenerateStaleScreen('proto-screen-st-1');

    expect(loadSession().prototypeVersions).toHaveLength(1);
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('não está marcada'));
  });
});

describe('createSessionActions: encerrar gera o pacote de propostas (E8.4)', () => {
  /** Épico novo que a IA devolveria para a reunião, com uma história. */
  const generatedEpic = (): Epic => ({
    id: 'e-gen-1',
    title: 'Relatórios automáticos',
    objective: 'Automatizar o fechamento',
    businessValue: 'Menos retrabalho',
    status: 'discovery',
    features: [
      {
        id: 'f-gen-1',
        epicId: 'e-gen-1',
        title: 'Fechamento guiado',
        description: 'Fluxo guiado de fechamento',
        valueProposition: 'Fecha sem planilha',
        effort: 'M',
        userStories: [
          {
            id: 's-gen-1',
            featureId: 'f-gen-1',
            title: 'Fechar o mês sem planilha',
            asA: 'analista',
            iWantTo: 'fechar o mês',
            soThat: 'ganhar tempo',
            acceptanceCriteria: [
              { id: 'ac-1', scenario: 'Fechamento', given: 'que estou no fechamento', when: 'confirmo o lote', then: 'o mês fecha' }
            ],
            tasks: [],
            storyPoints: 3
          }
        ]
      }
    ]
  });

  const aiResult = () => ({ okrs: [], epics: [generatedEpic()], prd: loadProject().prd, source: 'ai' as const });

  it('encerrar com falas gera o pacote para revisão, sem mudar o backlog nem abrir a tela', async () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    const { handleChangeSessionType } = actions();
    handleChangeSessionType(loadSession().id, 'discovery');
    generateMock.mockResolvedValue(aiResult() as never);
    const { handleEndMeeting, deps } = actions();

    await handleEndMeeting();

    expect(loadSession().minutes).toBeDefined();
    expect(loadProject().epics).toEqual([]);
    expect(deps.setPendingReview).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: loadProject().id,
        sessionId: loadSession().id,
        type: 'discovery',
        proposals: [expect.objectContaining({ kind: 'add', level: 'epic', label: 'Relatórios automáticos' })]
      })
    );
    expect(deps.openBacklog).not.toHaveBeenCalled();
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Reunião encerrada'));
    expect(deps.showNotice).toHaveBeenCalledWith('info', expect.stringContaining('1 proposta(s)'));
  });

  it('encerrar sem falas não quebra e não cria pacote vazio', async () => {
    setup();
    const { handleEndMeeting, deps } = actions();

    await handleEndMeeting();

    expect(loadSession().minutes).toBeDefined();
    expect(generateMock).not.toHaveBeenCalled();
    expect(deps.setPendingReview).not.toHaveBeenCalled();
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Reunião encerrada'));
  });

  it('pacote manual existente não é duplicado nem sobrescrito', async () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    const manual: Proposal = {
      id: 'add:epic:root:manual',
      kind: 'add',
      level: 'epic',
      label: 'Manual',
      item: generatedEpic()
    };
    savePendingReview({ projectId: loadProject().id, sessionId: 'manual', type: 'discovery', proposals: [manual] });
    generateMock.mockResolvedValue(aiResult() as never);
    const { handleEndMeeting, deps } = actions();

    await handleEndMeeting();

    expect(loadSession().minutes).toBeDefined();
    expect(generateMock).not.toHaveBeenCalled();
    expect(deps.setPendingReview).not.toHaveBeenCalled();
    expect(loadPendingReview()).toEqual({ projectId: loadProject().id, sessionId: 'manual', type: 'discovery', proposals: [manual] });
  });

  it('falha na geração não quebra o encerramento', async () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    generateMock.mockRejectedValue(new Error('sem rede'));
    const { handleEndMeeting, deps } = actions();

    await expect(handleEndMeeting()).resolves.toBeUndefined();

    expect(loadSession().minutes).toBeDefined();
    expect(deps.setPendingReview).not.toHaveBeenCalled();
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Reunião encerrada'));
  });

  it('geração offline não cria pacote com conteúdo de exemplo', async () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    generateMock.mockResolvedValue({ ...aiResult(), source: 'offline', error: 'cota excedida' } as never);
    const { handleEndMeeting, deps } = actions();

    await handleEndMeeting();

    expect(loadSession().minutes).toBeDefined();
    expect(deps.setPendingReview).not.toHaveBeenCalled();
  });

  it('o pacote carrega o tipo da sessão encerrada', async () => {
    setup();
    seedSegment('decidimos adiar o lançamento para março');
    const { handleChangeSessionType } = actions();
    handleChangeSessionType(loadSession().id, 'alignment');
    generateMock.mockResolvedValue(aiResult() as never);
    const { handleEndMeeting, deps } = actions();

    await handleEndMeeting();

    expect(deps.setPendingReview).toHaveBeenCalledWith(expect.objectContaining({ type: 'alignment' }));
  });
});

describe('createSessionActions: relato de bug (E4.3 resto)', () => {
  it('relatar bug de uma fala de dor registra como crítico com a evidência e avisa', () => {
    setup();
    const { handleReportBug, deps } = actions();

    handleReportBug({
      id: 'seg-1',
      speaker: 'Usuário / Stakeholder',
      text: 'O sistema apaga o pedido quando clico em salvar.',
      timestamp: '10:00',
      isFinal: true,
      highlightType: 'pain'
    });

    const bugs = loadProject().bugReports ?? [];
    expect(bugs).toHaveLength(1);
    expect(bugs[0]).toMatchObject({
      severity: 'critical',
      quote: 'O sistema apaga o pedido quando clico em salvar.',
      sessionTitle: 'Entrevista',
      status: 'open'
    });
    expect(deps.refresh).toHaveBeenCalled();
    expect(deps.showNotice).toHaveBeenCalledWith('success', expect.stringContaining('Bug de Produção'));
  });

  it('fala longa vira título truncado e fala comum vira severidade alta', () => {
    setup();
    const { handleReportBug } = actions();
    const longText = 'x'.repeat(80);

    handleReportBug({ id: 'seg-2', speaker: 'Usuário / Stakeholder', text: longText, timestamp: '10:01', isFinal: true });

    expect(loadProject().bugReports![0].title).toBe(`${'x'.repeat(67)}...`);
    expect(loadProject().bugReports![0].severity).toBe('high');
  });

  it('sem sala ativa não faz nada', () => {
    setup();
    const { handleReportBug, deps } = actions({ session: undefined });

    handleReportBug({ id: 'seg-3', speaker: 'Usuário / Stakeholder', text: 'Travou.', timestamp: '10:02', isFinal: true });

    expect(loadProject().bugReports ?? []).toEqual([]);
    expect(deps.refresh).not.toHaveBeenCalled();
  });
});
