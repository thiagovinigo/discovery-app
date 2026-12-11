import React, { useEffect, useState } from 'react';
import { storageService } from '../services/storageService';
import type { StorageHealthState } from '../services/storageService';
import {
  formatStorageSize,
  getStorageUsage,
  LOCAL_STORAGE_LIMIT_BYTES,
  STORAGE_WARNING_THRESHOLD,
  type StorageUsage,
} from '../services/storageHealthService';
import { exportService } from '../services/exportService';
import type { DiscoveryProject } from '../types/discovery';

interface StoragePanelProps {
  project: DiscoveryProject;
}

/**
 * Uso do armazenamento local no Hub do projeto: medidor do blob de projetos,
 * aviso de cota com ação de exportar backup, e alerta de dados corrompidos
 * (com download da cópia preservada e descarte em dois passos).
 */
export const StoragePanel: React.FC<StoragePanelProps> = ({ project }) => {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [health, setHealth] = useState<StorageHealthState>(() => storageService.getStorageHealth());
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [exportedAt, setExportedAt] = useState<string | null>(null);

  useEffect(() => storageService.subscribeStorageHealth(setHealth), []);

  useEffect(() => {
    let cancelled = false;
    void getStorageUsage(storageService.getAllProjects()).then(u => {
      if (!cancelled) setUsage(u);
    });
    return () => {
      cancelled = true;
    };
  }, [project.updatedAt, health]);

  const handleExportBackup = () => {
    const projects = storageService.getAllProjects();
    const stamp = new Date().toISOString().slice(0, 10);
    exportService.downloadFile(
      JSON.stringify(projects, null, 2),
      `discovery-done-backup-${stamp}.json`,
      'application/json'
    );
    setExportedAt(new Date().toLocaleTimeString('pt-BR'));
  };

  const handleDownloadCorrupted = () => {
    const key = health.corruptedBackupKey;
    if (!key) return;
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const stamp = (health.corruptedDetectedAt ?? new Date().toISOString()).slice(0, 10);
    exportService.downloadFile(raw, `discovery-done-corrompido-${stamp}.json`, 'application/json');
  };

  const handleDiscard = () => {
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    storageService.discardCorruptedProjects();
    setConfirmDiscard(false);
  };

  const percent = usage ? Math.min(100, Math.round(usage.percent * 100)) : 0;
  const barColor = health.quotaExceeded
    ? '#f43f5e'
    : usage && usage.warning
      ? '#f59e0b'
      : '#10b981';

  return (
    <section
      aria-label="Armazenamento local"
      className="glass-card"
      style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '10px' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <h4 style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)', textTransform: 'uppercase', margin: 0 }}>
          Armazenamento local
        </h4>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {usage
            ? `${formatStorageSize(usage.bytes)} de ${formatStorageSize(LOCAL_STORAGE_LIMIT_BYTES)} (${percent}%)`
            : 'Medindo…'}
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Uso do armazenamento local"
        style={{ height: '8px', borderRadius: '999px', background: 'rgba(148, 163, 184, 0.25)', overflow: 'hidden' }}
      >
        <div style={{ width: `${percent}%`, height: '100%', background: barColor, transition: 'width 0.3s' }} />
      </div>

      {usage && usage.quotaBytes !== null && usage.browserUsageBytes !== null && (
        <span style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
          Navegador: {formatStorageSize(usage.browserUsageBytes)} usados de {formatStorageSize(usage.quotaBytes)} disponíveis.
        </span>
      )}

      {(usage?.warning || health.quotaExceeded) && (
        <div
          role="alert"
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.45)',
            fontSize: '0.82rem',
            color: '#fcd34d',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span>
            {health.quotaExceeded
              ? 'O armazenamento local está cheio: as alterações ficam só nesta sessão e na cópia do navegador. '
              : `Você já usou acima de ${Math.round(STORAGE_WARNING_THRESHOLD * 100)}% do limite do navegador. `}
            Exporte um backup agora para não perder seus projetos.
          </span>
          <div>
            <button type="button" onClick={handleExportBackup} className="btn btn-primary" style={{ fontSize: '0.8rem' }}>
              Exportar backup agora
            </button>
          </div>
        </div>
      )}

      {!usage?.warning && !health.quotaExceeded && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" onClick={handleExportBackup} className="btn btn-secondary" style={{ fontSize: '0.8rem' }}>
            Exportar backup agora
          </button>
          {exportedAt && (
            <span style={{ fontSize: '0.78rem', color: '#6ee7b7' }}>Backup exportado às {exportedAt}.</span>
          )}
        </div>
      )}

      {health.corrupted && (
        <div
          role="alert"
          style={{
            padding: '12px',
            borderRadius: '8px',
            background: 'rgba(244, 63, 94, 0.12)',
            border: '1px solid rgba(244, 63, 94, 0.5)',
            fontSize: '0.82rem',
            color: '#fda4af',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <strong>Os dados salvos neste navegador estão corrompidos.</strong>
          <span>
            O conteúdo original foi preservado para recuperação manual
            {health.corruptedBackupKey ? (
              <>
                {' '}na chave <code>{health.corruptedBackupKey}</code>
              </>
            ) : (
              ' (a cópia não coube no armazenamento)'
            )}
            . Enquanto isso, nenhuma gravação apaga esses dados. Se preferir recomeçar do zero, descarte-os abaixo.
          </span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {health.corruptedBackupKey && (
              <button type="button" onClick={handleDownloadCorrupted} className="btn btn-secondary" style={{ fontSize: '0.8rem' }}>
                Baixar cópia preservada
              </button>
            )}
            <button
              type="button"
              onClick={handleDiscard}
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', borderColor: 'rgba(244, 63, 94, 0.6)', color: '#fda4af' }}
            >
              {confirmDiscard ? 'Confirmar descarte' : 'Descartar dados corrompidos'}
            </button>
          </div>
          {confirmDiscard && (
            <span style={{ fontSize: '0.76rem' }}>
              O descarte apaga os dados corrompidos; a cópia preservada continua salva para recuperação manual.
            </span>
          )}
        </div>
      )}

      {health.mirrorFailed && (
        <span style={{ fontSize: '0.78rem', color: '#fda4af' }}>
          A cópia de segurança do navegador (IndexedDB) falhou na última tentativa — o backup em JSON acima continua valendo.
        </span>
      )}
    </section>
  );
};
