import React, { useMemo, useState } from 'react';
import { AlertTriangle, Code2, Download, FileDown, GitCompare, Loader2, Monitor, RefreshCw, Send, Sparkles } from 'lucide-react';
import { exportHtmlToPdf } from '../services/minutesService';
import { sanitizePrototypeHtml } from '../services/htmlSanitizeService';
import { buildOfflinePrototype, ensurePrototypeVersions } from '../services/prototypeService';
import { diffPrototypeVersions } from '../services/prototypeDiffService';
import type { ChatEditProposal } from '../services/prototypeChatService';
import { PrototypeChatPanel } from './PrototypeChatPanel';
import { PrototypeCompareView } from './PrototypeCompareView';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';

interface PrototypeViewProps {
  session: MeetingSession;
  projectName: string;
  /** Projeto completo: o chat precisa dele para a chamada de IA (Fase 3). Sem ele, o chat não aparece. */
  project?: DiscoveryProject;
  isGenerating: boolean;
  onGenerateOffline: () => void;
  onGenerateAI: () => void;
  /** Restaura a versão escolhida criando uma nova versão com o conteúdo dela (Fase 1). */
  onRestoreVersion?: (versionNumber: number) => void;
  /** Aplica uma proposta do chat criando uma nova versão com origin 'chat' (Fase 3). */
  onApplyChatEdit?: (proposal: ChatEditProposal) => void;
  /** Envia as mudanças da versão atual para a revisão do backlog (Fase 4). */
  onProposeToBacklog?: () => void;
  /** Regenera uma tela marcada como desatualizada (Fase 4). */
  onRegenerateStaleScreen?: (screenId: string) => void;
}

