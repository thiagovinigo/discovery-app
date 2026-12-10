import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storageService } from './storageService';
import { geminiService } from './geminiService';
import { buildOfflineBacklog } from './offlineBacklog';
import { generateClosingReview, generateProposalsForSessions, hasGenerationInput } from './backlogGeneration';
import { loadPendingReview, savePendingReview } from '../state/pendingReviewStore';
import { appendSegment } from './sessionService';
import type { Proposal } from './backlogProposals';
import type { AcceptanceCriteria, DiscoveryProject, Epic, MeetingSession, UserStory } from '../types/discovery';

vi.mock('./geminiService', () => ({ geminiService: { generateFullBacklogAndPRD: vi.fn() } }));
const generateMock = vi.mocked(geminiService.generateFullBacklogAndPRD);

let projectId: string;
let sessionId: string;
const load = (): DiscoveryProject => storageService.getAllProjects().find(p => p.id === projectId)!;
const loadSession = (): MeetingSession => load().sessions.find(s => s.id === sessionId)!;

const crit = (id: string): AcceptanceCriteria => ({ id, scenario: `Cenário ${id}`, given: 'g', when: 'w', then: 't' });
const story = (over: Partial<UserStory> = {}): UserStory => ({
  id: 's1', featureId: 'f1', title: 'Gerenciar relatórios', asA: 'diretor', iWantTo: 'gerenciar', soThat: 'decidir',
  acceptanceCriteria: [crit('a')], tasks: [], storyPoints: 4, ...over
});
const epic = (over: Partial<Epic> = {}): Epic => ({
  id: 'e1', title: 'Relatórios', objective: 'obj', businessValue: 'bv', status: 'discovery',
  features: [{ id: 'f1', epicId: 'e1', title: 'Gestão', description: 'd', valueProposition: 'v', effort: 'M', userStories: [story()] }],
  ...over
});

/** Resultado da IA com épicos novos, sobre o PRD atual do projeto. */
const aiResult = (epics: Epic[] = [epic()]) => ({ okrs: [], epics, prd: load().prd, source: 'ai' as const });

beforeEach(() => {
  localStorage.clear();
  generateMock.mockReset();
  const project = storageService.createNewProject('Projeto', 'Descrição');
  projectId = project.id;
  sessionId = storageService.createNewSession(projectId, 'Entrevista').id;
});

const seedSpeech = (text = 'a gente trava todo dia no fechamento') =>
  appendSegment(projectId, sessionId, { id: 'seg-1', speaker: 'Usuário / Stakeholder', text, timestamp: '00:01', isFinal: true });

const setSessionType = (type: MeetingSession['type']) =>
  storageService.updateProject(projectId, p => ({
    ...p,
    sessions: p.sessions.map(s => (s.id === sessionId ? { ...s, type } : s))
  }));

describe('hasGenerationInput', () => {
  it('sessão vazia não tem nada para gerar', () => {
    expect(hasGenerationInput([loadSession()])).toBe(false);
  });

  it('fala, dor ou JTBD já bastam', () => {
    seedSpeech();
    expect(hasGenerationInput([loadSession()])).toBe(true);

    storageService.updateProject(projectId, p => ({
      ...p,
      sessions: p.sessions.map(s =>
        s.id === sessionId
          ? { ...s, rawTranscript: [], painPoints: [{ id: 'p1', description: 'Fechamento demora dias', severity: 'high' as const, frequencyScore: 4 }] }
          : s
      )
    }));
    expect(hasGenerationInput([loadSession()])).toBe(true);
  });
});

describe('generateProposalsForSessions (o caminho do botão, extraído)', () => {
  it('planeja as propostas do resultado da IA sobre o backlog mais recente', async () => {
    seedSpeech();
    generateMock.mockResolvedValue(aiResult() as never);

    const generated = await generateProposalsForSessions(load(), [loadSession()]);

    expect(generated).not.toBeNull();
    expect(generated!.proposals).toHaveLength(1);
    expect(generated!.proposals[0]).toMatchObject({ kind: 'add', level: 'epic', label: 'Relatórios' });
    expect(generated!.result.source).toBe('ai');
    expect(generateMock).toHaveBeenCalledTimes(1);
  });

  it('a IA recebe a transcrição da sessão', async () => {
    seedSpeech('primeiro abro a planilha, depois confiro linha por linha');
    generateMock.mockResolvedValue(aiResult([]) as never);

    await generateProposalsForSessions(load(), [loadSession()]);

    expect(generateMock.mock.calls[0][1]).toContain('primeiro abro a planilha');
  });
});

