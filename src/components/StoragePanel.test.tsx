import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StoragePanel } from './StoragePanel';
import { storageService } from '../services/storageService';
import { exportService } from '../services/exportService';
import { INITIAL_MOCK_PROJECT } from '../services/mockDataService';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  storageService.discardCorruptedProjects();
  vi.restoreAllMocks();
});

describe('StoragePanel: medidor de armazenamento', () => {
  it('mostra o uso em MB e o percentual do limite de 5 MB', async () => {
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    render(<StoragePanel project={INITIAL_MOCK_PROJECT} />);

    await waitFor(() => expect(screen.getByText(/de 5,0 MB/)).toBeTruthy());
    expect(screen.getByRole('button', { name: /Exportar backup agora/ })).toBeTruthy();
  });

  it('exportar backup baixa o JSON com todos os projetos', async () => {
    const download = vi.spyOn(exportService, 'downloadFile').mockImplementation(() => {});
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    render(<StoragePanel project={INITIAL_MOCK_PROJECT} />);
    fireEvent.click(await screen.findByRole('button', { name: /Exportar backup agora/ }));

    expect(download).toHaveBeenCalledWith(
      expect.stringContaining(INITIAL_MOCK_PROJECT.id),
      expect.stringMatching(/^discovery-done-backup-\d{4}-\d{2}-\d{2}\.json$/),
      'application/json'
    );
    await waitFor(() => expect(screen.getByText(/Backup exportado/)).toBeTruthy());
    download.mockRestore();
  });

  it('mostra o aviso de cota quando o uso passa de 70% do limite', async () => {
    const big = { ...INITIAL_MOCK_PROJECT, description: 'x'.repeat(3_800_000) };
    storageService.saveAllProjects([big]);

    render(<StoragePanel project={big} />);

    await waitFor(() => expect(screen.getByText(/acima de 70%/i)).toBeTruthy());
    expect(screen.getByRole('button', { name: /Exportar backup agora/ })).toBeTruthy();
  });

  it('não mostra aviso de cota com uso baixo', async () => {
    storageService.saveAllProjects([INITIAL_MOCK_PROJECT]);

    render(<StoragePanel project={INITIAL_MOCK_PROJECT} />);

    await waitFor(() => expect(screen.getByText(/de 5,0 MB/)).toBeTruthy());
    expect(screen.queryByText(/acima de 70%/i)).toBeNull();
  });
});

describe('StoragePanel: dados corrompidos', () => {
  it('avisa quando o JSON está corrompido e mostra a chave da cópia preservada', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');

    render(<StoragePanel project={INITIAL_MOCK_PROJECT} />);

    await waitFor(() => expect(screen.getByText(/dados salvos.*corrompidos/i)).toBeTruthy());
    expect(screen.getByText(/discovery_done_projects_v1_corrupted_/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Baixar cópia preservada/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Descartar dados corrompidos/ })).toBeTruthy();
  });

  it('baixar a cópia preservada baixa o payload cru', async () => {
    const download = vi.spyOn(exportService, 'downloadFile').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');

    render(<StoragePanel project={INITIAL_MOCK_PROJECT} />);
    fireEvent.click(await screen.findByRole('button', { name: /Baixar cópia preservada/ }));

    expect(download).toHaveBeenCalledWith('{corrompido', expect.stringMatching(/corrompido/), 'application/json');
    download.mockRestore();
  });

  it('descartar pede confirmação em dois passos e limpa a chave corrompida', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');

    render(<StoragePanel project={INITIAL_MOCK_PROJECT} />);
    fireEvent.click(await screen.findByRole('button', { name: /Descartar dados corrompidos/ }));

    const confirm = await screen.findByRole('button', { name: /Confirmar descarte/ });
    fireEvent.click(confirm);

    await waitFor(() => expect(screen.queryByText(/dados salvos.*corrompidos/i)).toBeNull());
    expect(localStorage.getItem('discovery_done_projects_v1')).toBeNull();
  });

  it('o primeiro clique em descartar não apaga nada', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('discovery_done_projects_v1', '{corrompido');

    render(<StoragePanel project={INITIAL_MOCK_PROJECT} />);
    fireEvent.click(await screen.findByRole('button', { name: /Descartar dados corrompidos/ }));

    expect(localStorage.getItem('discovery_done_projects_v1')).toBe('{corrompido');
    expect(await screen.findByRole('button', { name: /Confirmar descarte/ })).toBeTruthy();
  });
});
