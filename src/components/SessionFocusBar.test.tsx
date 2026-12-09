import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SessionFocusBar } from './SessionFocusBar';

afterEach(() => {
  cleanup();
});

describe('SessionFocusBar (E7.3)', () => {
  it('mostra o foco salvo e o texto de ajuda', () => {
    render(<SessionFocusBar focus="fechamento do mês" onChangeFocus={vi.fn()} onProposeFocusQuestions={vi.fn()} />);

    expect((screen.getByLabelText('Foco da sessão') as HTMLInputElement).value).toBe('fechamento do mês');
    expect(screen.getByText(/Foco atual: "fechamento do mês"/)).toBeTruthy();
  });

  it('sem foco, avisa que as perguntas seguem o tipo da conversa e o botão de propor fica desabilitado', () => {
    render(<SessionFocusBar onChangeFocus={vi.fn()} onProposeFocusQuestions={vi.fn()} />);

    expect(screen.getByText(/Sem foco definido/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Propor novas perguntas' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('Salvar foco só habilita quando o texto muda, e salva aparado', () => {
    const onChangeFocus = vi.fn();
    render(<SessionFocusBar focus="fechamento do mês" onChangeFocus={onChangeFocus} onProposeFocusQuestions={vi.fn()} />);

    const save = screen.getByRole('button', { name: 'Salvar foco' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Foco da sessão'), { target: { value: '  repasse aos lojistas  ' } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    expect(onChangeFocus).toHaveBeenCalledWith('repasse aos lojistas');
  });

  it('Propor novas perguntas chama o handler quando há foco salvo', () => {
    const onPropose = vi.fn();
    render(<SessionFocusBar focus="fechamento do mês" onChangeFocus={vi.fn()} onProposeFocusQuestions={onPropose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Propor novas perguntas' }));

    expect(onPropose).toHaveBeenCalledTimes(1);
  });

  it('limpar o texto e salvar chama onChangeFocus com vazio', () => {
    const onChangeFocus = vi.fn();
    render(<SessionFocusBar focus="fechamento do mês" onChangeFocus={onChangeFocus} onProposeFocusQuestions={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Foco da sessão'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar foco' }));

    expect(onChangeFocus).toHaveBeenCalledWith('');
  });
});
