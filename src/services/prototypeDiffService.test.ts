import { describe, expect, it } from 'vitest';
import { diffPrototypeVersions, pairScreens, summarizeScreenDiff } from './prototypeDiffService';
import type { PrototypeScreen, PrototypeVersion } from '../types/discovery';

const makeScreen = (over: Partial<PrototypeScreen> = {}): PrototypeScreen => ({
  id: 'proto-screen-st-1',
  stepNumber: 1,
  title: 'Consultar fornecedor',
  actor: 'Comprador',
  goal: 'Validar fornecedor',
  fields: ['Campo: Fornecedor', 'Campo: CNPJ'],
  primaryAction: 'Finalizar',
  secondaryActions: ['Salvar rascunho'],
  errorState: 'CNPJ inválido',
  storyTitles: ['Validar CNPJ'],
  ...over
});

const makeVersion = (version: number, screens: PrototypeScreen[]): PrototypeVersion => ({
  version,
  generatedAt: `2026-11-0${version}T10:00:00.000Z`,
  source: 'offline',
  origin: 'geração inicial',
  screens,
  html: `<html>v${version}</html>`
});

describe('prototypeDiffService (Fase 2 — protótipo vivo)', () => {
  describe('diffPrototypeVersions', () => {
    it('versões idênticas não têm mudanças', () => {
      const v1 = makeVersion(1, [makeScreen()]);
      const v2 = makeVersion(2, [makeScreen()]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.oldVersion).toBe(1);
      expect(diff.newVersion).toBe(2);
      expect(diff.hasChanges).toBe(false);
      expect(diff.changes).toEqual([]);
    });

    it('detecta tela adicionada', () => {
      const v1 = makeVersion(1, [makeScreen()]);
      const added = makeScreen({ id: 'proto-screen-st-2', stepNumber: 2, title: 'Emitir pedido' });
      const v2 = makeVersion(2, [makeScreen(), added]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.hasChanges).toBe(true);
      expect(diff.changes).toHaveLength(1);
      expect(diff.changes[0]).toMatchObject({
        kind: 'added',
        screenId: 'proto-screen-st-2',
        stepNumber: 2,
        title: 'Emitir pedido'
      });
      expect(diff.changes[0].newScreen).toEqual(added);
      expect(diff.changes[0].oldScreen).toBeUndefined();
    });

    it('detecta tela removida', () => {
      const removed = makeScreen({ id: 'proto-screen-st-2', stepNumber: 2, title: 'Emitir pedido' });
      const v1 = makeVersion(1, [makeScreen(), removed]);
      const v2 = makeVersion(2, [makeScreen()]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.hasChanges).toBe(true);
      expect(diff.changes).toHaveLength(1);
      expect(diff.changes[0]).toMatchObject({
        kind: 'removed',
        screenId: 'proto-screen-st-2',
        stepNumber: 2,
        title: 'Emitir pedido'
      });
      expect(diff.changes[0].oldScreen).toEqual(removed);
      expect(diff.changes[0].newScreen).toBeUndefined();
    });

    it('detecta título, ator, objetivo e ação primária alterados numa mesma tela', () => {
      const v1 = makeVersion(1, [makeScreen()]);
      const v2 = makeVersion(2, [
        makeScreen({
          title: 'Consultar fornecedor e aprovar',
          actor: 'Aprovador',
          goal: 'Aprovar o fornecedor sem travar',
          primaryAction: 'Aprovar e avançar'
        })
      ]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.changes).toHaveLength(1);
      const change = diff.changes[0];
      expect(change.kind).toBe('changed');
      expect(change.fieldChanges).toEqual(
        expect.arrayContaining([
          { field: 'title', kind: 'changed', oldValue: 'Consultar fornecedor', newValue: 'Consultar fornecedor e aprovar' },
          { field: 'actor', kind: 'changed', oldValue: 'Comprador', newValue: 'Aprovador' },
          { field: 'goal', kind: 'changed', oldValue: 'Validar fornecedor', newValue: 'Aprovar o fornecedor sem travar' },
          { field: 'primaryAction', kind: 'changed', oldValue: 'Finalizar', newValue: 'Aprovar e avançar' }
        ])
      );
      expect(change.fieldsAdded).toEqual([]);
      expect(change.fieldsRemoved).toEqual([]);
    });

    it('detecta campos adicionados e removidos', () => {
      const v1 = makeVersion(1, [makeScreen()]);
      const v2 = makeVersion(2, [
        makeScreen({ fields: ['Campo: Fornecedor', 'Campo: Endereço'] })
      ]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.changes).toHaveLength(1);
      expect(diff.changes[0].kind).toBe('changed');
      expect(diff.changes[0].fieldsAdded).toEqual(['Campo: Endereço']);
      expect(diff.changes[0].fieldsRemoved).toEqual(['Campo: CNPJ']);
    });

    it('detecta ações secundárias adicionadas e removidas', () => {
      const v1 = makeVersion(1, [makeScreen()]);
      const v2 = makeVersion(2, [
        makeScreen({ secondaryActions: ['Salvar rascunho', 'Cancelar pedido'] })
      ]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.changes).toHaveLength(1);
      expect(diff.changes[0].secondaryActionsAdded).toEqual(['Cancelar pedido']);
      expect(diff.changes[0].secondaryActionsRemoved).toEqual([]);
    });

    it('detecta estado de erro adicionado, removido e alterado', () => {
      const noError = makeScreen({ errorState: undefined });
      const added = diffPrototypeVersions(makeVersion(1, [noError]), makeVersion(2, [makeScreen()]));
      expect(added.changes[0].fieldChanges).toEqual([
        { field: 'errorState', kind: 'added', oldValue: undefined, newValue: 'CNPJ inválido' }
      ]);

      const removed = diffPrototypeVersions(makeVersion(1, [makeScreen()]), makeVersion(2, [noError]));
      expect(removed.changes[0].fieldChanges).toEqual([
        { field: 'errorState', kind: 'removed', oldValue: 'CNPJ inválido', newValue: undefined }
      ]);

      const changed = diffPrototypeVersions(
        makeVersion(1, [makeScreen()]),
        makeVersion(2, [makeScreen({ errorState: 'CNPJ inexistente na Receita' })])
      );
      expect(changed.changes[0].fieldChanges).toEqual([
        { field: 'errorState', kind: 'changed', oldValue: 'CNPJ inválido', newValue: 'CNPJ inexistente na Receita' }
      ]);
    });

    it('casa telas pelo id mesmo quando o stepNumber muda', () => {
      const v1 = makeVersion(1, [makeScreen()]);
      const v2 = makeVersion(2, [makeScreen({ stepNumber: 3, title: 'Consultar fornecedor' })]);

      const diff = diffPrototypeVersions(v1, v2);

      // Mesmo id: é a mesma tela, não adição + remoção. stepNumber não é campo do diff.
      expect(diff.changes).toEqual([]);
    });

    it('casa telas pelo stepNumber quando o id não existe nos dois lados', () => {
      const v1 = makeVersion(1, [makeScreen({ id: 'proto-screen-antiga' })]);
      const v2 = makeVersion(2, [makeScreen({ id: 'proto-screen-nova', title: 'Consultar fornecedor revisto' })]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.changes).toHaveLength(1);
      expect(diff.changes[0].kind).toBe('changed');
      expect(diff.changes[0].screenId).toBe('proto-screen-nova');
      expect(diff.changes[0].fieldChanges).toEqual([
        { field: 'title', kind: 'changed', oldValue: 'Consultar fornecedor', newValue: 'Consultar fornecedor revisto' }
      ]);
    });

    it('não muta as versões de entrada', () => {
      const v1 = makeVersion(1, [makeScreen()]);
      const v2 = makeVersion(2, [makeScreen({ title: 'Outro título' })]);
      const beforeV1 = JSON.stringify(v1);
      const beforeV2 = JSON.stringify(v2);

      diffPrototypeVersions(v1, v2);

      expect(JSON.stringify(v1)).toBe(beforeV1);
      expect(JSON.stringify(v2)).toBe(beforeV2);
    });

    it('ordena as mudanças pelo número da etapa', () => {
      const v1 = makeVersion(1, [
        makeScreen({ id: 'proto-screen-st-1', stepNumber: 1 }),
        makeScreen({ id: 'proto-screen-st-2', stepNumber: 2, title: 'Emitir pedido' })
      ]);
      const v2 = makeVersion(2, [
        makeScreen({ id: 'proto-screen-st-1', stepNumber: 1, title: 'Consultar fornecedor revisto' }),
        makeScreen({ id: 'proto-screen-st-3', stepNumber: 3, title: 'Nova etapa' })
      ]);

      const diff = diffPrototypeVersions(v1, v2);

      expect(diff.changes.map(c => c.stepNumber)).toEqual([1, 2, 3]);
      expect(diff.changes.map(c => c.kind)).toEqual(['changed', 'removed', 'added']);
    });
  });

  describe('pairScreens', () => {
    it('emparelha por id, por stepNumber e deixa órfãs sem par', () => {
      const pairs = pairScreens(
        [makeScreen({ id: 'a', stepNumber: 1 }), makeScreen({ id: 'b', stepNumber: 2 })],
        [makeScreen({ id: 'c', stepNumber: 2, title: 'Outro' }), makeScreen({ id: 'd', stepNumber: 3 })]
      );

      expect(pairs).toHaveLength(3);
      expect(pairs[0].oldScreen?.id).toBe('a');
      expect(pairs[0].newScreen).toBeUndefined();
      expect(pairs[1].oldScreen?.id).toBe('b');
      expect(pairs[1].newScreen?.id).toBe('c');
      expect(pairs[2].oldScreen).toBeUndefined();
      expect(pairs[2].newScreen?.id).toBe('d');
    });
  });

  describe('summarizeScreenDiff', () => {
    it('descreve tela adicionada e removida', () => {
      const added = diffPrototypeVersions(
        makeVersion(1, [makeScreen()]),
        makeVersion(2, [makeScreen(), makeScreen({ id: 'proto-screen-st-2', stepNumber: 2, title: 'Emitir pedido' })])
      ).changes[0];
      expect(summarizeScreenDiff(added)).toBe('Tela 2 adicionada: Emitir pedido');

      const removed = diffPrototypeVersions(
        makeVersion(1, [makeScreen(), makeScreen({ id: 'proto-screen-st-2', stepNumber: 2, title: 'Emitir pedido' })]),
        makeVersion(2, [makeScreen()])
      ).changes[0];
      expect(summarizeScreenDiff(removed)).toBe('Tela 2 removida: Emitir pedido');
    });

    it('descreve cada mudança de campo numa tela alterada', () => {
      const changed = diffPrototypeVersions(
        makeVersion(1, [makeScreen()]),
        makeVersion(2, [
          makeScreen({
            title: 'Consultar fornecedor e aprovar',
            fields: ['Campo: Fornecedor', 'Campo: Endereço'],
            primaryAction: 'Aprovar e avançar',
            secondaryActions: ['Salvar rascunho', 'Cancelar pedido'],
            errorState: undefined
          })
        ])
      ).changes[0];

      expect(summarizeScreenDiff(changed)).toBe(
        'Tela 1 alterada: título alterado, ação primária alterada, estado de erro removido, campo “Campo: Endereço” adicionado, campo “Campo: CNPJ” removido, ação secundária “Cancelar pedido” adicionada'
      );
    });
  });
});
