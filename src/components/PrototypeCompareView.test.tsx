import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { PrototypeCompareView } from './PrototypeCompareView';
import type { PrototypeScreen, PrototypeVersion } from '../types/discovery';

afterEach(cleanup);

const screenA1: PrototypeScreen = {
  id: 'proto-screen-st-1',
  stepNumber: 1,
  title: 'Consultar fornecedor',
  actor: 'Comprador',
  goal: 'Validar fornecedor',
  fields: ['Campo: Fornecedor', 'Campo: CNPJ'],
  primaryAction: 'Finalizar',
  secondaryActions: ['Salvar rascunho'],
  errorState: 'CNPJ inválido',
  storyTitles: ['Validar CNPJ']
};
const screenB1: PrototypeScreen = {
  id: 'proto-screen-st-2',
  stepNumber: 2,
  title: 'Emitir pedido',
  actor: 'Comprador',
  goal: 'Emitir o pedido sem travar',
  fields: ['Campo: Pedido'],
  primaryAction: 'Emitir pedido',
  secondaryActions: ['Salvar rascunho'],
  storyTitles: ['Emitir pedido']
};
const screenA2: PrototypeScreen = {
  ...screenA1,
  title: 'Consultar fornecedor e aprovar',
  fields: ['Campo: Fornecedor', 'Campo: Endereço'],
  primaryAction: 'Aprovar e avançar',
  errorState: undefined
};
const screenC2: PrototypeScreen = {
  id: 'proto-screen-st-3',
  stepNumber: 3,
  title: 'Nova etapa',
  actor: 'Aprovador',
  goal: 'Revisar antes de finalizar',
  fields: ['Campo: Revisão'],
  primaryAction: 'Confirmar revisão',
  secondaryActions: ['Salvar rascunho'],
  storyTitles: []
};

const makeVersion = (version: number, screens: PrototypeScreen[]): PrototypeVersion => ({
  version,
  generatedAt: `2026-11-0${version}T10:00:00.000Z`,
  source: version === 1 ? 'offline' : 'ai',
  origin: 'geração inicial',
  screens,
  html: `<!DOCTYPE html><html><body><h1>Protótipo v${version}</h1></body></html>`
});

const twoVersions = [makeVersion(1, [screenA1, screenB1]), makeVersion(2, [screenA2, screenC2])];

const renderCompare = (versions: PrototypeVersion[], onClose = vi.fn()) => {
  render(<PrototypeCompareView versions={versions} onClose={onClose} />);
  return { onClose };
};

describe('PrototypeCompareView (Fase 2 — protótipo vivo)', () => {
  it('estado vazio com 1 versão: explica que o diff precisa de pelo menos 2 versões', () => {
    renderCompare([makeVersion(1, [screenA1])]);

    expect(screen.getByText(/a comparação precisa de pelo menos 2 versões/i)).toBeTruthy();
    expect(screen.queryByText(/Tela 1 alterada/i)).toBeNull();
  });

  it('estado vazio com 0 versões, sem conteúdo fictício', () => {
    renderCompare([]);

    expect(screen.getByText(/a comparação precisa de pelo menos 2 versões/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Tela \d/i })).toBeNull();
  });

  it('por padrão compara a versão atual com a anterior e lista o que mudou no topo', () => {
    renderCompare(twoVersions);

    expect(screen.getByText(/Tela 1 alterada: título alterado, ação primária alterada, estado de erro removido, campo “Campo: Endereço” adicionado, campo “Campo: CNPJ” removido/i)).toBeTruthy();
    expect(screen.getByText(/Tela 2 removida: Emitir pedido/i)).toBeTruthy();
    expect(screen.getByText(/Tela 3 adicionada: Nova etapa/i)).toBeTruthy();
  });

  it('avisa quando as versões escolhidas não têm nenhuma diferença', () => {
    renderCompare([makeVersion(1, [screenA1]), makeVersion(2, [screenA1])]);

    expect(screen.getByText(/nenhuma diferença entre as versões escolhidas/i)).toBeTruthy();
  });

  it('seletores permitem escolher quaisquer duas versões', () => {
    const v3 = makeVersion(3, [screenA1]);
    renderCompare([...twoVersions, v3]);

    // Padrão: v3 (atual) × v2 (anterior).
    expect(screen.getByText(/Tela 3 removida: Nova etapa/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Versão antiga/i), { target: { value: '1' } });
    // v3 × v1: a tela 3 não existe em nenhuma das duas; a tela 1 volta a ser igual.
    expect(screen.queryByText(/Tela 3 removida/i)).toBeNull();
    expect(screen.getByText(/Tela 2 removida: Emitir pedido/i)).toBeTruthy();
  });

  it('navegação sincronizada: escolher uma tela num lado seleciona a mesma no outro', () => {
    renderCompare(twoVersions);

    fireEvent.click(screen.getByRole('button', { name: /Tela 3: Nova etapa/i }));

    const oldSide = screen.getByTestId('compare-side-old');
    const newSide = screen.getByTestId('compare-side-new');
    expect(within(oldSide).getByText(/tela não existe nesta versão/i)).toBeTruthy();
    expect(within(newSide).getByText('Nova etapa')).toBeTruthy();
    expect(within(newSide).getByText(/Campo: Revisão/i)).toBeTruthy();
  });

  it('destaca itens alterados em cada lado: campo adicionado na nova, removido na antiga', () => {
    renderCompare(twoVersions);

    const oldSide = screen.getByTestId('compare-side-old');
    const newSide = screen.getByTestId('compare-side-new');

    // Tela 1 é a selecionada por padrão: campo removido só existe no lado antigo...
    expect(within(oldSide).getByText(/Campo: CNPJ/i)).toBeTruthy();
    // ...dois "removido" no lado antigo: o campo CNPJ e o estado de erro (que some na v2).
    expect(within(oldSide).getAllByText('removido')).toHaveLength(2);
    // ...e o campo adicionado só no lado novo.
    expect(within(newSide).getByText(/Campo: Endereço/i)).toBeTruthy();
    expect(within(newSide).getAllByText('adicionado')).toHaveLength(1);
    // Título e ação primária alterados nos dois lados.
    expect(within(oldSide).getAllByText('alterado')).toHaveLength(2);
    expect(within(newSide).getAllByText('alterado')).toHaveLength(2);
  });

  it('clicar num item da lista do que mudou seleciona aquela tela nos dois lados', () => {
    renderCompare(twoVersions);

    fireEvent.click(screen.getByRole('button', { name: /Tela 2 removida: Emitir pedido/i }));

    const oldSide = screen.getByTestId('compare-side-old');
    const newSide = screen.getByTestId('compare-side-new');
    expect(within(oldSide).getByText('Emitir pedido')).toBeTruthy();
    expect(within(newSide).getByText(/tela não existe nesta versão/i)).toBeTruthy();
  });

  it('mostra pré-visualização do HTML de cada versão em iframe sandbox', () => {
    renderCompare(twoVersions);

    const oldFrame = screen.getByTitle('Pré-visualização HTML da v1') as HTMLIFrameElement;
    const newFrame = screen.getByTitle('Pré-visualização HTML da v2') as HTMLIFrameElement;
    expect(oldFrame.getAttribute('sandbox')).toBe('allow-scripts');
    expect(oldFrame.getAttribute('srcdoc')).toContain('Protótipo v1');
    expect(newFrame.getAttribute('srcdoc')).toContain('Protótipo v2');
  });

  it('botão voltar chama onClose', () => {
    const { onClose } = renderCompare(twoVersions);

    fireEvent.click(screen.getByRole('button', { name: /Voltar ao protótipo/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
