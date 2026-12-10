import type { PrototypeScreen, PrototypeVersion } from '../types/discovery';

// =============================================================================================
// Diff entre versões do protótipo (Fase 2 — protótipo vivo)
// =============================================================================================
//
// O diff é calculado a partir das `screens` estruturadas, NUNCA do HTML: ele é confiável mesmo
// quando o HTML veio da IA. Funções puras, sem tocar em storage.

/** Campo estrutural de uma tela que pode mudar entre versões. */
export type ScreenFieldName = 'title' | 'actor' | 'goal' | 'primaryAction' | 'errorState';

/** Uma mudança num campo de uma tela alterada. */
export interface FieldChange {
  field: ScreenFieldName;
  /** 'changed' para título/ator/objetivo/ação primária; o estado de erro pode ser adicionado, removido ou alterado. */
  kind: 'added' | 'removed' | 'changed';
  oldValue?: string;
  newValue?: string;
}

/** Uma tela que foi adicionada, removida ou alterada entre duas versões. */
export interface ScreenDiff {
  kind: 'added' | 'removed' | 'changed';
  /** Id da tela no lado novo (added/changed) ou no antigo (removed). */
  screenId: string;
  stepNumber: number;
  /** Título no lado novo (added/changed) ou no antigo (removed). */
  title: string;
  oldScreen?: PrototypeScreen;
  newScreen?: PrototypeScreen;
  /** Só para 'changed': o que mudou campo a campo. */
  fieldChanges: FieldChange[];
  fieldsAdded: string[];
  fieldsRemoved: string[];
  secondaryActionsAdded: string[];
  secondaryActionsRemoved: string[];
}

/** O resultado da comparação entre duas versões do protótipo. */
export interface PrototypeDiff {
  oldVersion: number;
  newVersion: number;
  changes: ScreenDiff[];
  hasChanges: boolean;
}

/** Um par de telas correspondentes nos dois lados (um dos lados pode não existir). */
export interface ScreenPair {
  oldScreen?: PrototypeScreen;
  newScreen?: PrototypeScreen;
  /** Id de referência: o novo, ou o antigo quando a tela só existe no lado antigo. */
  screenId: string;
  stepNumber: number;
}

/**
 * Casa as telas das duas versões: primeiro por `id` (`proto-screen-<stepId>`), com fallback por
 * `stepNumber` quando o id não existe nos dois lados. Telas sem par ficam órfãs (adicionadas ou
 * removidas). Ordenado pelo número da etapa, para a navegação sincronizada mostrar a mesma ordem
 * nos dois lados.
 */
export function pairScreens(oldScreens: PrototypeScreen[], newScreens: PrototypeScreen[]): ScreenPair[] {
  const usedNew = new Set<number>();
  const pairs: ScreenPair[] = oldScreens.map(oldScreen => {
    const idx = newScreens.findIndex((s, i) => !usedNew.has(i) && s.id === oldScreen.id);
    if (idx === -1) {
      return { oldScreen, screenId: oldScreen.id, stepNumber: oldScreen.stepNumber };
    }
    usedNew.add(idx);
    return { oldScreen, newScreen: newScreens[idx], screenId: newScreens[idx].id, stepNumber: newScreens[idx].stepNumber };
  });

  // Fallback por stepNumber para as telas antigas que não casaram por id.
  for (const pair of pairs) {
    if (!pair.oldScreen || pair.newScreen) continue;
    const idx = newScreens.findIndex((s, i) => !usedNew.has(i) && s.stepNumber === pair.oldScreen!.stepNumber);
    if (idx === -1) continue;
    usedNew.add(idx);
    pair.newScreen = newScreens[idx];
    pair.screenId = newScreens[idx].id;
    pair.stepNumber = newScreens[idx].stepNumber;
  }

  for (let i = 0; i < newScreens.length; i++) {
    if (usedNew.has(i)) continue;
    const s = newScreens[i];
    pairs.push({ newScreen: s, screenId: s.id, stepNumber: s.stepNumber });
  }

  return pairs.sort((a, b) => a.stepNumber - b.stepNumber);
}

const errorStateOf = (screen: PrototypeScreen): string | undefined => {
  const value = screen.errorState?.trim();
  return value ? value : undefined;
};

interface ScreenFieldDiff {
  fieldChanges: FieldChange[];
  fieldsAdded: string[];
  fieldsRemoved: string[];
  secondaryActionsAdded: string[];
  secondaryActionsRemoved: string[];
}

