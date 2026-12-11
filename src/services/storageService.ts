import { DiscoveryProject, MeetingSession } from '../types/discovery';
import { sanitizePrototypeHtml } from './htmlSanitizeService';
import { newId } from './ids';
import { applyBlueprintToNewProject, type ProjectBlueprintId } from './projectBlueprints';
import { ensurePrototypeVersions } from './prototypeService';

const STORAGE_KEY_PROJECTS = 'discovery_done_projects_v1';
const STORAGE_KEY_ACTIVE_PROJECT_ID = 'discovery_done_active_project_id_v1';
const STORAGE_KEY_AI_PROVIDER = 'discovery_done_ai_provider_v1';
const STORAGE_KEY_OPENAI_KEY = 'discovery_done_openai_api_key_v1';
const STORAGE_KEY_OPENAI_MODEL = 'discovery_done_openai_model_v1';
const STORAGE_KEY_GEMINI_KEY = 'discovery_done_gemini_api_key_v1';
const STORAGE_KEY_GEMINI_MODEL = 'discovery_done_gemini_model_v1';

// Gravações no IndexedDB entram numa fila para não se atropelarem: vale sempre a última.
let mirrorQueue: Promise<void> = Promise.resolve();
// Quando o localStorage estoura a cota, o que acabou de ser salvo fica aqui para as leituras seguintes.
let quotaFallback: DiscoveryProject[] | null = null;

// Saúde do armazenamento (P0 nº 3): corrupção do blob, cota estourada e falha do espelho.
// A UI assina as mudanças (subscribeStorageHealth) em vez de só ver console.warn.
let quotaExceeded = false;
let lastMirrorError: unknown = null;
/** Blob principal corrompido: a chave original continua intacta e o payload cru fica na chave de backup. */
let corruption: { backupKey: string | null; detectedAt: string } | null = null;

const CORRUPTED_BACKUP_PREFIX = `${STORAGE_KEY_PROJECTS}_corrupted_`;
const HEALTH_LISTENERS = new Set<(health: StorageHealthState) => void>();
let mirrorFlushRegistered = false;

export interface StorageHealthState {
  quotaExceeded: boolean;
  mirrorFailed: boolean;
  corrupted: boolean;
  corruptedBackupKey: string | null;
  corruptedDetectedAt: string | null;
}

export interface IndexedDbReadResult {
  status: 'ok' | 'unavailable' | 'error';
  projects: DiscoveryProject[];
}

function currentHealth(): StorageHealthState {
  return {
    quotaExceeded,
    mirrorFailed: lastMirrorError !== null,
    corrupted: corruption !== null,
    corruptedBackupKey: corruption?.backupKey ?? null,
    corruptedDetectedAt: corruption?.detectedAt ?? null,
  };
}

function notifyHealthListeners(): void {
  const health = currentHealth();
  for (const listener of [...HEALTH_LISTENERS]) {
    try {
      listener(health);
    } catch {
      // Um ouvinte não pode quebrar o storage.
    }
  }
}

/** Lê uma chave sem lançar (modo privado ou storage bloqueado devolve null). */
function tryGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Grava uma chave sem lançar; devolve false quando o navegador recusa (cota, modo privado). */
function trySetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn(`Não foi possível salvar ${key} no localStorage:`, e);
    return false;
  }
}

function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const name = (error as { name?: unknown }).name;
  const message = (error as { message?: unknown }).message;
  const code = (error as { code?: unknown }).code;
  if (typeof name === 'string' && /quota/i.test(name)) return true;
  if (typeof message === 'string' && /quota/i.test(message)) return true;
  return code === 22;
}

function parseProjectsBlob(raw: string): DiscoveryProject[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed as DiscoveryProject[];
  } catch {
    return null;
  }
}

/**
 * Preserva o payload cru do blob corrompido numa chave separada, para recuperação manual.
 * Só preserva uma vez por blob: leituras seguintes reutilizam a mesma chave de backup.
 */
function preserveCorruptedBlob(raw: string): { backupKey: string | null; detectedAt: string } {
  if (corruption) return corruption;
  let backupKey: string | null = null;
  try {
    backupKey = `${CORRUPTED_BACKUP_PREFIX}${Date.now()}`;
    localStorage.setItem(backupKey, raw);
  } catch {
    backupKey = null;
  }
  corruption = { backupKey, detectedAt: new Date().toISOString() };
  notifyHealthListeners();
  return corruption;
}

