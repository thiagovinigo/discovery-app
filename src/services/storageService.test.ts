import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storageService } from './storageService';
import { exportService } from './exportService';
import { INITIAL_MOCK_PROJECT } from './mockDataService';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('storageService: começo limpo', () => {
  it('não cria projeto de exemplo quando o storage está vazio', () => {
    expect(storageService.getAllProjects()).toEqual([]);
    expect(localStorage.getItem('discovery_done_projects_v1')).toBeNull();
  });

  it('getActiveProject devolve null quando não há projetos', () => {
    expect(storageService.getActiveProject()).toBeNull();
  });

  it('JSON corrompido dá lista vazia, sem projeto de exemplo', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');

    expect(storageService.getAllProjects()).toEqual([]);
  });

  it('clearAllProjects apaga todos os projetos e o projeto ativo', () => {
    storageService.createNewProject('A', '');
    storageService.createNewProject('B', '');

    storageService.clearAllProjects();

    expect(storageService.getAllProjects()).toEqual([]);
    expect(storageService.getActiveProjectId()).toBeNull();
    expect(storageService.getActiveProject()).toBeNull();
  });
});

describe('storageService: projetos', () => {
  it('cria um projeto novo, persiste e o torna o ativo', () => {
    const created = storageService.createNewProject('Projeto A', 'Descrição A');

    expect(created.sessions).toEqual([]);
    expect(storageService.getActiveProject()?.id).toBe(created.id);
    expect(storageService.getAllProjects().some(p => p.id === created.id)).toBe(true);
  });

  it('usa nome padrão quando o nome vem vazio', () => {
    expect(storageService.createNewProject('', '').name).toBe('Novo Projeto de Discovery');
  });

  it('exclui o projeto e ativa o primeiro restante', () => {
    const a = storageService.createNewProject('A', '');
    const b = storageService.createNewProject('B', '');
    const remaining = storageService.deleteProject(a.id);

    expect(remaining.map(p => p.id)).toEqual([b.id]);
    expect(storageService.getActiveProject()?.id).toBe(b.id);
  });

  it('excluir o último projeto deixa o app vazio', () => {
    const only = storageService.createNewProject('Único', '');

    expect(storageService.deleteProject(only.id)).toEqual([]);
    expect(storageService.getActiveProject()).toBeNull();
  });

  it('cai no primeiro projeto quando o id ativo não existe', () => {
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);
    storageService.setActiveProjectId('id-inexistente');
    expect(storageService.getActiveProject()?.id).toBe(INITIAL_MOCK_PROJECT.id);
  });

  it('createNewSession adiciona a sessão no topo e a marca como ativa', () => {
    const project = storageService.createNewProject('P', '');
    const session = storageService.createNewSession(project.id, 'Entrevista 1');

    const reloaded = storageService.getActiveProject();
    expect(reloaded?.sessions[0].id).toBe(session.id);
    expect(reloaded?.activeSessionId).toBe(session.id);
    expect(session.rawTranscript).toEqual([]);
  });

  it('saveActiveProject atualiza updatedAt e substitui o projeto existente', () => {
    const project = storageService.createNewProject('P', '');
    storageService.saveActiveProject({ ...project, name: 'Renomeado', updatedAt: '2000-01-01T00:00:00.000Z' });

    const reloaded = storageService.getAllProjects().find(p => p.id === project.id)!;
    expect(reloaded.name).toBe('Renomeado');
    expect(reloaded.updatedAt).not.toBe('2000-01-01T00:00:00.000Z');
  });

  it('ao ler, migra o protótipo legado da sessão para a v1 sem perder dados', () => {
    const project = storageService.createNewProject('P', '');
    storageService.createNewSession(project.id, 'Entrevista 1');
    // Simula dados salvos antes do versionamento: prototype sem prototypeVersions.
    const raw = JSON.parse(localStorage.getItem('discovery_done_projects_v1')!) as any[];
    raw[0].sessions[0].prototype = {
      generatedAt: '2026-11-04T19:00:00.000Z',
      source: 'offline',
      screens: [],
      html: '<h1>legado</h1>'
    };
    localStorage.setItem('discovery_done_projects_v1', JSON.stringify(raw));

    const loaded = storageService.getAllProjects()[0].sessions[0];
    expect(loaded.prototypeVersions).toHaveLength(1);
    expect(loaded.prototypeVersions![0].version).toBe(1);
    expect(loaded.prototypeVersions![0].origin).toBe('geração inicial');
    expect(loaded.prototypeVersions![0].generatedAt).toBe('2026-11-04T19:00:00.000Z');
    expect(loaded.prototypeVersions![0].html).toBe('<h1>legado</h1>');
    expect(loaded.prototype?.html).toBe('<h1>legado</h1>');
  });
});

