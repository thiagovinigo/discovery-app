import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useShortcuts } from './useShortcuts';
import type { AppView } from '../components/Sidebar';

const deps = () => ({
  activeView: 'live_room' as const,
  isRecording: false,
  onToggleFocusMode: vi.fn(),
  onStartRecording: vi.fn(),
  onStopRecording: vi.fn(),
  onMarkNextQuestion: vi.fn(() => true),
  showNotice: vi.fn()
});

const keydown = (init: KeyboardEventInit) => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
  });
};

describe('useShortcuts (E4.3 parte 3)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('Alt+F alterna o modo foco em qualquer tela', () => {
    const d = deps();
    const { rerender } = renderHook(({ activeView }) => useShortcuts({ ...d, activeView }), {
      initialProps: { activeView: 'project_hub' as AppView }
    });

    keydown({ key: 'f', altKey: true });
    expect(d.onToggleFocusMode).toHaveBeenCalledTimes(1);

    rerender({ activeView: 'live_room' });
    keydown({ key: 'F', altKey: true });
    expect(d.onToggleFocusMode).toHaveBeenCalledTimes(2);
  });

  it('Espaço na sala ao vivo inicia a gravação pelo microfone e avisa', () => {
    const d = deps();
    renderHook(() => useShortcuts(d));

    keydown({ key: ' ', code: 'Space' });

    expect(d.onStartRecording).toHaveBeenCalledWith('mic');
    expect(d.showNotice).toHaveBeenCalledWith('info', 'Escuta iniciada via teclado (Espaço).');
  });

  it('Espaço na sala ao vivo com gravação ligada pausa a gravação e avisa', () => {
    const d = deps();
    renderHook(() => useShortcuts({ ...d, isRecording: true }));

    keydown({ key: ' ', code: 'Space' });

    expect(d.onStopRecording).toHaveBeenCalledTimes(1);
    expect(d.onStartRecording).not.toHaveBeenCalled();
    expect(d.showNotice).toHaveBeenCalledWith('info', 'Gravação pausada via teclado (Espaço).');
  });

  it('Espaço fora da sala ao vivo não faz nada', () => {
    const d = deps();
    renderHook(() => useShortcuts({ ...d, activeView: 'backlog' }));

    keydown({ key: ' ', code: 'Space' });

    expect(d.onStartRecording).not.toHaveBeenCalled();
    expect(d.onStopRecording).not.toHaveBeenCalled();
    expect(d.showNotice).not.toHaveBeenCalled();
  });

  it('Ctrl+M marca a próxima pergunta do prompter e avisa quando marcou alguma', () => {
    const d = deps();
    renderHook(() => useShortcuts(d));

    keydown({ key: 'm', ctrlKey: true });

    expect(d.onMarkNextQuestion).toHaveBeenCalledTimes(1);
    expect(d.showNotice).toHaveBeenCalledWith('success', 'Pergunta do Prompter marcada como realizada!');
  });

  it('Alt+M também marca a próxima pergunta', () => {
    const d = deps();
    renderHook(() => useShortcuts(d));

    keydown({ key: 'M', altKey: true });

    expect(d.onMarkNextQuestion).toHaveBeenCalledTimes(1);
  });

  it('Ctrl+M sem pergunta pendente não mostra aviso', () => {
    const d = deps();
    d.onMarkNextQuestion = vi.fn(() => false);
    renderHook(() => useShortcuts(d));

    keydown({ key: 'm', ctrlKey: true });

    expect(d.onMarkNextQuestion).toHaveBeenCalledTimes(1);
    expect(d.showNotice).not.toHaveBeenCalled();
  });

  it('digitando em campo de texto, Espaço e Ctrl+M não disparam atalhos da sala', () => {
    const d = deps();
    renderHook(() => useShortcuts(d));
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    keydown({ key: ' ', code: 'Space' });
    keydown({ key: 'm', ctrlKey: true });

    expect(d.onStartRecording).not.toHaveBeenCalled();
    expect(d.onMarkNextQuestion).not.toHaveBeenCalled();
  });

  it('desmontar remove o listener de teclado', () => {
    const d = deps();
    const { unmount } = renderHook(() => useShortcuts(d));
    unmount();

    keydown({ key: 'f', altKey: true });

    expect(d.onToggleFocusMode).not.toHaveBeenCalled();
  });
});
