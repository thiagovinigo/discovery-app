import { planBacklogProposals, sameTitle, type Proposal } from './backlogProposals';
import type { FieldChange } from './backlogProposals';
import { diffPrototypeVersions, summarizeScreenDiff } from './prototypeDiffService';
import {
  appendPrototypeVersion,
  buildPrototypeScreens,
  getCurrentPrototypeVersion,
  renderWireframeHtml
} from './prototypeService';
import { newId } from './ids';
import type { BacklogData } from './backlogMerge';
import type {
  DiscoveryProject,
  Epic,
  Feature,
  MeetingSession,
  PrototypeScreen,
  PrototypeStaleScreen,
  PrototypeVersion,
  UserStory
} from '../types/discovery';

// =============================================================================================
// Sincronização protótipo ↔ backlog nos dois sentidos (Fase 4 — protótipo vivo)
// =============================================================================================
//
// - Protótipo → backlog: o diff entre duas versões (Fase 2) vira propostas no formato de
//   `backlogProposals.ts`, que passam pela revisão de aceitar/rejeitar do E8.4 — nada é aplicado
//   aqui. A criação de histórias reutiliza `planBacklogProposals`, então o épico/feature do
//   story map só é criado quando ainda não existe.
// - Backlog → protótipo: excluir ou renomear uma história marca a tela correspondente como
//   desatualizada (`session.prototypeStaleScreens`); regenerar a tela remonta o wireframe a
//   partir da jornada/Story Map atuais e limpa a marcação. Telas nunca são apagadas.
// Funções puras (exceto `newId` para os itens propostos): não tocam em storage nem mutam a entrada.

/** Mudança do protótipo que não virou proposta, com o motivo — para a UI explicar, sem inventar nada. */
export interface SkippedPrototypeChange {
  screenTitle: string;
  reason: string;
}

export interface PrototypeBacklogProposalResult {
  proposals: Proposal[];
  skipped: SkippedPrototypeChange[];
}

interface StoryRef {
  story: UserStory;
  feature: Feature;
  epic: Epic;
}

const allStories = (epics: Epic[]): StoryRef[] => {
  const refs: StoryRef[] = [];
  for (const e of epics ?? []) {
    for (const f of e.features ?? []) {
      for (const s of f.userStories ?? []) refs.push({ story: s, feature: f, epic: e });
    }
  }
  return refs;
};

const findStory = (epics: Epic[], title: string): StoryRef | undefined =>
  allStories(epics).find(ref => sameTitle(ref.story.title, title));

const criteriaText = (criteria: UserStory['acceptanceCriteria']): string =>
  criteria.length ? criteria.map(c => c.scenario).join('; ') : '(vazio)';

/** O épico do story map da sessão, o mesmo que `proposeStoryMapToBacklog` usa. */
const epicIdFor = (sessionId: string): string => `epic-sm-${sessionId}`;
const epicTitleFor = (sessionTitle: string): string => `Story Map: ${sessionTitle}`;

/** A feature da etapa da tela — a mesma do story map quando a tela veio da jornada. */
const featureIdFor = (screen: PrototypeScreen): string => {
  const stepMatch = /^proto-screen-(st-.+)$/.exec(screen.id);
  return stepMatch ? `feat-sm-${stepMatch[1]}` : `feat-proto-${screen.id}`;
};
const featureTitleFor = (screen: PrototypeScreen): string => `Etapa ${screen.stepNumber}: ${screen.title}`;

const GOAL_PLACEHOLDER = 'Definir o objetivo desta tela';

/** História derivada só dos dados da tela (título, ator, objetivo, ação primária) — nada inventado. */
function storyFromScreen(screen: PrototypeScreen, featureId: string, title: string): UserStory {
  const goal = screen.goal?.trim() ?? '';
  const realGoal = goal && goal !== GOAL_PLACEHOLDER ? goal : '';
  const isScreenStory = sameTitle(title, screen.title);
  return {
    id: newId('us-proto'),
    featureId,
    title,
    asA: screen.actor || 'Usuário',
    iWantTo: isScreenStory ? `usar a tela "${title}"` : `executar "${title}"`,
    soThat: realGoal,
    storyPoints: 3,
    acceptanceCriteria: [
      {
        id: newId('ac-proto'),
        scenario: `Fluxo principal — ${title}`,
        given: `que ${screen.actor || 'Usuário'} está na tela "${screen.title}"`,
        when: `executa a ação principal "${screen.primaryAction}"`,
        then: realGoal || `conclui "${title}" sem bloqueios`
      }
    ],
    tasks: [
      {
        id: newId('task-proto'),
        title: `Implementar suporte a "${title}"`,
        type: 'frontend',
        status: 'todo',
        estimatedHours: 4
      }
    ]
  };
}

