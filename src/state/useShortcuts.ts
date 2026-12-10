import { useEffect } from 'react';
import type { AppView } from '../components/Sidebar';
import type { NoticeType } from './useNotices';

export interface ShortcutsDeps {
  activeView: AppView;
  isRecording: boolean;
  onToggleFocusMode: () => void;
  onStartRecording: (source: 'mic' | 'tab') => void;
  onStopRecording: () => void;
  /** Marca a próxima pergunta do prompter como feita; devolve true se marcou alguma. */
  onMarkNextQuestion: () => boolean;
  showNotice: (type: NoticeType, text: string) => void;
}

/**
 * Atalhos globais de teclado (recomendação do Especialista de UX, antes no App.tsx):
 * - Alt + F: alterna o Modo Foco, em qualquer tela.
 * - Espaço (só na Sala ao Vivo e fora de campos de texto): inicia/pausa a gravação.
 * - Ctrl + M ou Alt + M (só na Sala ao Vivo e fora de campos de texto): marca a próxima
 *   pergunta do Prompter como feita.
 */
export function useShortcuts({
  activeView,
  isRecording,
  onToggleFocusMode,
  onStartRecording,
  onStopRecording,
  onMarkNextQuestion,
  showNotice
}: ShortcutsDeps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput = activeEl && ['INPUT', 'TEXTAREA'].includes(activeEl.tagName);

      // Alt + F: Alternar Modo Foco / Cinema
      if (e.altKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        onToggleFocusMode();
        return;
      }

      // Atalhos ativos na Sala ao Vivo
      if (activeView === 'live_room' && !isInput) {
        // Barra de Espaço: Iniciar/Pausar Gravação
        if (e.code === 'Space') {
          e.preventDefault();
          if (isRecording) {
            onStopRecording();
            showNotice('info', 'Gravação pausada via teclado (Espaço).');
          } else {
            onStartRecording('mic');
            showNotice('info', 'Escuta iniciada via teclado (Espaço).');
          }
          return;
        }

        // Ctrl + M ou Alt + M: Marcar próxima pergunta do Prompter como feita
        if ((e.ctrlKey || e.altKey) && (e.key === 'm' || e.key === 'M')) {
          e.preventDefault();
          if (onMarkNextQuestion()) {
            showNotice('success', 'Pergunta do Prompter marcada como realizada!');
          }
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, isRecording, onToggleFocusMode, onStartRecording, onStopRecording, onMarkNextQuestion, showNotice]);
}