describe('storageService: chaves de API', () => {
  it('não devolve chave nenhuma quando o usuário não configurou', () => {
    expect(storageService.getOpenAiApiKey()).toBe('');
    expect(storageService.getApiKey()).toBe('');
  });

  it('chave sk- troca o provider para OpenAI e guarda a chave', () => {
    storageService.setAiProvider('gemini');
    storageService.setApiKey('  sk-teste-123  ');

    expect(storageService.getAiProvider()).toBe('openai');
    expect(storageService.getApiKey()).toBe('sk-teste-123');
  });

  it('chave sem prefixo sk- vai para o provider ativo', () => {
    storageService.setAiProvider('gemini');
    storageService.setApiKey('AIza-teste');

    expect(storageService.getGeminiApiKey()).toBe('AIza-teste');
    expect(storageService.getOpenAiApiKey()).toBe('');
  });

  it('usa os modelos padrão de cada provider', () => {
    expect(storageService.getOpenAiModel()).toBe('gpt-4o-mini');
    expect(storageService.getGeminiModel()).toBe('gemini-2.5-flash');
  });
});

describe('storageService: backup JSON (exportar e reimportar)', () => {
  it('reimporta o conteúdo; só id, nome e updatedAt mudam', () => {
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);
    const original = storageService.getAllProjects()[0];
    const json = exportService.exportToJson(original);

    const imported = storageService.importProject(json);

    expect(imported.id).not.toBe(original.id);
    expect(imported.name).toBe(`${original.name} (importado)`);
    const { id: _a, name: _b, updatedAt: _c, ...importedRest } = imported;
    const { id: _d, name: _e, updatedAt: _f, ...originalRest } = original;
    expect(importedRest).toEqual(originalRest);
  });

  it('o projeto importado vira o ativo e entra no topo da lista', () => {
    const imported = storageService.importProject(exportService.exportToJson(INITIAL_MOCK_PROJECT));

    expect(storageService.getActiveProject()?.id).toBe(imported.id);
    expect(storageService.getAllProjects()[0].id).toBe(imported.id);
  });

  it('rejeita texto que não é JSON', () => {
    expect(() => storageService.importProject('isto não é json')).toThrow('não é um JSON');
  });

  it('rejeita JSON que não parece um projeto', () => {
    expect(() => storageService.importProject('{"foo":1}')).toThrow('não parece ser um projeto');
  });

  it('completa listas ausentes com arrays vazios', () => {
    const minimal = JSON.stringify({ name: 'Mínimo', sessions: [], prd: INITIAL_MOCK_PROJECT.prd });
    const imported = storageService.importProject(minimal);

    expect(imported.okrs).toEqual([]);
    expect(imported.epics).toEqual([]);
    expect(imported.decisionLog).toEqual([]);
  });

  it('saneia o HTML de protótipo importado (prototype e prototypeVersions)', () => {
    const malicious =
      '<!DOCTYPE html><html><body><h1>Importado</h1><script>alert(1)</script>' +
      '<button onclick="alert(2)">ok</button><iframe src="https://evil.example"></iframe></body></html>';
    const payload = JSON.stringify({
      ...INITIAL_MOCK_PROJECT,
      sessions: [
        {
          id: 'sess-imp',
          title: 'Sessão importada',
          date: '01/01/2026',
          durationSeconds: 0,
          participants: [],
          rawTranscript: [],
          summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
          liveQuestions: [],
          painPoints: [],
          jtbds: [],
          mindMapNodes: [],
          mindMapEdges: [],
          userFlowSteps: [],
          prototype: { generatedAt: '2026-01-01T00:00:00.000Z', source: 'ai', screens: [], html: malicious },
          prototypeVersions: [
            { version: 1, generatedAt: '2026-01-01T00:00:00.000Z', source: 'ai', origin: 'geração inicial', screens: [], html: malicious }
          ]
        }
      ]
    });

    const imported = storageService.importProject(payload);
    const sess = imported.sessions[0];

    expect(sess.prototype?.html).toContain('<h1>Importado</h1>');
    expect(sess.prototype?.html).not.toContain('<script');
    expect(sess.prototype?.html).not.toContain('onclick');
    expect(sess.prototype?.html).not.toContain('<iframe');
    expect(sess.prototypeVersions?.[0].html).toContain('<h1>Importado</h1>');
    expect(sess.prototypeVersions?.[0].html).not.toContain('<script');
    expect(sess.prototypeVersions?.[0].html).not.toContain('onclick');
    // O resto da sessão importada chega intacto.
    expect(sess.title).toBe('Sessão importada');
  });

  it('rejeita payload maior que 20 MB sem tocar nos projetos existentes', () => {
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);
    const big =
      `{"name":"Grande","sessions":[],"prd":${JSON.stringify(INITIAL_MOCK_PROJECT.prd)},"pad":"${'x'.repeat(21 * 1024 * 1024)}"}`;

    expect(big.length).toBeGreaterThan(20 * 1024 * 1024);
    expect(() => storageService.importProject(big)).toThrow(/muito grande/i);
    expect(storageService.getAllProjects()).toHaveLength(1);
    expect(storageService.getAllProjects()[0].id).toBe(INITIAL_MOCK_PROJECT.id);
  });

  it('JSON inválido é rejeitado sem apagar os dados existentes', () => {
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    expect(() => storageService.importProject('isto não é json')).toThrow('não é um JSON');
    expect(storageService.getAllProjects()).toHaveLength(1);
    expect(storageService.getAllProjects()[0].id).toBe(INITIAL_MOCK_PROJECT.id);
  });

  it('rejeita projeto com sessão em formato inesperado', () => {
    expect(() =>
      storageService.importProject(JSON.stringify({ name: 'X', sessions: ['não-objeto'], prd: {} }))
    ).toThrow(/sessões do projeto estão em formato inesperado/i);
  });
});