const storyIdsOfAddProposal = (p: Extract<Proposal, { kind: 'add' }>): string[] => {
  if (p.level === 'epic') return (p.item as Epic).features.flatMap(f => f.userStories.map(s => s.id));
  if (p.level === 'feature') return (p.item as Feature).userStories.map(s => s.id);
  if (p.level === 'story') return [(p.item as UserStory).id];
  return [];
};

// ---------------------------------------------------------------------------------------------
// Protótipo → backlog
// ---------------------------------------------------------------------------------------------

interface PendingStory {
  title: string;
  screen: PrototypeScreen;
  citation: string;
}

/**
 * A partir do diff entre duas versões, gera propostas para o backlog no formato existente:
 * tela adicionada propõe criar a(s) história(s) (título da tela quando ela não tem histórias
 * vinculadas); tela removida propõe excluir a(s) história(s) — só quando nenhuma outra tela da
 * versão nova as referencia; tela alterada propõe atualizar a história correspondente (título,
 * ator, objetivo e critério novo citando a mudança). Telas sem correspondência real são
 * ignoradas com motivo, nunca inventam história. Nada é aplicado aqui: as propostas vão para a
 * revisão de aceitar/rejeitar do E8.4.
 */
export function proposePrototypeChangesToBacklog(
  project: DiscoveryProject,
  sessionId: string,
  oldVersion: PrototypeVersion,
  newVersion: PrototypeVersion
): PrototypeBacklogProposalResult {
  const diff = diffPrototypeVersions(oldVersion, newVersion);
  const proposals: Proposal[] = [];
  const skipped: SkippedPrototypeChange[] = [];
  const session = (project.sessions ?? []).find(s => s.id === sessionId);
  const sessionTitle = session?.title ?? 'sessão';
  const newScreens = newVersion.screens;
  const pendingStories: PendingStory[] = [];
  const proposedDeleteIds = new Set<string>();

  const isReferencedInNewVersion = (title: string): boolean =>
    newScreens.some(s => s.storyTitles.some(t => sameTitle(t, title)));

  const proposeDelete = (title: string, screenTitle: string): void => {
    const found = findStory(project.epics, title);
    if (!found) return;
    if (proposedDeleteIds.has(found.story.id)) return;
    if (isReferencedInNewVersion(title)) {
      skipped.push({
        screenTitle,
        reason: `A história "${found.story.title}" continua referenciada por outra tela da versão nova — a exclusão não foi proposta.`
      });
      return;
    }
    proposedDeleteIds.add(found.story.id);
    proposals.push({
      id: `delete:story:${found.story.id}`,
      kind: 'delete',
      level: 'story',
      label: found.story.title,
      parentLabel: found.feature.title,
      targetId: found.story.id,
      detail: `Tela '${screenTitle}' removida na v${newVersion.version} do protótipo; a história não é usada por nenhuma outra tela.`
    });
  };

  for (const change of diff.changes) {
    if (change.kind === 'added') {
      const newScreen = change.newScreen!;
      const citation = `Tela '${newScreen.title}' adicionada na v${newVersion.version} do protótipo`;
      const titles = newScreen.storyTitles.filter(
        (t, i, list) => list.findIndex(other => sameTitle(other, t)) === i
      );
      if (titles.length === 0) {
        if (newScreen.title.trim()) {
          pendingStories.push({ title: newScreen.title.trim(), screen: newScreen, citation });
        } else {
          skipped.push({ screenTitle: newScreen.title, reason: 'Tela adicionada sem título: não há como propor uma história sem inventar o título.' });
        }
        continue;
      }
      for (const title of titles) {
        if (findStory(project.epics, title)) continue;
        pendingStories.push({ title, screen: newScreen, citation });
      }
    }

    if (change.kind === 'removed') {
      const oldScreen = change.oldScreen!;
      const candidates = [...oldScreen.storyTitles];
      if (oldScreen.title.trim() && !candidates.some(t => sameTitle(t, oldScreen.title))) {
        candidates.push(oldScreen.title.trim());
      }
      for (const title of candidates) proposeDelete(title, oldScreen.title);
    }

    if (change.kind === 'changed') {
      const oldScreen = change.oldScreen!;
      const newScreen = change.newScreen!;
      // Histórias que entraram ou saíram do vínculo da tela seguem as regras de adicionada/removida.
      for (const title of newScreen.storyTitles.filter(t => !oldScreen.storyTitles.some(o => sameTitle(o, t)))) {
        if (findStory(project.epics, title)) continue;
        pendingStories.push({
          title,
          screen: newScreen,
          citation: `História '${title}' vinculada à tela '${newScreen.title}' na v${newVersion.version} do protótipo`
        });
      }
      for (const title of oldScreen.storyTitles.filter(t => !newScreen.storyTitles.some(n => sameTitle(n, t)))) {
        proposeDelete(title, oldScreen.title);
      }

      const target =
        findStory(project.epics, oldScreen.title) ??
        newScreen.storyTitles.map(t => findStory(project.epics, t)).find(Boolean);
      if (!target) {
        skipped.push({
          screenTitle: newScreen.title,
          reason: 'Tela alterada sem história correspondente no backlog — nenhuma atualização proposta.'
        });
        continue;
      }

      const changes: FieldChange[] = [];
      const patch: Record<string, unknown> = {};
      const titleChange = change.fieldChanges.find(f => f.field === 'title');
      if (titleChange && sameTitle(target.story.title, oldScreen.title) && !sameTitle(target.story.title, newScreen.title)) {
        patch.title = newScreen.title;
        changes.push({ field: 'title', label: 'Título', before: target.story.title, after: newScreen.title });
      }
      const actorChange = change.fieldChanges.find(f => f.field === 'actor');
      if (actorChange && target.story.asA !== newScreen.actor) {
        patch.asA = newScreen.actor;
        changes.push({ field: 'asA', label: 'Como', before: target.story.asA || '(vazio)', after: newScreen.actor });
      }
      const goalChange = change.fieldChanges.find(f => f.field === 'goal');
      const newGoal = newScreen.goal?.trim() ?? '';
      if (goalChange && newGoal && newGoal !== GOAL_PLACEHOLDER && target.story.soThat !== newGoal) {
        patch.soThat = newGoal;
        changes.push({ field: 'soThat', label: 'Para que', before: target.story.soThat || '(vazio)', after: newGoal });
      }
      const structuralChange =
        change.fieldsAdded.length > 0 ||
        change.fieldsRemoved.length > 0 ||
        change.secondaryActionsAdded.length > 0 ||
        change.secondaryActionsRemoved.length > 0 ||
        change.fieldChanges.some(f => f.field === 'primaryAction' || f.field === 'errorState');
      if (structuralChange) {
        const scenario = `Protótipo v${newVersion.version} — ${summarizeScreenDiff(change)}`;
        if (!target.story.acceptanceCriteria.some(c => c.scenario === scenario)) {
          const when = change.fieldsAdded.length > 0
            ? `preenche ${change.fieldsAdded.map(f => `"${f}"`).join(', ')}`
            : change.fieldChanges.some(f => f.field === 'primaryAction')
              ? `executa a ação "${newScreen.primaryAction}"`
              : `usa a tela "${newScreen.title}"`;
          const nextCriteria = [
            ...target.story.acceptanceCriteria,
            {
              id: `ac-proto-${newScreen.id}-${newVersion.version}`,
              scenario,
              given: `que ${newScreen.actor} está na tela "${newScreen.title}"`,
              when,
              then: `o sistema responde conforme o protótipo v${newVersion.version}`
            }
          ];
          patch.acceptanceCriteria = nextCriteria;
          changes.push({
            field: 'acceptanceCriteria',
            label: 'Critérios de aceite',
            before: criteriaText(target.story.acceptanceCriteria),
            after: criteriaText(nextCriteria)
          });
        }
      }
      if (changes.length === 0) {
        skipped.push({
          screenTitle: newScreen.title,
          reason: 'Alteração da tela sem campo correspondente no backlog — ou já aplicada, e nada novo para propor.'
        });
        continue;
      }
      proposals.push({
        id: `update:story:${target.story.id}`,
        kind: 'update',
        level: 'story',
        label: target.story.title,
        parentLabel: target.feature.title,
        targetId: target.story.id,
        changes,
        patch,
        detail: `Protótipo v${newVersion.version} — ${summarizeScreenDiff(change)}`
      });
    }
  }

  // Histórias novas: o épico/feature do story map só é criado quando ainda não existe — o
  // `planBacklogProposals` resolve isso e já deduz o que o backlog tem pelo título.
  if (pendingStories.length > 0) {
    const featuresById = new Map<string, Feature>();
    const citationsByStoryId = new Map<string, string>();
    for (const { title, screen, citation } of pendingStories) {
      const featureId = featureIdFor(screen);
      let feature = featuresById.get(featureId);
      if (!feature) {
        feature = {
          id: featureId,
          epicId: epicIdFor(sessionId),
          title: featureTitleFor(screen),
          description: `Suporte à etapa "${screen.title}" da jornada do usuário.`,
          valueProposition: `Reduzir fricção na etapa "${screen.title}".`,
          effort: 'M',
          userStories: []
        };
        featuresById.set(featureId, feature);
      }
      if (feature.userStories.some(s => sameTitle(s.title, title))) continue;
      const storyItem = storyFromScreen(screen, featureId, title);
      citationsByStoryId.set(storyItem.id, citation);
      feature.userStories.push(storyItem);
    }
    const generatedEpic: Epic = {
      id: epicIdFor(sessionId),
      title: epicTitleFor(sessionTitle),
      objective: `Entregar a jornada mapeada em "${sessionTitle}".`,
      businessValue: 'Cobertura ponta a ponta das etapas da jornada do usuário.',
      targetDate: 'Release MVP',
      status: 'discovery',
      features: [...featuresById.values()]
    };
    const generated: BacklogData = { okrs: project.okrs, epics: project.epics, prd: project.prd };
    for (const p of planBacklogProposals(generated, { okrs: [], epics: [generatedEpic], prd: project.prd })) {
      if (p.kind !== 'add') continue;
      const carried = storyIdsOfAddProposal(p);
      const details = [...new Set(carried.map(id => citationsByStoryId.get(id)).filter((d): d is string => !!d))];
      proposals.push({ ...p, detail: details.join('; ') || `Protótipo v${newVersion.version}` });
    }
  }

  return { proposals, skipped };
}

