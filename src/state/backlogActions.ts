import { planBacklogMerge } from '../services/backlogMerge';
import { applyProposals, mergeStories, sanitizeBacklogEpics } from '../services/backlogProposals';
import { syncBacklogChangeToPrototype } from '../services/prototypeBacklogSyncService';
import { generateProposalsForSessions } from '../services/backlogGeneration';
import { changeWithSnapshot, lastSnapshot, undoLast } from '../services/backlogHistoryService';
import { applyEvidence, suggestEvidence } from '../services/evidenceService';
import type { EvidenceSuggestion } from '../services/evidenceService';
import { sliceStory } from '../services/slicingService';
import { applyStoryRefinement } from '../services/storyRefinementService';
import type { StoryRefinement } from '../types/discovery';
import type { StorySlicePart } from '../services/slicingService';
import type { PendingReview } from './pendingReviewStore';
import type { ChecklistItem, DiscoveryProject, MeetingSession, PRDDocument, UserStory } from '../types/discovery';

type NoticeType = 'error' | 'info' | 'success';

export interface BacklogActionsDeps {
  project: DiscoveryProject;
  session?: MeetingSession;
  pendingReview: PendingReview | null;
  pendingEvidence: { projectId: string; suggestions: EvidenceSuggestion[] } | null;
  /** História aberta na janela de fatiar. */
  slicingStory?: UserStory;
  /** Reuniões que alimentam a geração do backlog. Vazio ou ausente: só a sala ativa. */
  generationSessions?: MeetingSession[];
  /** Aplica uma mudança ao projeto (sobre o estado mais recente) e grava. */
  update: (projectId: string, change: (project: DiscoveryProject) => DiscoveryProject) => void;
  showNotice: (type: NoticeType, text: string) => void;
  setPendingReview: (review: PendingReview | null) => void;
  setPendingEvidence: (pending: { projectId: string; suggestions: EvidenceSuggestion[] } | null) => void;
  setSlicingStoryId: (id: string | null) => void;
  setIsGenerating: (isGenerating: boolean) => void;
  openBacklog: () => void;
}

const UNDO_HINT = 'Dá para desfazer no painel de saúde do backlog.';

/**
 * No caminho offline, o PRD só ganha o que deriva das dores reais: preenche o problema quando ainda está vazio
 * e não toca em nenhum outro campo que o usuário já escreveu — nem o título, nem a versão.
 */
function fillDraftProblem(existing: PRDDocument, generated: PRDDocument): PRDDocument {
  if (existing.problemStatement.trim() || !generated.problemStatement.trim()) return existing;
  return { ...existing, problemStatement: generated.problemStatement };
}

/**
 * Ações sobre o backlog: gerar propostas com a IA, aplicar a revisão, registrar evidências, fatiar, mesclar duplicadas e
 * desfazer. Toda mudança grande passa por `changeWithSnapshot`, então pode ser desfeita. Não é um hook: o `App` a chama
 * depois de garantir que existe um projeto.
 */
