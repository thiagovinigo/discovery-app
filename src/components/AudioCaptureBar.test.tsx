import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { AudioCaptureBar } from './AudioCaptureBar';

afterEach(cleanup);

function renderBar(over: Partial<React.ComponentProps<typeof AudioCaptureBar>> = {}) {
  return render(
    <AudioCaptureBar
      isRecording={false}
      onStartRecording={vi.fn()}
      onStopRecording={vi.fn()}
      onNewTranscriptSegment={vi.fn()}
      onImportTranscriptFile={vi.fn()}
      {...over}
    />
  );
}

describe('AudioCaptureBar: simulação recolhida por padrão (Fase 1)', () => {
  it('os controles reais de captura ficam visíveis e a simulação fica recolhida', () => {
    renderBar();

    expect(screen.getByRole('button', { name: /Ouvir Microfone/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Importar Áudio \/ Transcrição/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Testar ao Vivo/ })).not.toBeVisible();
  });

  it('abrir "Simulação (teste)" mostra o seletor de cenário e o botão de teste', () => {
    renderBar();

    fireEvent.click(screen.getByText('Simulação (teste)'));

    expect(screen.getByRole('button', { name: /Testar ao Vivo/ })).toBeVisible();
    expect(screen.getByLabelText('Cenário de simulação')).toBeVisible();
  });
});