describe('storageService: operações sobre o projeto ativo', () => {
  it('addBugReport grava o bug no projeto ativo', () => {
    const project = storageService.createNewProject('P', '');
    const bug = storageService.addBugReport(project.id, {
      title: 'Bug',
      description: 'd',
      severity: 'high',
      status: 'open',
      createdAt: '2026-01-01',
    } as never);

    expect(storageService.getActiveProject()?.bugReports?.[0].id).toBe(bug.id);
  });

  it('addBugReport respeita o projectId recebido, não o projeto ativo (E3.2)', () => {
    const a = storageService.createNewProject('A', '');
    const b = storageService.createNewProject('B', ''); // B fica ativo

    storageService.addBugReport(a.id, {
      title: 'Bug do A',
      description: 'd',
      severity: 'high',
      status: 'open',
      createdAt: '2026-01-01',
    } as never);

    const projectA = storageService.getAllProjects().find(p => p.id === a.id)!;
    const projectB = storageService.getAllProjects().find(p => p.id === b.id)!;
    expect(projectA.bugReports).toHaveLength(1);
    expect(projectB.bugReports).toHaveLength(0);
  });

  it('createNewSession respeita o projectId e não ativa outro projeto (E3.2)', () => {
    const a = storageService.createNewProject('A', '');
    const b = storageService.createNewProject('B', '');

    const session = storageService.createNewSession(a.id, 'Sessão do A');

    const all = storageService.getAllProjects();
    expect(all.find(p => p.id === a.id)!.sessions[0].id).toBe(session.id);
    expect(all.find(p => p.id === b.id)!.sessions).toHaveLength(0);
    expect(storageService.getActiveProject()?.id).toBe(b.id);
  });

  it('updateStoryChecklists respeita o projectId (E3.2)', () => {
    const epic = INITIAL_MOCK_PROJECT.epics[0];
    const feature = epic.features[0];
    const story = feature.userStories[0];
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);
    const other = storageService.createNewProject('Outro', ''); // fica ativo

    storageService.updateStoryChecklists(INITIAL_MOCK_PROJECT.id, epic.id, feature.id, story.id, [], []);

    const mock = storageService.getAllProjects().find(p => p.id === INITIAL_MOCK_PROJECT.id)!;
    expect(mock.epics[0].features[0].userStories[0].dorChecklist).toEqual([]);
    expect(storageService.getAllProjects().find(p => p.id === other.id)!.epics).toEqual([]);
  });

  it('não altera o objeto devolvido por getAllProjects ao registrar um bug (sem mutação)', () => {
    const project = storageService.createNewProject('P', '');
    const before = storageService.getAllProjects().find(p => p.id === project.id)!;

    storageService.addBugReport(project.id, { title: 'x', severity: 'high', status: 'open' } as never);

    expect(before.bugReports ?? []).toHaveLength(0);
  });

  it('gera ids diferentes mesmo quando criados no mesmo milissegundo (E3.6)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1_000);

    const a = storageService.createNewProject('A', '');
    const b = storageService.createNewProject('B', '');
    const s1 = storageService.createNewSession(a.id);
    const s2 = storageService.createNewSession(a.id);

    expect(a.id).not.toBe(b.id);
    expect(s1.id).not.toBe(s2.id);
  });

  it('updateStoryChecklists grava DoR e DoD na história indicada', () => {
    const epic = INITIAL_MOCK_PROJECT.epics[0];
    const feature = epic.features[0];
    const story = feature.userStories[0];
    const dor = [{ id: 'c1', label: 'Pronto', checked: true }] as never;
    const dod = [{ id: 'c2', label: 'Feito', checked: false }] as never;

    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);
    storageService.updateStoryChecklists(INITIAL_MOCK_PROJECT.id, epic.id, feature.id, story.id, dor, dod);

    const saved = storageService.getActiveProject()?.epics[0].features[0].userStories[0];
    expect(saved?.dorChecklist).toEqual(dor);
    expect(saved?.dodChecklist).toEqual(dod);
  });

  it('updateStoryChecklists ignora ids que não existem, sem lançar erro', () => {
    expect(() => storageService.updateStoryChecklists('p', 'e-x', 'f-x', 's-x', [], [])).not.toThrow();
  });
});

