import React, { useMemo, useState } from 'react';
import { ArrowLeft, GitCompare } from 'lucide-react';
import { diffPrototypeVersions, pairScreens, summarizeScreenDiff } from '../services/prototypeDiffService';
import type { ScreenDiff } from '../services/prototypeDiffService';
import type { PrototypeScreen, PrototypeVersion } from '../types/discovery';

interface PrototypeCompareViewProps {
  /** Todas as versões da sessão (ordenadas ou não); a comparação usa `ensurePrototypeVersions` na origem. */
  versions: PrototypeVersion[];
  /** Volta para a tela do protótipo. */
  onClose: () => void;
}

const badgeStyle = (tone: 'added' | 'removed' | 'changed'): React.CSSProperties => ({
  display: 'inline-block',
  fontSize: '0.65rem',
  fontWeight: 800,
  padding: '1px 7px',
  borderRadius: '999px',
  marginLeft: '6px',
  color:
    tone === 'added' ? '#6ee7b7' : tone === 'removed' ? '#fca5a5' : '#fcd34d',
  background:
    tone === 'added'
      ? 'rgba(52, 211, 153, 0.16)'
      : tone === 'removed'
        ? 'rgba(248, 113, 113, 0.16)'
        : 'rgba(251, 191, 36, 0.16)'
});

const changedRowStyle: React.CSSProperties = {
  background: 'rgba(251, 191, 36, 0.08)',
  borderRadius: '6px',
  padding: '2px 6px',
  margin: '0 -6px'
};

const formatVersionLabel = (v: PrototypeVersion) =>
  `v${v.version} · ${v.source} · ${v.origin} · ${new Date(v.generatedAt).toLocaleString('pt-BR')}`;

type Side = 'old' | 'new';

/**
 * Um lado da comparação (uma versão) da tela selecionada: a tela estruturada com destaque nos
 * itens alterados. Quando a tela só existe no outro lado, avisa em vez de inventar conteúdo.
 */
