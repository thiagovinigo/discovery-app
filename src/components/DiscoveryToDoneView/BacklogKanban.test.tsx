import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { BacklogKanban } from './BacklogKanban';
import type { Epic, UserStory } from '../../types/discovery';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const storyFixture = (overrides: Partial<UserStory> = {}): UserStory => ({
  id: 'story-1',
  featureId: 'feat-1',
  title: 'História A',
  asA: 'analista',
  iWantTo: 'ver o extrato',
  soThat: 'não perder tempo',
  acceptanceCriteria: [],
  tasks: [],
  ...overrides
});

const epicsFixture: Epic[] = [
  {
    id: 'epic-1',
    title: 'Épico 1',
    objective: 'Objetivo 1',
    businessValue: 'Valor 1',
    status: 'ready_for_dev',
    features: [
      {
        id: 'feat-1',
        epicId: 'epic-1',
        title: 'Feature 1',
        description: 'Descrição',
        valueProposition: 'Valor',
        effort: 'M',
        userStories: [
          storyFixture({ id: 'story-todo', title: 'História a fazer', tasks: [{ id: 't1', title: 'Task', type: 'backend', status: 'todo' }] }),
          storyFixture({ id: 'story-progress', title: 'História em andamento', tasks: [{ id: 't2', title: 'Task', type: 'backend', status: 'in_progress' }] }),
          storyFixture({ id: 'story-done', title: 'História concluída', tasks: [{ id: 't3', title: 'Task', type: 'backend', status: 'done' }] })
        ]
      }
    ]
  }
];

function renderKanban(overrides: Partial<React.ComponentProps<typeof BacklogKanban>> = {}) {
  const props: React.ComponentProps<typeof BacklogKanban> = {
    epics: epicsFixture,
    expandedStoryId: null,
    onToggleStory: vi.fn(),
    copiedStoryId: null,
    onCopyStory: vi.fn(),
    getStoryChecklists: () => ({ dor: [], dod: [] }),
    onToggleChecklist: vi.fn(),
    onUpdateTaskStatus: vi.fn(),
    ...overrides
  };
  return render(<BacklogKanban {...props} />);
}

describe('BacklogKanban: colunas por status da história', () => {
  it('mostra as três colunas com as histórias no lugar certo', () => {
    renderKanban();

    const todo = screen.getByRole('region', { name: /Coluna A fazer/ });
    const progress = screen.getByRole('region', { name: /Coluna Em andamento/ });
    const done = screen.getByRole('region', { name: /Coluna Concluído/ });

    expect(within(todo).getByText(/História a fazer/)).toBeTruthy();
    expect(within(todo).queryByText(/História em andamento/)).toBeNull();
    expect(within(progress).getByText(/História em andamento/)).toBeTruthy();
    expect(within(done).getByText(/História concluída/)).toBeTruthy();
  });

  it('mostra a contagem de histórias em cada coluna', () => {
    renderKanban();

    const todo = screen.getByRole('region', { name: /Coluna A fazer/ });
    expect(within(todo).getByText('1')).toBeTruthy();
  });

  it('história sem tasks cai na coluna "A fazer"', () => {
    const epics: Epic[] = [
      {
        id: 'epic-1',
        title: 'Épico 1',
        objective: 'Objetivo',
        businessValue: 'Valor',
        status: 'discovery',
        features: [
          {
            id: 'feat-1',
            epicId: 'epic-1',
            title: 'Feature 1',
            description: 'Descrição',
            valueProposition: 'Valor',
            effort: 'S',
            userStories: [storyFixture({ id: 'story-notasks', title: 'História sem tasks', tasks: [] })]
          }
        ]
      }
    ];
    renderKanban({ epics });

    const todo = screen.getByRole('region', { name: /Coluna A fazer/ });
    expect(within(todo).getByText(/História sem tasks/)).toBeTruthy();
  });

  it('coluna vazia diz que não há histórias nela', () => {
    const epics: Epic[] = [
      {
        id: 'epic-1',
        title: 'Épico 1',
        objective: 'Objetivo',
        businessValue: 'Valor',
        status: 'discovery',
        features: [
          {
            id: 'feat-1',
            epicId: 'epic-1',
            title: 'Feature 1',
            description: 'Descrição',
            valueProposition: 'Valor',
            effort: 'S',
            userStories: [storyFixture({ id: 'story-todo', title: 'Só a fazer', tasks: [] })]
          }
        ]
      }
    ];
    renderKanban({ epics });

    expect(screen.getByText(/Nenhuma história em andamento/)).toBeTruthy();
    expect(screen.getByText(/Nenhuma história concluída/)).toBeTruthy();
  });

  it('sem histórias, mostra o estado vazio', () => {
    renderKanban({ epics: [] });

    expect(screen.getByText(/Nenhuma história no backlog ainda/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Coluna/ })).toBeNull();
  });

  it('o cartão no kanban expande e mostra o refinamento, como na lista', () => {
    const { rerender } = renderKanban();
    fireEvent.click(screen.getByText(/História a fazer/));
    // O cartão expandido mostra a seção de refinamento.
    rerender(
      <BacklogKanban
        epics={epicsFixture}
        expandedStoryId="story-todo"
        onToggleStory={vi.fn()}
        copiedStoryId={null}
        onCopyStory={vi.fn()}
        getStoryChecklists={() => ({ dor: [], dod: [] })}
        onToggleChecklist={vi.fn()}
        onUpdateTaskStatus={vi.fn()}
      />
    );

    expect(screen.getByText(/Refinamento \(3Ws \+ Gherkin \+ testes\)/)).toBeTruthy();
  });
});
