import { describe, expect, it } from 'vitest';
import {
  buildStorageUsage,
  formatStorageSize,
  getStorageUsage,
  LOCAL_STORAGE_LIMIT_BYTES,
  measureProjectsBlobBytes,
  STORAGE_WARNING_THRESHOLD,
} from './storageHealthService';

describe('storageHealthService: medição do blob', () => {
  it('mede o tamanho do blob pelo JSON dos projetos', () => {
    const projects = [{ id: 'a', name: 'Projeto A' }];

    expect(measureProjectsBlobBytes(projects)).toBe(JSON.stringify(projects).length);
  });

  it('devolve 0 quando o conteúdo não serializa', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(measureProjectsBlobBytes(circular)).toBe(0);
  });

  it('o percentual é a fração do limite de ~5 MB', () => {
    const projects = [{ pad: 'x'.repeat(1024) }];
    const usage = buildStorageUsage(projects);

    expect(usage.bytes).toBe(JSON.stringify(projects).length);
    expect(usage.percent).toBeCloseTo(usage.bytes / LOCAL_STORAGE_LIMIT_BYTES);
    expect(usage.warning).toBe(false);
  });

  it('o aviso dispara a partir de 70% do limite', () => {
    const big = 'x'.repeat(Math.ceil(LOCAL_STORAGE_LIMIT_BYTES * STORAGE_WARNING_THRESHOLD));
    const usage = buildStorageUsage([{ pad: big }]);

    expect(usage.percent).toBeGreaterThanOrEqual(STORAGE_WARNING_THRESHOLD);
    expect(usage.warning).toBe(true);
  });

  it('o aviso não dispara abaixo de 70% do limite', () => {
    const medium = 'x'.repeat(Math.floor(LOCAL_STORAGE_LIMIT_BYTES * STORAGE_WARNING_THRESHOLD) - 100);
    const usage = buildStorageUsage([{ pad: medium }]);

    expect(usage.percent).toBeLessThan(STORAGE_WARNING_THRESHOLD);
    expect(usage.warning).toBe(false);
  });

  it('usa a estimativa do navegador quando disponível', () => {
    const usage = buildStorageUsage([{ id: 'a' }], { quota: 10 * 1024 * 1024, usage: 123456 });

    expect(usage.quotaBytes).toBe(10 * 1024 * 1024);
    expect(usage.browserUsageBytes).toBe(123456);
  });

  it('sem estimativa do navegador, quota e uso ficam nulos', async () => {
    const usage = await getStorageUsage([{ id: 'a' }]);

    expect(usage.bytes).toBe(JSON.stringify([{ id: 'a' }]).length);
    expect(usage.quotaBytes).toBeNull();
    expect(usage.browserUsageBytes).toBeNull();
  });

  it('formata o tamanho em MB no padrão pt-BR', () => {
    expect(formatStorageSize(1024 * 1024)).toBe('1,0 MB');
    expect(formatStorageSize(512 * 1024)).toBe('0,5 MB');
    expect(formatStorageSize(LOCAL_STORAGE_LIMIT_BYTES)).toBe('5,0 MB');
  });
});
