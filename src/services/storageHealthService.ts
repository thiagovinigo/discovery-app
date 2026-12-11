/**
 * Medição do uso do armazenamento local (correção P0 nº 3 da auditoria).
 * O limite prático do localStorage é ~5 MB na maioria dos navegadores; o aviso
 * dispara a partir de 70% para o usuário exportar um backup antes de estourar.
 */

/** Teto aproximado do localStorage (~5 MB em caracteres UTF-16). */
export const LOCAL_STORAGE_LIMIT_BYTES = 5 * 1024 * 1024;

/** Fração do limite a partir da qual o app avisa que o armazenamento está cheio. */
export const STORAGE_WARNING_THRESHOLD = 0.7;

export interface StorageUsage {
  /** Tamanho do blob de projetos (JSON.stringify(...).length). */
  bytes: number;
  /** Mesmo tamanho, em megabytes. */
  megabytes: number;
  /** Fração do limite do localStorage (pode passar de 1). */
  percent: number;
  /** Verdadeiro quando `percent` cruza STORAGE_WARNING_THRESHOLD. */
  warning: boolean;
  /** Cota total do navegador (navigator.storage.estimate), quando disponível. */
  quotaBytes: number | null;
  /** Uso total do navegador (navigator.storage.estimate), quando disponível. */
  browserUsageBytes: number | null;
}

export interface StorageEstimate {
  quota?: number;
  usage?: number;
}

/** Tamanho do blob de projetos em caracteres (o que o localStorage conta). */
export function measureProjectsBlobBytes(projects: unknown): number {
  try {
    const json = JSON.stringify(projects);
    return json ? json.length : 0;
  } catch {
    return 0;
  }
}

/** Monta o uso a partir do blob de projetos e, quando houver, da estimativa do navegador. */
export function buildStorageUsage(projects: unknown, estimate?: StorageEstimate | null): StorageUsage {
  const bytes = measureProjectsBlobBytes(projects);
  const percent = bytes / LOCAL_STORAGE_LIMIT_BYTES;
  return {
    bytes,
    megabytes: bytes / (1024 * 1024),
    percent,
    warning: percent >= STORAGE_WARNING_THRESHOLD,
    quotaBytes: typeof estimate?.quota === 'number' ? estimate.quota : null,
    browserUsageBytes: typeof estimate?.usage === 'number' ? estimate.usage : null,
  };
}

/** Mede o uso atual: blob de projetos + `navigator.storage.estimate()` quando disponível. */
export async function getStorageUsage(projects: unknown): Promise<StorageUsage> {
  let estimate: StorageEstimate | null = null;
  try {
    const raw = await navigator.storage?.estimate?.();
    if (raw) estimate = raw;
  } catch {
    estimate = null;
  }
  return buildStorageUsage(projects, estimate);
}

/** "1,0 MB", "0,5 MB", "5,0 MB". */
export function formatStorageSize(bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  return `${megabytes.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
}