export const PrototypeView: React.FC<PrototypeViewProps> = ({
  session,
  projectName,
  project,
  isGenerating,
  onGenerateOffline,
  onGenerateAI,
  onRestoreVersion,
  onApplyChatEdit,
  onProposeToBacklog,
  onRegenerateStaleScreen
}) => {
  // Sessões legadas (só `prototype`) aparecem como v1; sem protótipo, nada muda.
  const versions = useMemo(
    () => ensurePrototypeVersions(session).prototypeVersions ?? [],
    [session]
  );
  const currentVersionNumber = versions.length > 0 ? versions[versions.length - 1].version : undefined;
  const [selectedVersionNumber, setSelectedVersionNumber] = useState<number | undefined>(currentVersionNumber);
  // Uma versão nova (gerar ou restaurar) passa a ser a exibida; trocar manualmente não é desfeita.
  // Ajuste durante a renderização (padrão recomendado quando o estado deriva de uma prop que muda):
  // sem efeito, sem render em cascata.
  const [prevCurrentVersionNumber, setPrevCurrentVersionNumber] = useState<number | undefined>(currentVersionNumber);
  if (prevCurrentVersionNumber !== currentVersionNumber) {
    setPrevCurrentVersionNumber(currentVersionNumber);
    setSelectedVersionNumber(currentVersionNumber);
  }
  const selectedVersion = versions.find(v => v.version === selectedVersionNumber) ?? versions[versions.length - 1];
  const [confirmingRestore, setConfirmingRestore] = useState(false);
  // Comparação lado a lado (Fase 2): abre a PrototypeCompareView e voltar fecha.
  const [comparing, setComparing] = useState(false);

  // Diff da versão atual com a anterior (Fase 4): só há o que propor ao backlog quando se está
  // olhando a versão atual e ela mudou em relação à anterior.
  const currentVersion = versions[versions.length - 1];
  const previousVersion = versions.length >= 2 ? versions[versions.length - 2] : undefined;
  const currentDiff = useMemo(
    () =>
      previousVersion && currentVersion && selectedVersion?.version === currentVersion.version
        ? diffPrototypeVersions(previousVersion, currentVersion)
        : null,
    [previousVersion, currentVersion, selectedVersion]
  );

  const proto = useMemo(() => {
    if (selectedVersion) {
      return {
        generatedAt: selectedVersion.generatedAt,
        source: selectedVersion.source,
        screens: selectedVersion.screens,
        html: selectedVersion.html
      };
    }
    return session.prototype ?? buildOfflinePrototype(session, projectName);
  }, [selectedVersion, session, projectName]);
  const [selectedScreenIdx, setSelectedScreenIdx] = useState(0);

  const handleSelectVersion = (versionNumber: number) => {
    setSelectedVersionNumber(versionNumber);
    setSelectedScreenIdx(0);
    setConfirmingRestore(false);
  };

  const handleConfirmRestore = () => {
    if (!selectedVersion || !onRestoreVersion) return;
    onRestoreVersion(selectedVersion.version);
    setConfirmingRestore(false);
  };

  const formatVersionDate = (iso: string) => new Date(iso).toLocaleString('pt-BR');

  const slug = session.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'discovery';

  const handleDownloadHtml = () => {
    if (!proto.html) return;
    // O arquivo baixado abre fora do sandbox: baixa a versão saneada (sem script/iframe/on*),
    // para o HTML da IA ou importado não executar no navegador de quem abrir o arquivo.
    const blob = new Blob([sanitizePrototypeHtml(proto.html)], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `prototipo-${slug}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    if (!proto.html) return;
    exportHtmlToPdf(proto.html, `prototipo_${slug}`);
  };

  if (session.userFlowSteps.length === 0) {
    return (
      <section aria-label="Protótipo da sessão" className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px', height: '100%' }}>
        <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Monitor size={16} color="var(--primary)" /> Protótipo Navegável
        </h3>
        <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          O protótipo é montado a partir das etapas da Jornada e do Story Map. Quando houver etapas mapeadas na conversa, o wireframe navegável entre telas aparecerá aqui automaticamente.
        </p>
      </section>
    );
  }

  const activeScreen = proto.screens[selectedScreenIdx] ?? proto.screens[0];

  // Telas marcadas como desatualizadas por uma mudança no backlog (Fase 4).
  const staleScreens = session.prototypeStaleScreens ?? [];
  const staleOf = (screenId: string) => staleScreens.filter(e => e.screenId === screenId);
  const activeStale = activeScreen ? staleOf(activeScreen.id) : [];

  if (comparing) {
    return <PrototypeCompareView versions={versions} onClose={() => setComparing(false)} />;
  }

  return (
    <section aria-label="Protótipo da sessão" className="glass-panel" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', height: '100%', overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Monitor size={15} color="var(--primary)" /> Protótipo Navegável ({proto.screens.length} {proto.screens.length === 1 ? 'tela' : 'telas'})
          </h3>
          <span
            style={{
              display: 'inline-block',
              marginTop: '3px',
              fontSize: '0.7rem',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '999px',
              color: proto.source === 'ai' ? '#c4b5fd' : '#fcd34d',
              background: proto.source === 'ai' ? 'rgba(139, 92, 246, 0.2)' : 'rgba(245, 158, 11, 0.14)'
            }}
          >
            {proto.source === 'ai'
              ? 'Alta fidelidade (gerado com IA em quadro sandbox isolado)'
              : 'Wireframe de baixa fidelidade (gerado por regras locais, sem IA)'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onGenerateOffline}
            disabled={isGenerating}
            style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
          >
            <RefreshCw size={12} /> Atualizar wireframe (sem IA)
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGenerateAI}
            disabled={isGenerating}
            style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
          >
            {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            Gerar HTML com IA
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleDownloadHtml}
            disabled={!proto.html}
            style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
          >
            <Download size={12} /> Baixar HTML
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportPdf}
            disabled={!proto.html}
            style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
          >
            <FileDown size={12} /> Exportar PDF
          </button>
          {versions.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setComparing(true)}
              style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
            >
              <GitCompare size={12} /> Comparar versões
            </button>
          )}
          {currentDiff?.hasChanges && onProposeToBacklog && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onProposeToBacklog}
              title={`${currentDiff.changes.length} ${currentDiff.changes.length === 1 ? 'mudança' : 'mudanças'} em relação à v${currentDiff.oldVersion} — envia propostas para a revisão do backlog`}
              style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
            >
              <Send size={12} /> Propor ao backlog ({currentDiff.changes.length})
            </button>
          )}
        </div>
      </div>

      {/* Versões do protótipo (Fase 1): trocar de versão só muda o que é exibido, sem apagar nada */}
      {versions.length > 0 && selectedVersion && (
        <div role="group" aria-label="Versões do protótipo" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)' }}>Versão:</span>
          {versions.map(v => (
            <button
              key={v.version}
              type="button"
              onClick={() => handleSelectVersion(v.version)}
              aria-pressed={v.version === selectedVersion.version}
              title={`v${v.version} · ${v.source === 'ai' ? 'gerado com IA' : 'wireframe offline'} · ${v.origin}`}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '0.73rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: v.version === selectedVersion.version ? 'rgba(99, 102, 241, 0.25)' : 'rgba(255,255,255,0.05)',
                color: v.version === selectedVersion.version ? '#c4b5fd' : 'var(--text-muted)',
                border: v.version === selectedVersion.version ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid transparent'
              }}
            >
              v{v.version} · {v.source} · {v.origin} · {formatVersionDate(v.generatedAt)}
            </button>
          ))}
          {selectedVersion.version !== currentVersionNumber && onRestoreVersion && (
            confirmingRestore ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirmRestore}
                  style={{ fontSize: '0.74rem', padding: '5px 10px' }}
                >
                  Confirmar restauração da v{selectedVersion.version}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setConfirmingRestore(false)}
                  style={{ fontSize: '0.74rem', padding: '5px 10px' }}
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmingRestore(true)}
                style={{ fontSize: '0.74rem', padding: '5px 10px' }}
              >
                Restaurar esta versão
              </button>
            )
          )}
        </div>
      )}

      {/* Navegação rápida entre as telas estruturadas do wireframe */}
      {proto.screens.length > 0 && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {proto.screens.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => setSelectedScreenIdx(idx)}
              title={staleOf(sc.id).length > 0 ? 'Tela desatualizada: uma história que ela atendia mudou no backlog' : undefined}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '0.73rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: idx === selectedScreenIdx ? 'rgba(99, 102, 241, 0.25)' : 'rgba(255,255,255,0.05)',
                color: idx === selectedScreenIdx ? '#c4b5fd' : 'var(--text-muted)',
                border: staleOf(sc.id).length > 0
                  ? '1px solid rgba(245, 158, 11, 0.6)'
                  : idx === selectedScreenIdx ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid transparent'
              }}
            >
              Tela {sc.stepNumber}: {sc.title}
              {staleOf(sc.id).length > 0 && (
                <span style={{ color: '#fcd34d' }}> · desatualizada</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Resumo da especificação da tela selecionada */}
      {activeScreen && (
        <div style={{ padding: '8px 12px', borderRadius: '8px', background: 'rgba(15, 23, 42, 0.55)', border: '1px solid var(--border-subtle)', fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div>
            <strong>Tela {activeScreen.stepNumber} ({activeScreen.actor}):</strong> {activeScreen.title} — <span style={{ color: 'var(--text-muted)' }}>{activeScreen.goal}</span>
          </div>
          {activeScreen.errorState && (
            <div style={{ color: '#fda4af' }}>
              <strong>Prevenção de fricção:</strong> {activeScreen.errorState}
            </div>
          )}
          <div style={{ color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <Code2 size={12} /> Campos: {activeScreen.fields.join(' · ')} | Ação: {activeScreen.primaryAction}
          </div>
        </div>
      )}

      {/* Tela desatualizada por uma mudança no backlog (Fase 4): regenerar remonta o wireframe */}
      {activeScreen && activeStale.length > 0 && (
        <div
          role="alert"
          style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.4)', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '6px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#fcd34d', fontWeight: 700 }}>
            <AlertTriangle size={14} /> Tela desatualizada
          </div>
          {activeStale.map(entry => (
            <span key={`${entry.screenId}-${entry.storyTitle}`} style={{ color: 'var(--text-muted)' }}>
              {entry.reason === 'deleted'
                ? `A história "${entry.storyTitle}" foi excluída do backlog.`
                : `A história "${entry.storyTitle}" foi renomeada para "${entry.newTitle}" no backlog.`}
            </span>
          ))}
          {onRegenerateStaleScreen && (
            <div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onRegenerateStaleScreen(activeScreen.id)}
                style={{ fontSize: '0.74rem', padding: '5px 10px', gap: '5px' }}
              >
                <RefreshCw size={12} /> Regenerar tela desatualizada
              </button>
            </div>
          )}
        </div>
      )}

      {/* Quadro isolado (sandbox): o HTML da IA ou do wireframe nunca roda fora do sandbox */}
      <div style={{ flex: 1, minHeight: '340px', borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-subtle)', background: '#0f172a' }}>
        <iframe
          title="Quadro isolado do protótipo"
          sandbox="allow-scripts"
          srcDoc={proto.html}
          style={{ width: '100%', height: '100%', minHeight: '340px', border: 'none' }}
        />
      </div>

      {/* Chat para alterar o protótipo (Fase 3): a base é sempre a versão atual (a última) */}
      {project && onApplyChatEdit && versions.length > 0 && (
        <PrototypeChatPanel
          project={project}
          session={session}
          currentVersion={versions[versions.length - 1]}
          onApplyProposal={onApplyChatEdit}
          onRestoreVersion={onRestoreVersion}
        />
      )}
    </section>
  );
};
