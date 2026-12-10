import { useEffect } from 'react';
import { refreshMindMap } from '../services/sessionService';
import type { DiscoveryProject } from '../types/discovery';

/**
 * Mapas de versões antigas (nós soltos, sem pai) ganham a estrutura em árvore ao abrir a sala. Roda quando o
 * projeto carrega; depois da migração não há mais nó solto e o efeito não repete.
 */
export function useLegacyMapMigration(project: DiscoveryProject | null, refresh: () => void) {
  const legacyMapSessionId = project?.sessions.find(
    s => s.id === (project.activeSessionId || project.sessions[0]?.id)
  )?.mindMapNodes.some(n => n.type !== 'root' && !n.parentId)
    ? (project.activeSessionId || project.sessions[0]?.id)
    : undefined;
  useEffect(() => {
    if (!project || !legacyMapSessionId) return;
    refreshMindMap(project.id, legacyMapSessionId);
    refresh();
  }, [project, legacyMapSessionId, refresh]);
}