/** Tira as propostas que já estão pendentes na revisão (mesmo id) — gerar de novo não repete. */
export function dedupeProposalsAgainstPending(proposals: Proposal[], pending: Proposal[] | null | undefined): Proposal[] {
  if (!pending || pending.length === 0) return proposals;
  const ids = new Set(pending.map(p => p.id));
  return proposals.filter(p => !ids.has(p.id));
}

// ---------------------------------------------------------------------------------------------
// Backlog → protótipo: marcação de tela desatualizada
// ---------------------------------------------------------------------------------------------

const sameStale = (a: PrototypeStaleScreen[], b: PrototypeStaleScreen[]): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Compara o backlog antes e depois de uma mudança e marca as telas do protótipo afetadas:
 * história excluída (some o id) ou renomeada (mesmo id, título diferente) marca a tela que a
 * referenciava por `storyTitles`. A marcação some quando a história volta a corresponder ou a
 * tela deixa de existir. Sem mudança de título, nada é marcado. Não apaga telas.
 */
export function syncBacklogChangeToPrototype(project: DiscoveryProject, beforeEpics: Epic[]): DiscoveryProject {
  const beforeStories = allStories(beforeEpics);
  const afterStories = allStories(project.epics);
  const removedTitles = beforeStories
    .filter(b => !afterStories.some(a => a.story.id === b.story.id))
    .map(b => b.story.title);
  const renamed = beforeStories.flatMap(b => {
    const after = afterStories.find(a => a.story.id === b.story.id);
    if (!after || sameTitle(b.story.title, after.story.title)) return [];
    return [{ oldTitle: b.story.title, newTitle: after.story.title }];
  });

  let changed = false;
  const sessions = project.sessions.map(sess => {
    const current = getCurrentPrototypeVersion(sess);
    if (!current) return sess;
    const screens = current.screens;
    const prev = sess.prototypeStaleScreens ?? [];
    // Poda: a história voltou a corresponder, ou a tela não existe mais na versão atual.
    let next = prev.filter(
      e => screens.some(s => s.id === e.screenId) && !afterStories.some(a => sameTitle(a.story.title, e.storyTitle))
    );
    for (const title of removedTitles) {
      // O título sobreviveu noutra história (ex.: mesclar duplicadas): a tela segue correspondendo.
      if (afterStories.some(a => sameTitle(a.story.title, title))) continue;
      for (const s of screens) {
        if (!s.storyTitles.some(t => sameTitle(t, title))) continue;
        if (next.some(e => e.screenId === s.id && sameTitle(e.storyTitle, title))) continue;
        next = [...next, { screenId: s.id, storyTitle: title, reason: 'deleted' }];
      }
    }
    for (const { oldTitle, newTitle } of renamed) {
      if (afterStories.some(a => sameTitle(a.story.title, oldTitle))) continue;
      for (const s of screens) {
        if (!s.storyTitles.some(t => sameTitle(t, oldTitle))) continue;
        if (next.some(e => e.screenId === s.id && sameTitle(e.storyTitle, oldTitle))) continue;
        next = [...next, { screenId: s.id, storyTitle: oldTitle, reason: 'renamed', newTitle }];
      }
    }
    if (sameStale(prev, next)) return sess;
    changed = true;
    if (next.length === 0) {
      const { prototypeStaleScreens: _dropped, ...rest } = sess;
      return rest;
    }
    return { ...sess, prototypeStaleScreens: next };
  });

  return changed ? { ...project, sessions } : project;
}