describe('generateClosingReview (E8.4: pacote automático ao encerrar)', () => {
  it('gera o pacote com o tipo da sessão quando a IA traz algo novo', async () => {
    seedSpeech();
    setSessionType('refinement');
    generateMock.mockResolvedValue(aiResult() as never);

    const review = await generateClosingReview(projectId, sessionId);

    expect(review).toMatchObject({ projectId, sessionId, type: 'refinement' });
    expect(review!.proposals).toHaveLength(1);
    expect(review!.proposals[0]).toMatchObject({ kind: 'add', level: 'epic' });
  });

  it('sessão vazia não chama a IA e não cria pacote', async () => {
    const review = await generateClosingReview(projectId, sessionId);

    expect(review).toBeNull();
    expect(generateMock).not.toHaveBeenCalled();
    expect(loadPendingReview()).toBeNull();
  });

  it('pacote pendente existente não é sobrescrito nem duplicado: a IA nem é chamada', async () => {
    seedSpeech();
    const manual: Proposal = { id: 'add:epic:root:manual', kind: 'add', level: 'epic', label: 'Manual', item: epic({ id: 'e-manual', title: 'Manual' }) };
    savePendingReview({ projectId, sessionId: 'manual', type: 'discovery', proposals: [manual] });
    generateMock.mockResolvedValue(aiResult() as never);

    const review = await generateClosingReview(projectId, sessionId);

    expect(review).toBeNull();
    expect(generateMock).not.toHaveBeenCalled();
    expect(loadPendingReview()).toEqual({ projectId, sessionId: 'manual', type: 'discovery', proposals: [manual] });
  });

  it('resultado offline (sem chave ou falha da IA) não cria pacote', async () => {
    seedSpeech();
    generateMock.mockResolvedValue({ ...aiResult(), source: 'offline', error: 'cota excedida' } as never);

    expect(await generateClosingReview(projectId, sessionId)).toBeNull();
    expect(loadPendingReview()).toBeNull();
  });

  it('encerramento sem chave: propostas offline derivadas das dores reais também não criam pacote', async () => {
    seedSpeech();
    const offline = {
      ...buildOfflineBacklog({
        projectContext: 'Projeto - Descrição',
        transcript: 'a gente trava todo dia no fechamento',
        painPoints: [{ id: 'p1', description: 'Fechamento trava todo dia', severity: 'high' as const, frequencyScore: 4 }],
        jtbds: []
      }),
      source: 'offline' as const
    };
    expect(offline.epics.length).toBeGreaterThan(0);
    generateMock.mockResolvedValue(offline as never);

    expect(await generateClosingReview(projectId, sessionId)).toBeNull();
    expect(loadPendingReview()).toBeNull();
  });

  it('IA sem nada novo não cria pacote vazio', async () => {
    seedSpeech();
    generateMock.mockResolvedValue(aiResult([]) as never);

    expect(await generateClosingReview(projectId, sessionId)).toBeNull();
    expect(loadPendingReview()).toBeNull();
  });

  it('falha na geração não lança erro e não cria pacote', async () => {
    seedSpeech();
    generateMock.mockRejectedValue(new Error('sem rede'));

    await expect(generateClosingReview(projectId, sessionId)).resolves.toBeNull();
    expect(loadPendingReview()).toBeNull();
  });

  it('projeto ou sessão inexistentes devolvem null sem chamar a IA', async () => {
    expect(await generateClosingReview('nao-existe', sessionId)).toBeNull();
    expect(await generateClosingReview(projectId, 'nao-existe')).toBeNull();
    expect(generateMock).not.toHaveBeenCalled();
  });

  it('encerrar duas vezes não duplica o pacote: a segunda vez reusa o existente', async () => {
    seedSpeech();
    generateMock.mockResolvedValue(aiResult() as never);

    const first = await generateClosingReview(projectId, sessionId);
    expect(first).not.toBeNull();
    savePendingReview(first!);

    expect(await generateClosingReview(projectId, sessionId)).toBeNull();
    expect(generateMock).toHaveBeenCalledTimes(1);
    expect(loadPendingReview()).toEqual(first);
  });
});