describe('storageService: modelos e persistência', () => {
  it('guarda o modelo separadamente para cada provider', () => {
    storageService.setAiProvider('openai');
    storageService.setModel('gpt-4o');
    storageService.setAiProvider('gemini');
    storageService.setModel('gemini-2.5-pro');

    expect(storageService.getModel()).toBe('gemini-2.5-pro');
    storageService.setAiProvider('openai');
    expect(storageService.getModel()).toBe('gpt-4o');
  });

  it('completa personas e bugReports ausentes em projetos antigos', () => {
    const legacy = { ...INITIAL_MOCK_PROJECT, id: 'proj-antigo', personas: undefined, bugReports: undefined };
    localStorage.setItem('discovery_done_projects_v1', JSON.stringify([legacy]));

    const [loaded] = storageService.getAllProjects();
    expect(loaded.personas).toEqual([]);
    expect(loaded.bugReports).toEqual([]);
  });

  it('não lança erro quando o localStorage estoura a cota ao salvar', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => storageService.saveAllProjects([INITIAL_MOCK_PROJECT])).not.toThrow();

    setItem.mockRestore();
    warn.mockRestore();
  });

  it('devolve indisponível do IndexedDB quando o navegador não o oferece', async () => {
    await expect(storageService.getProjectsFromIndexedDb()).resolves.toEqual({ status: 'unavailable', projects: [] });
  });
});

