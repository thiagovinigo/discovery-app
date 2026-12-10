import { useCallback, useEffect, useRef, useState } from 'react';

export type NoticeType = 'error' | 'info' | 'success';

export interface Notice {
  type: NoticeType;
  text: string;
}

/** Tempo que um aviso fica visível antes de sumir sozinho (mesmo valor do App.tsx). */
export const NOTICE_AUTO_DISMISS_MS = 8000;

/**
 * Avisos (toasts) do App. Um aviso novo substitui o anterior e reinicia o tempo de 8 segundos;
 * desmontar o componente cancela o timer pendente.
 */
export function useNotices() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = useCallback((type: NoticeType, text: string) => {
    setNotice({ type, text });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), NOTICE_AUTO_DISMISS_MS);
  }, []);

  const dismissNotice = useCallback(() => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice(null);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    },
    []
  );

  return { notice, showNotice, dismissNotice };
}