export function createBacklogActions(deps: BacklogActionsDeps) {
  const { project, session, update, showNotice } = deps;

  const handleSliceStory = (parts: StorySlicePart[]) => {
    const story = deps.slicingStory;
    if (!story) return;
    const at = new Date().toISOString();
    try {
      update(project.id, p =>
        changeWithSnapshot(p, `Fatiou "${story.title}" em ${parts.length} histórias`, at, q => {
          const sliced = { ...q, epics: sliceStory(q.epics, story.id, parts, { at, sessionId: session?.id }) };
          // A história original some (vira as filhas): as telas que a atendiam ficam desatualizadas (Fase 4).
          return syncBacklogChangeToPrototype(sliced, q.epics);
        })
      );
      deps.setSlicingStoryId(null);
      showNotice('success', `História fatiada em ${parts.length}. ${UNDO_HINT}`);
    } catch (e: unknown) {
      showNotice('error', e instanceof Error ? e.message : 'Não foi possível fatiar a história.');
    }
  };

  const handleMergeDuplicate = (keepId: string, dropId: string) => {
    const at = new Date().toISOString();
    update(project.id, p =>
      changeWithSnapshot(p, 'Mesclou histórias duplicadas', at, q => {
        const merged = { ...q, epics: mergeStories(q.epics, keepId, dropId, { at, sessionId: session?.id }) };
        // A história descartada some: as telas que a atendiam ficam desatualizadas (Fase 4).
        return syncBacklogChangeToPrototype(merged, q.epics);
      })
    );
    showNotice('success', `Histórias mescladas. ${UNDO_HINT}`);
  };

  const handleSanitizeBacklog = () => {
    const at = new Date().toISOString();
    const defaultPersona =
      project.stakeholders?.[0]?.role?.trim() ||
      project.stakeholders?.[0]?.name?.trim() ||
      project.prd?.targetAudience?.split(/[,.]/)[0]?.trim() ||
      'Operador do processo';
    const preview = sanitizeBacklogEpics(project.epics, { at, sessionId: session?.id, defaultPersona });
    if (preview.mergedCount === 0 && preview.sanitizedStoriesCount === 0) {
      showNotice('info', 'O backlog já está higienizado (personas específicas, Gherkin BDD, estimativas e QA completos).');
      return;
    }
    update(project.id, p =>
      changeWithSnapshot(
        p,
        `Higienizou backlog (${preview.sanitizedStoriesCount} história(s) ajustada(s), ${preview.mergedCount} duplicada(s) mesclada(s))`,
        at,
        q => ({
          ...q,
          epics: sanitizeBacklogEpics(q.epics, { at, sessionId: session?.id, defaultPersona }).epics
        })
      )
    );
    showNotice(
      'success',
      `Backlog higienizado: ${preview.sanitizedStoriesCount} história(s) padronizada(s) (INVEST/Gherkin/QA)`
    );
  };

  const _noopMergeTail = () => {
  };

  const handleUndoBacklog = () => {
    const snapshot = lastSnapshot(project);
    if (!snapshot) return;
    update(project.id, p => undoLast(p).project);
    showNotice('info', `Desfeito: ${snapshot.label}.`);
  };

  const handleFindEvidence = () => {
    const suggestions = suggestEvidence(project);
    if (suggestions.length === 0) {
      deps.setPendingEvidence(null);
      showNotice('info', 'Nenhuma fala nova nas reuniões confirma ou contesta itens do backlog.');
      return;
    }
    deps.setPendingEvidence({ projectId: project.id, suggestions });
  };

  const handleApplyEvidence = (acceptedIds: string[]) => {
    if (!deps.pendingEvidence) return;
    const { suggestions } = deps.pendingEvidence;
    const at = new Date().toISOString();
    update(project.id, p =>
      changeWithSnapshot(p, `Registrou ${acceptedIds.length} evidência(s) de reunião`, at, q => ({ ...q, epics: applyEvidence(q.epics, suggestions, acceptedIds, at) }))
    );
    deps.setPendingEvidence(null);
    showNotice('success', `${acceptedIds.length} evidência(s) registrada(s) no backlog.`);
  };

  const handleApplyReview = (acceptedIds: string[]) => {
    if (!deps.pendingReview) return;
    const { proposals, sessionId } = deps.pendingReview;
    const at = new Date().toISOString();
    update(project.id, p =>
      changeWithSnapshot(p, `Aplicou ${acceptedIds.length} proposta(s) da revisão do backlog`, at, q => {
        const next = applyProposals(
          { okrs: q.okrs, epics: q.epics, prd: q.prd },
          proposals,
          acceptedIds,
          { at, sessionId, author: deps.pendingReview?.source === 'offline' ? 'local' : 'ai' }
        );
        // Excluir ou renomear história na revisão marca a tela correspondente como desatualizada (Fase 4).
        return syncBacklogChangeToPrototype({ ...q, okrs: next.okrs, epics: next.epics }, q.epics);
      })
    );
    deps.setPendingReview(null);
    showNotice('success', `${acceptedIds.length} de ${proposals.length} proposta(s) aplicada(s) ao backlog.`);
  };

  /** Alterna um item de DoR/DoD de uma história, sem tocar a outra lista. */
  const handleToggleStoryChecklist = (
    epicId: string,
    featId: string,
    storyId: string,
    type: 'dor' | 'dod',
    itemId: string
  ) => {
    const toggle = (items: ChecklistItem[]) => items.map(i => (i.id === itemId ? { ...i, checked: !i.checked } : i));
    // A leitura é do projeto mais recente do armazenamento: a fábrica pode ter sido criada antes de outra gravação
    update(project.id, p => {
      const story = p.epics
        .find(e => e.id === epicId)
        ?.features.find(f => f.id === featId)
        ?.userStories.find(s => s.id === storyId);
      if (!story) return p;
      const dor = story.dorChecklist || [];
      const dod = story.dodChecklist || [];
      return {
        ...p,
        epics: p.epics.map(e =>
          e.id !== epicId
            ? e
            : {
                ...e,
                features: e.features.map(f =>
                  f.id !== featId
                    ? f
                    : {
                        ...f,
                        userStories: f.userStories.map(s =>
                          s.id !== storyId
                            ? s
                            : { ...s, dorChecklist: type === 'dor' ? toggle(dor) : dor, dodChecklist: type === 'dod' ? toggle(dod) : dod }
                        )
                      }
                )
              }
        )
      };
    });
  };

  const handleUpdateTaskStatus = (
    epicId: string,
    featId: string,
    storyId: string,
    taskId: string,
    newStatus: 'todo' | 'in_progress' | 'done'
  ) => {
    update(project.id, p => ({
      ...p,
      epics: p.epics.map(epic => {
        if (epic.id !== epicId) return epic;
        return {
          ...epic,
          features: epic.features.map(feat => {
            if (feat.id !== featId) return feat;
            return {
              ...feat,
              userStories: feat.userStories.map(story => {
                if (story.id !== storyId) return story;
                return {
                  ...story,
                  tasks: story.tasks.map(t => (t.id === taskId ? { ...t, status: newStatus } : t))
                };
              })
            };
          })
        };
      })
    }));
  };

  const handleGenerateBacklogWithAI = async () => {
    deps.setIsGenerating(true);
    try {
      // As reuniões escolhidas pelo usuário; sem escolha, só a sala ativa
      const sources = deps.generationSessions?.length ? deps.generationSessions : session ? [session] : [];
      // Mesmo caminho do encerramento automático (E8.4): a geração vive em backlogGeneration
      const { proposals, result, latestData } = await generateProposalsForSessions(project, sources);

      if (result.source === 'offline') {
        // Sem chave, ou com a IA falhando, as propostas vêm das dores e JTBDs reais da reunião, com regras
        // locais — nunca de exemplo. Sem nada para derivar, nada é criado nem tocado.
        if (proposals.length === 0) {
          showNotice('error', result.error || 'Sem dores ou JTBDs na reunião para gerar propostas sem IA.');
          return;
        }
        const prd = fillDraftProblem(latestData.prd, result.prd);
        if (prd !== latestData.prd) update(project.id, p => ({ ...p, prd }));

        deps.openBacklog();
        deps.setPendingReview({ projectId: project.id, sessionId: session?.id, type: session?.type, source: 'offline', proposals });
        showNotice(
          'info',
          result.error
            ? `A IA falhou (${result.error}). ${proposals.length} proposta(s) gerada(s) com regras locais a partir das dores da reunião, sem IA. Revise e aplique o que quiser.`
            : `${proposals.length} proposta(s) gerada(s) com regras locais a partir das dores da reunião, sem IA. Configure a chave de API para gerar com IA. Revise e aplique o que quiser.`
        );
        return;
      }

      showNotice('success', 'Backlog e PRD gerados com a IA.');

      // O PRD só é preenchido quando ainda é um rascunho vazio; um PRD que o usuário escreveu não é tocado.
      const prd = planBacklogMerge(latestData, result).merged.prd;
      if (prd !== latestData.prd) update(project.id, p => ({ ...p, prd }));

      deps.openBacklog();
      if (proposals.length === 0) {
        deps.setPendingReview(null);
        showNotice('info', 'A IA não trouxe nada novo nem diferente para o backlog.');
      } else {
        deps.setPendingReview({ projectId: project.id, sessionId: session?.id, type: session?.type, source: 'ai', proposals });
        showNotice('info', `A IA fez ${proposals.length} proposta(s) para o backlog. Revise e aplique o que quiser.`);
      }
    } catch (e: unknown) {
      console.error(e);
      showNotice('error', e instanceof Error ? e.message : 'Erro inesperado ao gerar o backlog.');
    } finally {
      deps.setIsGenerating(false);
    }
  };

  /**
   * Aplica um refinamento aceito pelo PO (Fase 3): grava o `refinement` na história e acrescenta
   * os critérios propostos que ainda não existem. Passa por `changeWithSnapshot`, então pode ser
   * desfeito no painel de saúde do backlog, como as outras mudanças grandes.
   */
  const handleApplyStoryRefinement = (
    epicId: string,
    featId: string,
    storyId: string,
    refinement: StoryRefinement
  ) => {
    const story = project.epics
      .find(e => e.id === epicId)
      ?.features.find(f => f.id === featId)
      ?.userStories.find(s => s.id === storyId);
    if (!story) return;
    const at = new Date().toISOString();
    try {
      update(project.id, p =>
        changeWithSnapshot(p, `Aplicou refinamento em "${story.title}"`, at, q => ({
          ...q,
          epics: applyStoryRefinement(q.epics, storyId, refinement, { at, sessionId: session?.id })
        }))
      );
      showNotice('success', `Refinamento aplicado em "${story.title}". ${UNDO_HINT}`);
    } catch (e: unknown) {
      showNotice('error', e instanceof Error ? e.message : 'Não foi possível aplicar o refinamento.');
    }
  };

  return {
    handleSliceStory,
    handleMergeDuplicate,
    handleSanitizeBacklog,
    handleUndoBacklog,
    handleFindEvidence,
    handleApplyEvidence,
    handleApplyReview,
    handleToggleStoryChecklist,
    handleUpdateTaskStatus,
    handleApplyStoryRefinement,
    handleGenerateBacklogWithAI
  };
}