describe('storageService: JSON corrompido é preservado, não apagado', () => {
  beforeEach(() => {
    // Um teste anterior pode ter deixado a cópia em memória do estouro de cota;
    // uma gravação válida a limpa para a leitura voltar a vir do localStorage.
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);
    localStorage.clear();
  });

  afterEach(() => {
    // Limpa o flag de corrupção para não vazar para os outros testes do arquivo.
    storageService.discardCorruptedProjects();
    vi.restoreAllMocks();
  });

  it('preserva o payload cru numa chave separada e expõe a corrupção', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');

    expect(storageService.getAllProjects()).toEqual([]);

    const health = storageService.getStorageHealth();
    expect(health.corrupted).toBe(true);
    expect(health.corruptedBackupKey).toMatch(/^discovery_done_projects_v1_corrupted_/);
    // A chave original continua intacta (nada foi sobrescrito) e a cópia é idêntica.
    expect(localStorage.getItem('discovery_done_projects_v1')).toBe('{corrompido');
    expect(localStorage.getItem(health.corruptedBackupKey!)).toBe('{corrompido');
  });

  it('não cria uma chave de backup nova a cada leitura do blob corrompido', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');

    storageService.getAllProjects();
    const firstKey = storageService.getStorageHealth().corruptedBackupKey;
    storageService.getAllProjects();
    storageService.getAllProjects();

    expect(storageService.getStorageHealth().corruptedBackupKey).toBe(firstKey);
    const backupKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('discovery_done_projects_v1_corrupted_')) backupKeys.push(key);
    }
    expect(backupKeys).toHaveLength(1);
  });

  it('JSON válido que não é uma lista também é tratado como corrupção', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{"nao": "e uma lista"}');

    expect(storageService.getAllProjects()).toEqual([]);
    expect(storageService.getStorageHealth().corrupted).toBe(true);
  });

  it('salvar lista vazia não sobrescreve a chave corrompida', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');
    storageService.getAllProjects();

    storageService.saveAllProjects([]);

    expect(localStorage.getItem('discovery_done_projects_v1')).toBe('{corrompido');
    expect(storageService.getStorageHealth().corrupted).toBe(true);
    expect(warn).toHaveBeenCalled();
  });

  it('salvar projetos válidos depois da corrupção reescreve a chave e limpa o flag', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');
    storageService.getAllProjects();
    const backupKey = storageService.getStorageHealth().corruptedBackupKey!;

    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    expect(storageService.getAllProjects()).toHaveLength(1);
    expect(storageService.getStorageHealth().corrupted).toBe(false);
    // A cópia preservada continua disponível para recuperação manual.
    expect(localStorage.getItem(backupKey)).toBe('{corrompido');
  });

  it('descartar remove a chave corrompida, mantém a cópia e limpa o flag', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');
    storageService.getAllProjects();
    const backupKey = storageService.getStorageHealth().corruptedBackupKey!;

    storageService.discardCorruptedProjects();

    expect(localStorage.getItem('discovery_done_projects_v1')).toBeNull();
    expect(localStorage.getItem(backupKey)).toBe('{corrompido');
    expect(storageService.getStorageHealth().corrupted).toBe(false);
    expect(storageService.getAllProjects()).toEqual([]);
  });
});

describe('storageService: saúde do storage e estouro de cota', () => {
  afterEach(() => {
    storageService.discardCorruptedProjects();
    vi.restoreAllMocks();
  });

  it('estouro de cota marca quotaExceeded e avisa os assinantes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const listener = vi.fn();
    const unsubscribe = storageService.subscribeStorageHealth(listener);
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    expect(storageService.getStorageHealth().quotaExceeded).toBe(true);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ quotaExceeded: true }));
    setItem.mockRestore();
    unsubscribe();
    warn.mockRestore();
  });

  it('quando volta a caber, o flag de cota é limpo', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);
    expect(storageService.getStorageHealth().quotaExceeded).toBe(true);
    setItem.mockRestore();

    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    expect(storageService.getStorageHealth().quotaExceeded).toBe(false);
    warn.mockRestore();
  });

  it('erro que não é de cota não marca quotaExceeded', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError: acesso negado');
    });

    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    expect(storageService.getStorageHealth().quotaExceeded).toBe(false);
    setItem.mockRestore();
    warn.mockRestore();
  });

  it('a cópia em memória não lança fora do try quando o projeto não serializa', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const circular: Record<string, unknown> = { ...INITIAL_MOCK_PROJECT };
    circular.self = circular;

    expect(() => storageService.saveAllProjects([circular as never])).not.toThrow();

    setItem.mockRestore();
    warn.mockRestore();
  });

  it('o assinante recebe o estado atual na hora da assinatura', () => {
    const listener = vi.fn();
    const unsubscribe = storageService.subscribeStorageHealth(listener);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({
      quotaExceeded: false,
      mirrorFailed: false,
      corrupted: false,
    }));
    unsubscribe();
  });

  it('cancelar a assinatura para de avisar', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const listener = vi.fn();
    const unsubscribe = storageService.subscribeStorageHealth(listener);
    unsubscribe();
    listener.mockClear();
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    expect(listener).not.toHaveBeenCalled();
    setItem.mockRestore();
    warn.mockRestore();
  });
});

