import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProductAuditView } from './ProductAuditView';
import { runAgent } from '../services/agentService';
import type { DiscoveryProject } from '../types/discovery';

// Caracterização do comportamento atual da Banca Validadora (E6.3): o que ela mostra e faz hoje,
// para provar depois da fusão com o Espaço do PO que nada se perdeu.
vi.mock('../services/agentService', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/agentService')>();
  return { ...actual, runAgent: vi.fn() };
});

const runMock = vi.mocked(runAgent);
const writeText = vi.fn().mockResolvedValue(undefined);

const projectFixture = {
  id: 'proj-1',
  name: 'Projeto Teste',
  epics: [],
} as unknown as DiscoveryProject;

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  writeText.mockClear();
  runMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe('ProductAuditView: cabeçalho e notas da banca', () => {
  it('mostra o título da banca e os 5 cartões de nota', () => {
    render(<ProductAuditView project={projectFixture} />);

    expect(screen.getByText('Validação de Produto, Backlog, UX & UI')).toBeTruthy();
    expect(screen.getByText('Banca Especialista de Auditoria')).toBeTruthy();
    expect(screen.getByText('92/100')).toBeTruthy();
    expect(screen.getByText('88/100')).toBeTruthy();
    expect(screen.getByText('90/100')).toBeTruthy();
    expect(screen.getByText('85/100')).toBeTruthy();
    expect(screen.getByText('94/100')).toBeTruthy();
  });

  it('mostra os 5 agentes avaliadores no seletor', () => {
    render(<ProductAuditView project={projectFixture} />);

    expect(screen.getByRole('button', { name: /Agente PM/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Agente PO/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Especialista em Produto/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Auditor de UX/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Designer de UI/ })).toBeTruthy();
  });
});

describe('ProductAuditView: parecer offline por agente', () => {
  it('mostra o parecer offline do PM por padrão, com o nome do projeto', () => {
    render(<ProductAuditView project={projectFixture} />);

    expect(screen.getByText('Parecer Técnico: Agente PM (Estratégia & Discovery)')).toBeTruthy();
    const pre = document.querySelector('pre');
    expect(pre?.textContent).toContain('Parecer do Principal Product Manager');
    expect(pre?.textContent).toContain('Projeto Teste');
  });

  it('trocar o agente mostra o parecer offline dele', () => {
    render(<ProductAuditView project={projectFixture} />);

    fireEvent.click(screen.getByRole('button', { name: /Agente PO/ }));

    expect(screen.getByText('Parecer Técnico: Agente PO (Backlog & INVEST)')).toBeTruthy();
    expect(document.querySelector('pre')?.textContent).toContain('Parecer do Lead Product Owner');
  });

  it('o parecer offline do PO reflete a contagem real de épicos e histórias do projeto', () => {
    const project = {
      ...projectFixture,
      epics: [
        { id: 'e1', features: [{ id: 'f1', userStories: [{ id: 's1' }, { id: 's2' }] }] },
        { id: 'e2', features: [] },
      ],
    } as unknown as DiscoveryProject;
    render(<ProductAuditView project={project} />);

    fireEvent.click(screen.getByRole('button', { name: /Agente PO/ }));

    expect(document.querySelector('pre')?.textContent).toContain('2 épicos, 2 histórias');
  });
});

describe('ProductAuditView: avaliação com IA', () => {
  it('reavaliar um agente com IA mostra o texto da IA no lugar do parecer offline', async () => {
    runMock.mockResolvedValue({ text: 'Parecer da IA sobre o PM' });
    render(<ProductAuditView project={projectFixture} />);

    fireEvent.click(screen.getByRole('button', { name: /Reavaliar com IA/ }));

    expect(await screen.findByText('Parecer da IA sobre o PM')).toBeTruthy();
    expect(runMock).toHaveBeenCalledTimes(1);
    expect(runMock.mock.calls[0][0]).toMatchObject({ id: 'audit-pm' });
    expect(runMock.mock.calls[0][1]).toBe(projectFixture);
  });

  it('auditar com toda a banca roda os 5 agentes', async () => {
    runMock.mockResolvedValue({ text: 'Parecer da IA' });
    render(<ProductAuditView project={projectFixture} />);

    fireEvent.click(screen.getByRole('button', { name: /Auditar com Toda a Banca/ }));

    await screen.findByText('Parecer da IA');
    expect(runMock).toHaveBeenCalledTimes(5);
    expect(runMock.mock.calls.map(c => (c[0] as unknown as { id: string }).id).sort()).toEqual(
      ['audit-pm', 'audit-po', 'audit-product-specialist', 'audit-ui', 'audit-ux'],
    );
  });

  it('sem IA, reavaliar mostra o parecer offline e avisa que não há chave', async () => {
    runMock.mockResolvedValue({ text: '', error: 'sem chave' });
    render(<ProductAuditView project={projectFixture} />);

    fireEvent.click(screen.getByRole('button', { name: /Reavaliar com IA/ }));

    expect(await screen.findByText(/Chave de IA não configurada ou offline/)).toBeTruthy();
    expect(document.querySelector('pre')?.textContent).toContain('Parecer do Principal Product Manager');
  });

  it('copiar o parecer escreve o texto gerado na área de transferência', async () => {
    runMock.mockResolvedValue({ text: 'Parecer da IA sobre o PM' });
    render(<ProductAuditView project={projectFixture} />);

    fireEvent.click(screen.getByRole('button', { name: /Reavaliar com IA/ }));
    expect(await screen.findByText('Parecer da IA sobre o PM')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Copiar Parecer/ }));

    expect(writeText).toHaveBeenCalledWith('Parecer da IA sobre o PM');
    expect(await screen.findByRole('button', { name: /Copiado/ })).toBeTruthy();
  });
});