/** Teto do JSON importado (~20 MB em caracteres): rejeita payload absurdo antes de parsear. */
const MAX_IMPORT_JSON_CHARS = 20 * 1024 * 1024;

/**
 * Saneia o HTML de protótipo de uma sessão importada (`prototype` e cada `prototypeVersions`),
 * sem tocar no resto da sessão. Sessão sem protótipo volta intacta.
 */
function sanitizeImportedSessionPrototype(session: any): any {
  if (!session || typeof session !== 'object') return session;
  const out = { ...session };
  if (out.prototype && typeof out.prototype === 'object' && typeof out.prototype.html === 'string') {
    out.prototype = { ...out.prototype, html: sanitizePrototypeHtml(out.prototype.html) };
  }
  if (Array.isArray(out.prototypeVersions)) {
    out.prototypeVersions = out.prototypeVersions.map((v: any) =>
      v && typeof v === 'object' && typeof v.html === 'string'
        ? { ...v, html: sanitizePrototypeHtml(v.html) }
        : v
    );
  }
  return out;
}

export const storageService = {
  getAiProvider(): 'openai' | 'gemini' {
    const p = tryGetItem(STORAGE_KEY_AI_PROVIDER);
    if (p === 'gemini') return 'gemini';
    return 'openai';
  },

  setAiProvider(provider: 'openai' | 'gemini'): boolean {
    return trySetItem(STORAGE_KEY_AI_PROVIDER, provider);
  },

  getOpenAiApiKey(): string {
    return tryGetItem(STORAGE_KEY_OPENAI_KEY) || '';
  },

  setOpenAiApiKey(key: string): boolean {
    return trySetItem(STORAGE_KEY_OPENAI_KEY, key.trim());
  },

  getOpenAiModel(): string {
    return tryGetItem(STORAGE_KEY_OPENAI_MODEL) || 'gpt-4o-mini';
  },

  setOpenAiModel(model: string): boolean {
    return trySetItem(STORAGE_KEY_OPENAI_MODEL, model);
  },

  getGeminiApiKey(): string {
    return tryGetItem(STORAGE_KEY_GEMINI_KEY) || '';
  },

  setGeminiApiKey(key: string): boolean {
    return trySetItem(STORAGE_KEY_GEMINI_KEY, key.trim());
  },

  getGeminiModel(): string {
    return tryGetItem(STORAGE_KEY_GEMINI_MODEL) || 'gemini-2.5-flash';
  },

  setGeminiModel(model: string): boolean {
    return trySetItem(STORAGE_KEY_GEMINI_MODEL, model);
  },

  getApiKey(): string {
    const provider = this.getAiProvider();
    if (provider === 'gemini') {
      return this.getGeminiApiKey();
    }
    return this.getOpenAiApiKey();
  },

  setApiKey(key: string): boolean {
    const trimmed = key.trim();
    if (trimmed.startsWith('sk-')) {
      return this.setAiProvider('openai') && this.setOpenAiApiKey(trimmed);
    }
    const provider = this.getAiProvider();
    if (provider === 'gemini') {
      return this.setGeminiApiKey(trimmed);
    }
    return this.setOpenAiApiKey(trimmed);
  },

  getModel(): string {
    const provider = this.getAiProvider();
    return provider === 'gemini' ? this.getGeminiModel() : this.getOpenAiModel();
  },

  setModel(model: string): boolean {
    const provider = this.getAiProvider();
    if (provider === 'gemini') {
      return this.setGeminiModel(model);
    }
    return this.setOpenAiModel(model);
  },

  /** Estado atual da saúde do armazenamento (cota, corrupção, espelho). */
  getStorageHealth(): StorageHealthState {
    return currentHealth();
  },

  /**
   * Assina mudanças na saúde do storage; o ouvinte recebe o estado atual na hora.
   * Devolve a função para cancelar a assinatura.
   */
  subscribeStorageHealth(listener: (health: StorageHealthState) => void): () => void {
    HEALTH_LISTENERS.add(listener);
    try {
      listener(currentHealth());
    } catch {
      // Um ouvinte não pode quebrar o storage.
    }
    return () => {
      HEALTH_LISTENERS.delete(listener);
    };
  },

  /** Estado da corrupção do blob principal (para a UI avisar o usuário). */
  getCorruptionState(): { corrupted: boolean; backupKey: string | null; detectedAt: string | null } {
    return {
      corrupted: corruption !== null,
      backupKey: corruption?.backupKey ?? null,
      detectedAt: corruption?.detectedAt ?? null,
    };
  },

  /**
   * Descarta a chave corrompida (ação explícita do usuário, em dois passos na UI).
   * A cópia preservada continua na chave de backup, para recuperação manual.
   */
  discardCorruptedProjects(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_PROJECTS);
    } catch {
      // Storage bloqueado: nada a remover.
    }
    quotaFallback = null;
    if (corruption) {
      corruption = null;
      notifyHealthListeners();
    }
  },

  /**
   * Descarrega o espelho do IndexedDB ao sair da página ou ao escondê-la.
   * Registra uma única vez; devolve a função para cancelar o registro.
   */
  registerMirrorFlush(): () => void {
    if (typeof window === 'undefined' || mirrorFlushRegistered) return () => {};
    mirrorFlushRegistered = true;
    const flush = () => {
      void this.flushMirror();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mirrorFlushRegistered = false;
    };
  },

  getAllProjects(): DiscoveryProject[] {
    try {
      const data = quotaFallback ? JSON.stringify(quotaFallback) : tryGetItem(STORAGE_KEY_PROJECTS);
      // Começa vazio: o app não cria projeto de exemplo sozinho
      if (!data) return [];
      const parsed = parseProjectsBlob(data);
      if (!parsed) {
        // JSON corrompido (ou válido mas sem ser uma lista): preserva o payload cru e
        // expõe a corrupção; a recuperação do IndexedDB roda em restoreFromIndexedDb().
        // A chave original NÃO é sobrescrita aqui.
        if (!quotaFallback) preserveCorruptedBlob(data);
        console.error(
          'Erro ao ler projetos do storage: o JSON salvo está corrompido. ' +
            'O conteúdo original foi preservado para recuperação manual.'
        );
        return [];
      }
      // Projetos salvos por versões antigas podem não ter estes campos
      return parsed.map(p => ({
        ...p,
        personas: p.personas ?? [],
        bugReports: p.bugReports ?? [],
        stakeholders: p.stakeholders ?? [],
        notes: p.notes ?? [],
        scheduledMeetings: p.scheduledMeetings ?? [],
        // Protótipo legado (só `prototype`) vira a v1 na leitura, sem perder dados.
        sessions: (p.sessions ?? []).map(ensurePrototypeVersions)
      }));
    } catch (e) {
      console.error('Erro ao ler projetos do storage:', e);
      return [];
    }
  },

  saveAllProjects(projects: DiscoveryProject[]) {
    // Nunca apaga a chave corrompida com estado vazio sem confirmação do usuário:
    // um save de [] aqui destruiria dados que ainda estão na chave (mesmo que ilegíveis).
    if (projects.length === 0 && corruption) {
      const raw = tryGetItem(STORAGE_KEY_PROJECTS);
      if (raw && !parseProjectsBlob(raw)) {
        console.warn(
          'saveAllProjects ignorado: a chave de projetos está corrompida. ' +
            'Descarte-a no Hub do projeto antes de apagar tudo.'
        );
        return;
      }
      // A chave já não está corrompida (ex.: foi recuperada): o flag ficou obsoleto.
      corruption = null;
    }
    let healthChanged = false;
    try {
      localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
      quotaFallback = null;
      if (quotaExceeded) {
        quotaExceeded = false;
        healthChanged = true;
      }
      // Uma gravação válida substitui o blob corrompido: o flag não vale mais.
      if (corruption) {
        corruption = null;
        healthChanged = true;
      }
    } catch (e: unknown) {
      if (isQuotaExceededError(e)) {
        if (!quotaExceeded) {
          quotaExceeded = true;
          healthChanged = true;
        }
        console.warn('Aviso: localStorage atingiu o limite de cota. Mantendo cópia em memória e no IndexedDB:', e);
      } else {
        console.warn('Aviso: não foi possível salvar no localStorage:', e);
      }
      // A cópia em memória não pode lançar fora do try: se não serializar, fica a anterior.
      try {
        quotaFallback = JSON.parse(JSON.stringify(projects)) as DiscoveryProject[];
      } catch (copyError) {
        console.warn('Aviso: não foi possível guardar a cópia em memória:', copyError);
      }
    }
    if (healthChanged) notifyHealthListeners();
    // O espelho continua mesmo com a cota cheia; a falha dele fica na saúde do storage.
    void this.mirrorToIndexedDb(projects).catch(() => {
      // Melhor esforço: o erro já foi registrado em lastMirrorError e avisado.
    });
  },

  /** Projeto ativo; se o id salvo não existe mais, o primeiro; `null` se não há nenhum projeto. */
  getActiveProject(): DiscoveryProject | null {
    const projects = this.getAllProjects();
    const activeId = tryGetItem(STORAGE_KEY_ACTIVE_PROJECT_ID);
    return projects.find(p => p.id === activeId) ?? projects[0] ?? null;
  },

  /** Apaga todos os projetos (no localStorage e no espelho do IndexedDB) e o projeto ativo. */
  clearAllProjects(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_PROJECTS);
      localStorage.removeItem(STORAGE_KEY_ACTIVE_PROJECT_ID);
    } catch {
      // Storage bloqueado: nada a remover.
    }
    quotaFallback = null;
    if (corruption || quotaExceeded) {
      corruption = null;
      quotaExceeded = false;
      notifyHealthListeners();
    }
    void this.mirrorToIndexedDb([]).catch(() => {
      // Melhor esforço: o erro já foi registrado em lastMirrorError e avisado.
    });
  },

  /** Id guardado como ativo, sem checar se o projeto ainda existe. */
  getActiveProjectId(): string | null {
    return tryGetItem(STORAGE_KEY_ACTIVE_PROJECT_ID);
  },

  setActiveProjectId(id: string): boolean {
    return trySetItem(STORAGE_KEY_ACTIVE_PROJECT_ID, id);
  },

  saveActiveProject(project: DiscoveryProject) {
    const projects = this.getAllProjects();
    const index = projects.findIndex(p => p.id === project.id);
    if (index >= 0) {
      projects[index] = { ...project, updatedAt: new Date().toISOString() };
    } else {
      projects.push({ ...project, updatedAt: new Date().toISOString() });
    }
    this.saveAllProjects(projects);
  },

    /** Importa um projeto exportado em JSON. Gera novo ID para evitar sobrescrever existentes. */
  importProject(json: string): DiscoveryProject {
    if (json.length > MAX_IMPORT_JSON_CHARS) {
      throw new Error('Arquivo muito grande: a importação aceita no máximo 20 MB.');
    }
    let data: any;
    try {
      data = JSON.parse(json);
    } catch {
      throw new Error('Arquivo inválido: não é um JSON.');
    }
    if (!data || typeof data !== 'object' || !Array.isArray(data.sessions) || !data.prd || typeof data.name !== 'string') {
      throw new Error('Arquivo inválido: não parece ser um projeto do Discovery ao Done.');
    }
    if (data.sessions.some((s: unknown) => !s || typeof s !== 'object')) {
      throw new Error('Arquivo inválido: as sessões do projeto estão em formato inesperado.');
    }
    const imported: DiscoveryProject = {
      ...data,
      id: newId('proj'),
      name: data.name + ' (importado)',
      sessions: data.sessions.map(sanitizeImportedSessionPrototype),
      okrs: Array.isArray(data.okrs) ? data.okrs : [],
      epics: Array.isArray(data.epics) ? data.epics : [],
      decisionLog: Array.isArray(data.decisionLog) ? data.decisionLog : [],
      updatedAt: new Date().toISOString()
    };
    const projects = this.getAllProjects();
    projects.unshift(imported);
    this.saveAllProjects(projects);
    this.setActiveProjectId(imported.id);
    return imported;
  },

  createNewProject(name: string, description: string, blueprintId?: ProjectBlueprintId): DiscoveryProject {
    const newProj: DiscoveryProject = {
      id: newId('proj'),
      name: name || 'Novo Projeto de Discovery',
      description: description || 'Descoberta de necessidades e oportunidades de produto.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sessions: [],
      okrs: [],
      epics: [],
      prd: {
        id: newId('prd'),
        title: `PRD: ${name}`,
        version: '0.1.0 (Rascunho Inicial)',
        lastUpdated: new Date().toLocaleDateString('pt-BR'),
        // Vazios de propósito: o que o usuário não escreveu não deve aparecer como se fosse conteúdo
        problemStatement: '',
        targetAudience: '',
        valueProposition: '',
        inScope: [],
        outOfScope: [],
        successMetrics: [],
        assumptions: [],
        risksAndMitigations: []
      },
      leanCanvas: {
        problem: [],
        existingAlternatives: [],
        customerSegments: [],
        earlyAdopters: [],
        uniqueValueProposition: '',
        highLevelConcept: '',
        solution: [],
        channels: [],
        revenueStreams: [],
        costStructure: [],
        keyMetrics: [],
        unfairAdvantage: ''
      },
      decisionLog: [],
      personas: [],
      bugReports: [],
      stakeholders: [],
      notes: [],
      scheduledMeetings: []
    };

    const projects = this.getAllProjects();
    projects.unshift(blueprintId && blueprintId !== 'blank' ? applyBlueprintToNewProject(newProj, blueprintId) : newProj);
    this.saveAllProjects(projects);
    this.setActiveProjectId(newProj.id);
    return projects[0];
  },

  deleteProject(projectId: string): DiscoveryProject[] {
    const projects = this.getAllProjects().filter(p => p.id !== projectId);
    this.saveAllProjects(projects);
    if (projects.length > 0) {
      this.setActiveProjectId(projects[0].id);
    } else {
      try {
        localStorage.removeItem(STORAGE_KEY_ACTIVE_PROJECT_ID);
      } catch {
        // Storage bloqueado: nada a remover.
      }
    }
    return projects;
  },

  /**
   * Aplica `update` ao projeto com esse id sem mutar o original e persiste o resultado.
   * Devolve o projeto atualizado, ou `undefined` se o id não existir.
   */
  updateProject(projectId: string, update: (project: DiscoveryProject) => DiscoveryProject): DiscoveryProject | undefined {
    const projects = this.getAllProjects();
    const current = projects.find(p => p.id === projectId);
    if (!current) return undefined;
    const updated: DiscoveryProject = { ...update(current), updatedAt: new Date().toISOString() };
    this.saveAllProjects(projects.map(p => (p.id === projectId ? updated : p)));
    return updated;
  },

  addBugReport(projectId: string, bug: Omit<import('../types/discovery').BugReportItem, 'id'>): import('../types/discovery').BugReportItem {
    const newBug: import('../types/discovery').BugReportItem = {
      ...bug,
      id: newId('bug')
    };
    const updated = this.updateProject(projectId, p => ({ ...p, bugReports: [newBug, ...(p.bugReports ?? [])] }));
    if (!updated) throw new Error(`Projeto não encontrado: ${projectId}`);
    return newBug;
  },

  updateStoryChecklists(
    projectId: string,
    epicId: string,
    featId: string,
    storyId: string,
    dor: import('../types/discovery').ChecklistItem[],
    dod: import('../types/discovery').ChecklistItem[]
  ) {
    this.updateProject(projectId, p => ({
      ...p,
      epics: p.epics.map(epic => epic.id !== epicId ? epic : {
        ...epic,
        features: epic.features.map(feat => feat.id !== featId ? feat : {
          ...feat,
          userStories: feat.userStories.map(story =>
            story.id !== storyId ? story : { ...story, dorChecklist: dor, dodChecklist: dod }
          )
        })
      })
    }));
  },

  createNewSession(projectId: string, title?: string, participants?: string[]): MeetingSession {
    const project = this.getAllProjects().find(p => p.id === projectId);
    if (!project) throw new Error(`Projeto não encontrado: ${projectId}`);
    const newSession: MeetingSession = {
      id: newId('sess'),
      title: title || `Sessão de Discovery #${(project.sessions.length + 1)}`,
      date: new Date().toLocaleDateString('pt-BR'),
      durationSeconds: 0,
      participants: participants && participants.length > 0 ? participants : ['Entrevistador (PM)', 'Usuário'],
      rawTranscript: [],
      summary: {
        tldr: 'Sessão em andamento...',
        mainTakeaways: [],
        actionItems: [],
        goldenQuotes: []
      },
      liveQuestions: [],
      painPoints: [],
      jtbds: [],
      mindMapNodes: [
        { id: 'node-root', label: title || project.name, type: 'root', x: 400, y: 250, color: '#6366f1' }
      ],
      mindMapEdges: [],
      userFlowSteps: []
    };

    this.updateProject(projectId, p => ({ ...p, sessions: [newSession, ...p.sessions], activeSessionId: newSession.id }));
    return newSession;
  },

  /**
   * Espelha os projetos no IndexedDB, substituindo o conteúdo anterior (assim exclusões também
   * chegam lá). As gravações rodam em fila; a promessa resolve quando esta já foi concluída.
   * Uma falha transitória é tentada de novo uma vez; se as duas tentativas falharem, a promessa
   * rejeita de verdade e a falha fica registrada na saúde do storage (a fila continua valendo).
   */
  mirrorToIndexedDb(projects: DiscoveryProject[]): Promise<void> {
    const attempt = () => writeAllToIndexedDb(projects);
    const task = mirrorQueue.then(attempt).catch(() => attempt());
    mirrorQueue = task.then(
      () => {
        if (lastMirrorError !== null) {
          lastMirrorError = null;
          notifyHealthListeners();
        }
      },
      (error) => {
        lastMirrorError = error;
        console.warn('Falha ao espelhar no IndexedDB (após 1 retry):', error);
        notifyHealthListeners();
      }
    );
    return task;
  },

  /** Espera todas as gravações pendentes no IndexedDB terminarem. */
  flushMirror(): Promise<void> {
    return mirrorQueue;
  },

  /**
   * Lê todos os projetos espelhados no IndexedDB. O status distingue "sem espelho"
   * (`unavailable`: navegador sem IndexedDB; `ok` com lista vazia: espelho vazio) de
   * "o espelho quebrou" (`error`): erro nunca vira `[]` silencioso.
   */
  async getProjectsFromIndexedDb(): Promise<IndexedDbReadResult> {
    try {
      const db = await openIndexedDb();
      if (!db) return { status: 'unavailable', projects: [] };
      return await new Promise<IndexedDbReadResult>((resolve) => {
        try {
          const request = db.transaction(INDEXED_DB_STORE, 'readonly').objectStore(INDEXED_DB_STORE).getAll();
          request.onsuccess = () => { db.close(); resolve({ status: 'ok', projects: (request.result as DiscoveryProject[]) || [] }); };
          request.onerror = () => { db.close(); resolve({ status: 'error', projects: [] }); };
        } catch {
          try { db.close(); } catch {
            // Fechar um banco já fechado não pode mascarar o erro da leitura.
          }
          resolve({ status: 'error', projects: [] });
        }
      });
    } catch {
      return { status: 'error', projects: [] };
    }
  },

  /**
   * Traz do IndexedDB os projetos que faltam no localStorage (ex.: dados do site limpos) ou que lá
   * estão mais novos (ex.: a última gravação estourou a cota). Projetos só locais são mantidos.
   * Se o blob local estiver corrompido, ele já é preservado pela leitura abaixo e, havendo espelho,
   * é substituído pelos dados recuperados. Devolve true se o localStorage foi atualizado.
   */
  async restoreFromIndexedDb(): Promise<boolean> {
    const mirrored = await this.getProjectsFromIndexedDb();
    if (mirrored.status === 'error') {
      lastMirrorError = new Error('Falha ao ler o espelho do IndexedDB');
      notifyHealthListeners();
      return false;
    }
    if (mirrored.projects.length === 0) return false;

    const local = this.getAllProjects();
    const byId = new Map(local.map(p => [p.id, p]));
    let changed = false;
    for (const project of mirrored.projects) {
      const current = byId.get(project.id);
      if (!current || (project.updatedAt ?? '') > (current.updatedAt ?? '')) {
        byId.set(project.id, project);
        changed = true;
      }
    }
    if (!changed) return false;

    this.saveAllProjects([...byId.values()]);
    return true;
  }
};