const CompareSide: React.FC<{
  side: Side;
  version: PrototypeVersion;
  screen?: PrototypeScreen;
  change?: ScreenDiff;
}> = ({ side, version, screen, change }) => {
  const label = side === 'old' ? `v${version.version} (antiga)` : `v${version.version} (nova)`;
  if (!screen) {
    return (
      <div data-testid={`compare-side-${side}`} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h4 style={{ margin: 0, fontSize: '0.82rem', fontWeight: 800 }}>{label}</h4>
        <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
          Esta tela não existe nesta versão.
        </p>
      </div>
    );
  }

  const changedFields = new Set(change?.fieldChanges.map(f => f.field) ?? []);
  const errorChange = change?.fieldChanges.find(f => f.field === 'errorState');
  const fieldsAdded = new Set(change?.fieldsAdded ?? []);
  const fieldsRemoved = new Set(change?.fieldsRemoved ?? []);
  const secondaryAdded = new Set(change?.secondaryActionsAdded ?? []);
  const secondaryRemoved = new Set(change?.secondaryActionsRemoved ?? []);

  return (
    <div data-testid={`compare-side-${side}`} style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem' }}>
      <h4 style={{ margin: 0, fontSize: '0.82rem', fontWeight: 800 }}>{label}</h4>
      <div style={changedFields.has('title') ? changedRowStyle : undefined}>
        <strong>{screen.title}</strong>
        {changedFields.has('title') && <span style={badgeStyle('changed')}>alterado</span>}
      </div>
      <div style={changedFields.has('actor') ? changedRowStyle : undefined}>
        Ator: {screen.actor}
        {changedFields.has('actor') && <span style={badgeStyle('changed')}>alterado</span>}
      </div>
      <div style={changedFields.has('goal') ? changedRowStyle : undefined}>
        Objetivo: {screen.goal}
        {changedFields.has('goal') && <span style={badgeStyle('changed')}>alterado</span>}
      </div>
      <div>
        Campos:
        {screen.fields.length === 0 ? (
          <span style={{ color: 'var(--text-muted)' }}> nenhum</span>
        ) : (
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            {screen.fields.map(f => (
              <li key={f}>
                {f}
                {fieldsAdded.has(f) && <span style={badgeStyle('added')}>adicionado</span>}
                {fieldsRemoved.has(f) && <span style={badgeStyle('removed')}>removido</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div style={changedFields.has('primaryAction') ? changedRowStyle : undefined}>
        Ação primária: {screen.primaryAction}
        {changedFields.has('primaryAction') && <span style={badgeStyle('changed')}>alterado</span>}
      </div>
      <div>
        Ações secundárias:
        {screen.secondaryActions.length === 0 ? (
          <span style={{ color: 'var(--text-muted)' }}> nenhuma</span>
        ) : (
          <ul style={{ margin: '4px 0 0', paddingLeft: '18px' }}>
            {screen.secondaryActions.map(a => (
              <li key={a}>
                {a}
                {secondaryAdded.has(a) && <span style={badgeStyle('added')}>adicionado</span>}
                {secondaryRemoved.has(a) && <span style={badgeStyle('removed')}>removido</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {screen.errorState ? (
        <div style={{ color: '#fda4af', ...(errorChange ? changedRowStyle : {}) }}>
          Estado de erro: {screen.errorState}
          {errorChange && errorChange.kind === 'changed' && <span style={badgeStyle('changed')}>alterado</span>}
          {errorChange && errorChange.kind === 'removed' && <span style={badgeStyle('removed')}>removido</span>}
        </div>
      ) : (
        errorChange &&
        errorChange.kind === 'added' && (
          <div style={{ color: 'var(--text-muted)' }}>
            Sem estado de erro
            <span style={badgeStyle('added')}>adicionado</span>
          </div>
        )
      )}
    </div>
  );
};

/**
 * Comparação lado a lado de duas versões do protótipo (Fase 2 — protótipo vivo). Por padrão
 * compara a versão atual com a anterior; os seletores permitem quaisquer duas versões. O diff e
 * os destaques vêm das `screens` estruturadas (nunca do HTML); o HTML de cada versão só aparece
 * na pré-visualização em iframe sandbox abaixo.
 */
export const PrototypeCompareView: React.FC<PrototypeCompareViewProps> = ({ versions, onClose }) => {
  const sorted = useMemo(() => [...versions].sort((a, b) => a.version - b.version), [versions]);
  const current = sorted[sorted.length - 1];
  const previous = sorted[sorted.length - 2];
  const [oldVersionNumber, setOldVersionNumber] = useState<number | undefined>(previous?.version);
  const [newVersionNumber, setNewVersionNumber] = useState<number | undefined>(current?.version);
  const [selectedPairIndex, setSelectedPairIndex] = useState(0);

  const oldVersion = sorted.find(v => v.version === oldVersionNumber) ?? previous;
  const newVersion = sorted.find(v => v.version === newVersionNumber) ?? current;

  const diff = useMemo(
    () => (oldVersion && newVersion ? diffPrototypeVersions(oldVersion, newVersion) : null),
    [oldVersion, newVersion]
  );
  const pairs = useMemo(
    () => (oldVersion && newVersion ? pairScreens(oldVersion.screens, newVersion.screens) : []),
    [oldVersion, newVersion]
  );
  const safePairIndex = pairs.length === 0 ? 0 : Math.min(selectedPairIndex, pairs.length - 1);
  const selectedPair = pairs[safePairIndex];
  const changeByScreenId = useMemo(
    () => new Map((diff?.changes ?? []).map(c => [c.screenId, c])),
    [diff]
  );

  const handleSelectVersions = (oldNum: number, newNum: number) => {
    setOldVersionNumber(oldNum);
    setNewVersionNumber(newNum);
    setSelectedPairIndex(0);
  };

  return (
    <section aria-label="Comparação de versões do protótipo" className="glass-panel" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', height: '100%', overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <GitCompare size={15} color="var(--primary)" /> Comparar versões
        </h3>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClose}
          style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
        >
          <ArrowLeft size={12} /> Voltar ao protótipo
        </button>
      </div>

      {sorted.length < 2 || !oldVersion || !newVersion || !diff ? (
        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          A comparação precisa de pelo menos 2 versões do protótipo. Gere uma nova versão
          (wireframe ou com IA) para comparar com a anterior — nada foi comparado porque ainda
          não há duas versões para comparar.
        </p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700 }}>
              Versão antiga
              <select
                value={oldVersion.version}
                onChange={e => handleSelectVersions(Number(e.target.value), newVersion.version)}
                style={{ padding: '4px 8px', borderRadius: '6px', fontSize: '0.78rem', background: 'rgba(255,255,255,0.05)', color: 'var(--text)', border: '1px solid var(--border-subtle)' }}
              >
                {sorted.map(v => (
                  <option key={v.version} value={v.version}>
                    {formatVersionLabel(v)}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700 }}>
              Versão nova
              <select
                value={newVersion.version}
                onChange={e => handleSelectVersions(oldVersion.version, Number(e.target.value))}
                style={{ padding: '4px 8px', borderRadius: '6px', fontSize: '0.78rem', background: 'rgba(255,255,255,0.05)', color: 'var(--text)', border: '1px solid var(--border-subtle)' }}
              >
                {sorted.map(v => (
                  <option key={v.version} value={v.version}>
                    {formatVersionLabel(v)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Lista do que mudou: clicar seleciona a tela nos dois lados */}
          {diff.hasChanges ? (
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {diff.changes.map(change => {
                const pairIndex = pairs.findIndex(p => p.screenId === change.screenId);
                return (
                  <li key={change.screenId}>
                    <button
                      type="button"
                      onClick={() => pairIndex >= 0 && setSelectedPairIndex(pairIndex)}
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text)', fontSize: '0.8rem', textAlign: 'left', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                    >
                      {summarizeScreenDiff(change)}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Nenhuma diferença entre as versões escolhidas.
            </p>
          )}

          {/* Navegação sincronizada entre as telas */}
          {pairs.length > 0 && (
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {pairs.map((pair, idx) => {
                const change = changeByScreenId.get(pair.screenId);
                const title = pair.newScreen?.title ?? pair.oldScreen?.title ?? '';
                const status =
                  change?.kind === 'added' ? ' (adicionada)' : change?.kind === 'removed' ? ' (removida)' : change ? ' (alterada)' : '';
                return (
                  <button
                    key={pair.screenId}
                    type="button"
                    onClick={() => setSelectedPairIndex(idx)}
                    aria-pressed={idx === safePairIndex}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: idx === safePairIndex ? 'rgba(99, 102, 241, 0.25)' : 'rgba(255,255,255,0.05)',
                      color: idx === safePairIndex ? '#c4b5fd' : 'var(--text-muted)',
                      border: idx === safePairIndex ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid transparent'
                    }}
                  >
                    Tela {pair.stepNumber}: {title}
                    {status}
                  </button>
                );
              })}
            </div>
          )}

          {/* Os dois lados lado a lado, com a mesma tela selecionada */}
          {selectedPair && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.55)', border: '1px solid var(--border-subtle)' }}>
                <CompareSide
                  side="old"
                  version={oldVersion}
                  screen={selectedPair.oldScreen}
                  change={changeByScreenId.get(selectedPair.screenId)}
                />
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.55)', border: '1px solid var(--border-subtle)' }}>
                <CompareSide
                  side="new"
                  version={newVersion}
                  screen={selectedPair.newScreen}
                  change={changeByScreenId.get(selectedPair.screenId)}
                />
              </div>
            </div>
          )}

          {/* Pré-visualização do HTML de cada versão (sandbox); o diff acima não depende dela */}
          <div>
            <h4 style={{ margin: '0 0 6px', fontSize: '0.82rem', fontWeight: 800 }}>Pré-visualização do HTML</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {([oldVersion, newVersion] as const).map((v, i) => (
                <div key={v.version} style={{ minHeight: '200px', borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#0f172a' }}>
                  {v.html ? (
                    <iframe
                      title={`Pré-visualização HTML da v${v.version}`}
                      sandbox="allow-scripts"
                      srcDoc={v.html}
                      style={{ width: '100%', height: '200px', border: 'none' }}
                    />
                  ) : (
                    <p style={{ margin: 0, padding: '12px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Sem HTML nesta versão{i === 0 ? ' (antiga)' : ' (nova)'}.
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