describe('storageService: setters não lançam com localStorage indisponível', () => {
  it('setters de chave/modelo/provedor devolvem false e não lançam', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => {
      expect(storageService.setAiProvider('gemini')).toBe(false);
      expect(storageService.setOpenAiApiKey('sk-teste')).toBe(false);
      expect(storageService.setOpenAiModel('gpt-4o')).toBe(false);
      expect(storageService.setGeminiApiKey('AIza-teste')).toBe(false);
      expect(storageService.setGeminiModel('gemini-2.5-pro')).toBe(false);
      expect(storageService.setActiveProjectId('proj-x')).toBe(false);
      expect(storageService.setApiKey('sk-teste')).toBe(false);
      expect(storageService.setModel('gpt-4o')).toBe(false);
    }).not.toThrow();

    setItem.mockRestore();
    warn.mockRestore();
  });

  it('setters devolvem true quando o localStorage funciona', () => {
    expect(storageService.setAiProvider('gemini')).toBe(true);
    expect(storageService.setOpenAiApiKey('sk-teste')).toBe(true);
    expect(storageService.setOpenAiModel('gpt-4o')).toBe(true);
    expect(storageService.setGeminiApiKey('AIza-teste')).toBe(true);
    expect(storageService.setGeminiModel('gemini-2.5-pro')).toBe(true);
    expect(storageService.setActiveProjectId('proj-x')).toBe(true);
  });

  it('getters devolvem o padrão quando a leitura do localStorage lança', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError: acesso negado');
    });

    expect(() => {
      expect(storageService.getAiProvider()).toBe('openai');
      expect(storageService.getOpenAiApiKey()).toBe('');
      expect(storageService.getOpenAiModel()).toBe('gpt-4o-mini');
      expect(storageService.getGeminiApiKey()).toBe('');
      expect(storageService.getGeminiModel()).toBe('gemini-2.5-flash');
      expect(storageService.getActiveProjectId()).toBeNull();
    }).not.toThrow();

    getItem.mockRestore();
  });
});

describe('storageService: flush do espelho ao sair da página', () => {
  it('beforeunload descarrega o espelho pendente', () => {
    const flush = vi.spyOn(storageService, 'flushMirror');
    const unsubscribe = storageService.registerMirrorFlush();

    window.dispatchEvent(new Event('beforeunload'));

    expect(flush).toHaveBeenCalled();
    unsubscribe();
    flush.mockRestore();
  });

  it('esconder a aba (visibilitychange para hidden) também descarrega o espelho', () => {
    const flush = vi.spyOn(storageService, 'flushMirror');
    const unsubscribe = storageService.registerMirrorFlush();
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });

    document.dispatchEvent(new Event('visibilitychange'));

    expect(flush).toHaveBeenCalled();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    unsubscribe();
    flush.mockRestore();
  });

  it('voltar a mostrar a aba não descarrega o espelho', () => {
    const flush = vi.spyOn(storageService, 'flushMirror');
    const unsubscribe = storageService.registerMirrorFlush();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });

    document.dispatchEvent(new Event('visibilitychange'));

    expect(flush).not.toHaveBeenCalled();
    unsubscribe();
    flush.mockRestore();
  });

  it('cancelar o registro para de descarregar ao sair', () => {
    const flush = vi.spyOn(storageService, 'flushMirror');
    const unsubscribe = storageService.registerMirrorFlush();
    unsubscribe();
    flush.mockClear();

    window.dispatchEvent(new Event('beforeunload'));

    expect(flush).not.toHaveBeenCalled();
    flush.mockRestore();
  });
});