// ---------------------------------------------------------------------------------------------
// Regenerar tela desatualizada
// ---------------------------------------------------------------------------------------------

/**
 * Remonta o wireframe de uma tela desatualizada a partir da jornada/Story Map atuais, criando
 * uma nova versão com origin 'mudança no backlog'. Os títulos das histórias excluídas somem
 * dos `storyTitles` da tela e os renomeados passam a ter o título novo; as outras telas não
 * mudam. A marcação da tela some. Sem marcação, com a etapa fora da jornada ou sem protótipo,
 * não faz nada (`rebuilt: false`). O HTML é o wireframe offline remontado por regras locais.
 */
export function regenerateStaleScreen(
  session: MeetingSession,
  projectName: string,
  screenId: string
): { session: MeetingSession; rebuilt: boolean } {
  const stale = (session.prototypeStaleScreens ?? []).filter(e => e.screenId === screenId);
  if (stale.length === 0) return { session, rebuilt: false };
  const current = getCurrentPrototypeVersion(session);
  if (!current || !current.screens.some(s => s.id === screenId)) return { session, rebuilt: false };
  const rebuiltScreen = buildPrototypeScreens(session).find(s => s.id === screenId);
  if (!rebuiltScreen) return { session, rebuilt: false };

  const storyTitles = [...rebuiltScreen.storyTitles];
  for (const entry of stale) {
    if (entry.reason === 'deleted') {
      for (let i = storyTitles.length - 1; i >= 0; i--) {
        if (sameTitle(storyTitles[i], entry.storyTitle)) storyTitles.splice(i, 1);
      }
    } else if (entry.reason === 'renamed' && entry.newTitle) {
      for (let i = 0; i < storyTitles.length; i++) {
        if (sameTitle(storyTitles[i], entry.storyTitle)) storyTitles[i] = entry.newTitle;
      }
    }
  }

  const screens = current.screens.map(s => (s.id === screenId ? { ...rebuiltScreen, storyTitles } : s));
  const withVersion = appendPrototypeVersion(
    session,
    {
      generatedAt: new Date().toISOString(),
      source: 'offline',
      screens,
      html: renderWireframeHtml(projectName, session.title, screens)
    },
    'mudança no backlog'
  );
  const remaining = (withVersion.prototypeStaleScreens ?? []).filter(e => e.screenId !== screenId);
  if (remaining.length === 0) {
    const { prototypeStaleScreens: _dropped, ...rest } = withVersion;
    return { session: rest, rebuilt: true };
  }
  return { session: { ...withVersion, prototypeStaleScreens: remaining }, rebuilt: true };
}
