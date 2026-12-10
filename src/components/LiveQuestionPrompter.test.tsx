import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LiveQuestionPrompter } from './LiveQuestionPrompter';
import {
  QUESTION_STALE_MINUTES,
  questionAgeLabel,
  sortQuestionsByRecency
} from '../services/interviewQuestionService';
import type { LiveQuestionSuggestion } from '../types/discovery';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const q = (overrides: Partial<LiveQuestionSuggestion> & { id: string }): LiveQuestionSuggestion => ({
  question: 'Qual foi a última vez que isso aconteceu?',
  reason: 'Mom Test: fatos valem mais do que opiniões.',
  category: 'mom_test',
  asked: false,
  timestamp: '2026-12-10T10:00:00.000Z',
  ...overrides
});

const isoMinutesAgo = (minutes: number, base = new Date('2026-12-10T10:00:00.000Z')) =>
  new Date(base.getTime() - minutes * 60_000).toISOString();

describe('questionAgeLabel', () => {
  const now = new Date('2026-12-10T10:00:00.000Z').getTime();

  it('pergunta de agora mostra "agora mesmo"', () => {
    expect(questionAgeLabel('2026-12-10T10:00:00.000Z', now)).toBe('agora mesmo');
    expect(questionAgeLabel('2026-12-10T09:59:30.000Z', now)).toBe('agora mesmo');
  });

  it('mostra a idade em minutos e em horas', () => {
    expect(questionAgeLabel(isoMinutesAgo(5), now)).toBe('há 5 min');
    expect(questionAgeLabel(isoMinutesAgo(1), now)).toBe('há 1 min');
    expect(questionAgeLabel(isoMinutesAgo(90), now)).toBe('há 1 h');
    expect(questionAgeLabel(isoMinutesAgo(150), now)).toBe('há 2 h');
  });

  it('timestamp antigo sem relógio ("Agora", "mm:ss") é exibido como está, sem quebrar', () => {
    expect(questionAgeLabel('Agora', now)).toBe('Agora');
    expect(questionAgeLabel('01:45', now)).toBe('01:45');
    expect(questionAgeLabel('', now)).toBe('');
  });
});

describe('sortQuestionsByRecency', () => {
  it('ordena a mais recente primeiro; sem relógio fica por último, na ordem original', () => {
    const old = q({ id: 'velha', question: 'pergunta velha', timestamp: isoMinutesAgo(30) });
    const fresh = q({ id: 'nova', question: 'pergunta nova', timestamp: isoMinutesAgo(2) });
    const legacy = q({ id: 'legada', question: 'pergunta legada', timestamp: 'Agora' });
    const legacy2 = q({ id: 'legada2', question: 'pergunta legada 2', timestamp: '01:45' });

    expect(sortQuestionsByRecency([old, legacy, fresh, legacy2]).map(x => x.id)).toEqual([
      'nova', 'velha', 'legada', 'legada2'
    ]);
  });
});

describe('LiveQuestionPrompter: origem e idade (item 5)', () => {
  it('mostra as perguntas mais recentes primeiro, mesmo fora de ordem na lista', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));
    const old = q({ id: 'velha', question: 'pergunta velha', timestamp: isoMinutesAgo(30) });
    const fresh = q({ id: 'nova', question: 'pergunta nova', timestamp: isoMinutesAgo(2) });

    const { container } = render(<LiveQuestionPrompter questions={[old, fresh]} onMarkAsked={() => {}} />);

    expect(container.innerHTML.indexOf('pergunta nova')).toBeLessThan(container.innerHTML.indexOf('pergunta velha'));
  });

  it('mostra a idade de cada pergunta ("há 5 min") em vez de um "Agora" fixo', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));

    render(<LiveQuestionPrompter
      questions={[q({ id: 'a', timestamp: isoMinutesAgo(5) })]}
      onMarkAsked={() => {}}
    />);

    expect(screen.getByText('há 5 min')).toBeTruthy();
    expect(screen.queryByText('Agora')).toBeNull();
  });

  it(`pergunta com mais de ${QUESTION_STALE_MINUTES} min sem ser feita é esmaecida e marcada como desatualizada`, () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));

    render(<LiveQuestionPrompter
      questions={[q({ id: 'a', question: 'pergunta velha', timestamp: isoMinutesAgo(20) })]}
      onMarkAsked={() => {}}
    />);

    expect(screen.getByText(/desatualizada/i)).toBeTruthy();
    expect(screen.getByText(/há 20 min/i)).toBeTruthy();
  });

  it('pergunta recente não é marcada como desatualizada', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));

    render(<LiveQuestionPrompter
      questions={[q({ id: 'a', timestamp: isoMinutesAgo(2) })]}
      onMarkAsked={() => {}}
    />);

    expect(screen.queryByText(/desatualizada/i)).toBeNull();
  });

  it('mostra a fala de origem quando a pergunta tem sourceText', () => {
    render(<LiveQuestionPrompter
      questions={[q({ id: 'a', sourceText: 'Os relatórios sempre chegam errados do financeiro' })]}
      onMarkAsked={() => {}}
    />);

    expect(screen.getByText(/Os relatórios sempre chegam errados do financeiro/)).toBeTruthy();
  });

  it('pergunta antiga sem sourceText abre normalmente, sem a linha de origem', () => {
    render(<LiveQuestionPrompter
      questions={[q({ id: 'a', timestamp: 'Agora' })]}
      onMarkAsked={() => {}}
    />);

    expect(screen.getByText('Agora')).toBeTruthy();
    expect(screen.getByText(/Qual foi a última vez que isso aconteceu/)).toBeTruthy();
  });

  it('marcar como feita continua funcionando', () => {
    const onMarkAsked = vi.fn();

    render(<LiveQuestionPrompter questions={[q({ id: 'a' })]} onMarkAsked={onMarkAsked} />);
    fireEvent.click(screen.getByRole('button', { name: /Feita!/i }));

    expect(onMarkAsked).toHaveBeenCalledWith('a');
  });

  it('perguntas já feitas continuam listadas como exploradas', () => {
    render(<LiveQuestionPrompter
      questions={[q({ id: 'a', question: 'pergunta feita', asked: true })]}
      onMarkAsked={() => {}}
    />);

    expect(screen.getByText(/Perguntas já exploradas \(1\)/)).toBeTruthy();
    expect(screen.getByText('pergunta feita')).toBeTruthy();
  });
});