/**
 * Troca o conteúdo do IndexedDB pelos projetos recebidos, em uma única transação.
 * Falha de verdade em `tx.onerror/onabort` (rejeita) em vez de resolver como sucesso.
 * Sem suporte a IndexedDB, resolve sem fazer nada.
 */
async function writeAllToIndexedDb(projects: DiscoveryProject[]): Promise<void> {
  const db = await openIndexedDb();
  if (!db) return;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(INDEXED_DB_STORE, 'readwrite');
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => {
      const error = tx.error ?? new Error('Transação do IndexedDB abortada');
      db.close();
      reject(error);
    };
    try {
      const store = tx.objectStore(INDEXED_DB_STORE);
      store.clear();
      for (const project of projects) store.put(project);
    } catch (error) {
      // put/clear que lança na hora (ex.: projeto sem id): aborta e rejeita de verdade.
      try { tx.abort(); } catch {
        // Transação já encerrada.
      }
      db.close();
      reject(error instanceof Error ? error : new Error('Falha ao espelhar no IndexedDB'));
    }
  });
}

const INDEXED_DB_NAME = 'discovery_done_indexed_db';
const INDEXED_DB_VERSION = 1;
const INDEXED_DB_STORE = 'projects_store';

function openIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(INDEXED_DB_NAME, INDEXED_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(INDEXED_DB_STORE)) {
          db.createObjectStore(INDEXED_DB_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