function diffScreenFields(oldScreen: PrototypeScreen, newScreen: PrototypeScreen): ScreenFieldDiff {
  const fieldChanges: FieldChange[] = [];
  const scalarFields: Exclude<ScreenFieldName, 'errorState'>[] = ['title', 'actor', 'goal', 'primaryAction'];
  for (const field of scalarFields) {
    if (oldScreen[field] !== newScreen[field]) {
      fieldChanges.push({ field, kind: 'changed', oldValue: oldScreen[field], newValue: newScreen[field] });
    }
  }

  const oldError = errorStateOf(oldScreen);
  const newError = errorStateOf(newScreen);
  if (oldError !== newError) {
    fieldChanges.push({
      field: 'errorState',
      kind: oldError === undefined ? 'added' : newError === undefined ? 'removed' : 'changed',
      oldValue: oldError,
      newValue: newError
    });
  }

  const fieldsAdded = newScreen.fields.filter(f => !oldScreen.fields.includes(f));
  const fieldsRemoved = oldScreen.fields.filter(f => !newScreen.fields.includes(f));
  const secondaryActionsAdded = newScreen.secondaryActions.filter(a => !oldScreen.secondaryActions.includes(a));
  const secondaryActionsRemoved = oldScreen.secondaryActions.filter(a => !newScreen.secondaryActions.includes(a));

  return { fieldChanges, fieldsAdded, fieldsRemoved, secondaryActionsAdded, secondaryActionsRemoved };
}

/**
 * Compara duas versões do protótipo a partir das telas estruturadas. Versões idênticas retornam
 * lista vazia de mudanças. Não muta as versões de entrada.
 */
export function diffPrototypeVersions(oldVersion: PrototypeVersion, newVersion: PrototypeVersion): PrototypeDiff {
  const changes: ScreenDiff[] = [];
  for (const pair of pairScreens(oldVersion.screens, newVersion.screens)) {
    if (pair.oldScreen && !pair.newScreen) {
      changes.push({
        kind: 'removed',
        screenId: pair.screenId,
        stepNumber: pair.stepNumber,
        title: pair.oldScreen.title,
        oldScreen: pair.oldScreen,
        fieldChanges: [],
        fieldsAdded: [],
        fieldsRemoved: [],
        secondaryActionsAdded: [],
        secondaryActionsRemoved: []
      });
    } else if (!pair.oldScreen && pair.newScreen) {
      changes.push({
        kind: 'added',
        screenId: pair.screenId,
        stepNumber: pair.stepNumber,
        title: pair.newScreen.title,
        newScreen: pair.newScreen,
        fieldChanges: [],
        fieldsAdded: [],
        fieldsRemoved: [],
        secondaryActionsAdded: [],
        secondaryActionsRemoved: []
      });
    } else if (pair.oldScreen && pair.newScreen) {
      const fieldDiff = diffScreenFields(pair.oldScreen, pair.newScreen);
      const changed =
        fieldDiff.fieldChanges.length > 0 ||
        fieldDiff.fieldsAdded.length > 0 ||
        fieldDiff.fieldsRemoved.length > 0 ||
        fieldDiff.secondaryActionsAdded.length > 0 ||
        fieldDiff.secondaryActionsRemoved.length > 0;
      if (changed) {
        changes.push({
          kind: 'changed',
          screenId: pair.screenId,
          stepNumber: pair.stepNumber,
          title: pair.newScreen.title,
          oldScreen: pair.oldScreen,
          newScreen: pair.newScreen,
          ...fieldDiff
        });
      }
    }
  }
  return { oldVersion: oldVersion.version, newVersion: newVersion.version, changes, hasChanges: changes.length > 0 };
}

const FIELD_LABELS: Record<ScreenFieldName, string> = {
  title: 'título alterado',
  actor: 'ator alterado',
  goal: 'objetivo alterado',
  primaryAction: 'ação primária alterada',
  errorState: 'estado de erro alterado'
};

/** Uma linha legível para a lista do que mudou, ex.: "Tela 2 alterada: campo X adicionado, ação primária alterada". */
export function summarizeScreenDiff(change: ScreenDiff): string {
  if (change.kind === 'added') return `Tela ${change.stepNumber} adicionada: ${change.title}`;
  if (change.kind === 'removed') return `Tela ${change.stepNumber} removida: ${change.title}`;
  const parts: string[] = [];
  for (const fc of change.fieldChanges) {
    if (fc.field === 'errorState' && fc.kind === 'added') parts.push('estado de erro adicionado');
    else if (fc.field === 'errorState' && fc.kind === 'removed') parts.push('estado de erro removido');
    else parts.push(FIELD_LABELS[fc.field]);
  }
  for (const f of change.fieldsAdded) parts.push(`campo “${f}” adicionado`);
  for (const f of change.fieldsRemoved) parts.push(`campo “${f}” removido`);
  for (const a of change.secondaryActionsAdded) parts.push(`ação secundária “${a}” adicionada`);
  for (const a of change.secondaryActionsRemoved) parts.push(`ação secundária “${a}” removida`);
  return `Tela ${change.stepNumber} alterada: ${parts.join(', ')}`;
}
