import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { CopilotView } from './CopilotView';
import { storageService } from '../services/storageService';
import type { DiscoveryProject } from '../types/discovery';

// E6.3: o Espaço do PO e a Banca Validadora fundidos no Copiloto, com papéis claros.
// Nada some: as duas telas vivem aqui como abas, com os mesmos dados e as mesmas ações.
let projectId: string;
const load = (): DiscoveryProject => storageService.getAllProjects().find(p => p.id === projectId)!;

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
  projectId = storageService.createNewProject('Meu produto', 'Descrição').id;
  window.location.hash = '#/copilot';
});

afterEach(() => {
  cleanup();
  window.location.hash = '#/';
});

describe('CopilotView: os dois papéis numa só tela', () => {
  it('mostra o título, explica os papéis e abre no chat do PO', () => {
    render(<CopilotView project={load()} />);

    expect(screen.getByText('Copiloto')).toBeTruthy();
    expect(screen.getByText(/o copiloto conversa com o contexto do projeto/)).toBeTruthy();
    expect(screen.getByText(/cinco especialistas avaliam o produto/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Chat do PO — Copiloto/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Banca Validadora — 5 especialistas/ })).toBeTruthy();
    // Aba do chat: o Espaço do PO, com seus atalhos
    expect(screen.getByText('Espaço do PO')).toBeTruthy();
    expect(screen.getByText(/Quais riscos eu ainda não validei/)).toBeTruthy();
    expect(screen.getByPlaceholderText(/Pergunte ou peça/)).toBeTruthy();
  });

  it('a aba da banca mostra a Banca Validadora com notas e pareceres', () => {
    render(<CopilotView project={load()} />);

    fireEvent.click(screen.getByRole('button', { name: /Banca Validadora — 5 especialistas/ }));

    expect(screen.getByText('Validação de Produto, Backlog, UX & UI')).toBeTruthy();
    expect(screen.getByText('Banca Especialista de Auditoria')).toBeTruthy();
    expect(screen.getByText('92/100')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Auditar com Toda a Banca/ })).toBeTruthy();
    expect(screen.queryByText('Espaço do PO')).toBeNull();
  });

  it('voltar para o chat mostra o Espaço do PO de novo', () => {
    render(<CopilotView project={load()} />);

    fireEvent.click(screen.getByRole('button', { name: /Banca Validadora — 5 especialistas/ }));
    fireEvent.click(screen.getByRole('button', { name: /Chat do PO — Copiloto/ }));

    expect(screen.getByText('Espaço do PO')).toBeTruthy();
    expect(screen.queryByText('Validação de Produto, Backlog, UX & UI')).toBeNull();
  });

  it('o histórico do chat sobrevive à troca de abas', async () => {
    render(<CopilotView project={load()} />);

    fireEvent.change(screen.getByPlaceholderText(/Pergunte ou peça/), { target: { value: 'Qual o orçamento aprovado?' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar/ }));
    expect(await screen.findByText(/Não encontrei nada registrado/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Banca Validadora — 5 especialistas/ }));
    fireEvent.click(screen.getByRole('button', { name: /Chat do PO — Copiloto/ }));

    expect(screen.getByText('Qual o orçamento aprovado?')).toBeTruthy();
    expect(screen.getByText(/Não encontrei nada registrado/)).toBeTruthy();
  });
});

describe('CopilotView: hashes legados abrem a aba do papel correspondente', () => {
  it('#/product_audit abre o Copiloto já na banca', () => {
    window.location.hash = '#/product_audit';
    render(<CopilotView project={load()} />);

    expect(screen.getByText('Validação de Produto, Backlog, UX & UI')).toBeTruthy();
    expect(screen.queryByText('Espaço do PO')).toBeNull();
  });

  it('#/po_space abre o Copiloto já no chat', () => {
    window.location.hash = '#/po_space';
    render(<CopilotView project={load()} />);

    expect(screen.getByText('Espaço do PO')).toBeTruthy();
    expect(screen.queryByText('Validação de Produto, Backlog, UX & UI')).toBeNull();
  });
});
