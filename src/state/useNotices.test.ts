import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useNotices } from './useNotices';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useNotices (E4.3 parte 3)', () => {
  it('mostra o aviso com tipo e texto', () => {
    const { result } = renderHook(() => useNotices());

    act(() => result.current.showNotice('success', 'Projeto criado!'));

    expect(result.current.notice).toEqual({ type: 'success', text: 'Projeto criado!' });
  });

  it('o aviso some sozinho depois de 8 segundos', () => {
    const { result } = renderHook(() => useNotices());
    act(() => result.current.showNotice('info', 'Recuperado da cópia de segurança.'));

    act(() => {
      vi.advanceTimersByTime(7999);
    });
    expect(result.current.notice).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.notice).toBeNull();
  });

  it('um aviso novo substitui o anterior e reinicia o tempo de 8 segundos', () => {
    const { result } = renderHook(() => useNotices());
    act(() => result.current.showNotice('info', 'Primeiro aviso.'));
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    act(() => result.current.showNotice('error', 'Segundo aviso.'));
    expect(result.current.notice).toEqual({ type: 'error', text: 'Segundo aviso.' });

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(result.current.notice).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.notice).toBeNull();
  });

  it('dispensar o aviso limpa imediatamente e cancela o timer', () => {
    const { result } = renderHook(() => useNotices());
    act(() => result.current.showNotice('success', 'Feito!'));

    act(() => result.current.dismissNotice());
    expect(result.current.notice).toBeNull();

    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(result.current.notice).toBeNull();
  });

  it('desmontar o componente cancela o timer pendente', () => {
    const { result, unmount } = renderHook(() => useNotices());
    act(() => result.current.showNotice('info', 'Vai sumir?'));

    expect(() => unmount()).not.toThrow();
    act(() => {
      vi.advanceTimersByTime(20000);
    });
  });
});
