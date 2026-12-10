import React from 'react';
import type { StageId, StageProgress } from '../services/nextStepService';
import {
  Home,
  Rocket,
  Brain,
  Radio,
  Zap,
  FileText,
  BookOpen,
  Bot,
  History,
  Scissors,
  Sparkles,
  GitBranch,
  CalendarClock,
  MessageCircle,
  NotebookPen,
  Users,
  Workflow
} from 'lucide-react';

export type AppView =
  | 'projects'
  | 'project_hub'
  | 'brain_dashboard'
  | 'live_room'
  | 'meetings'
  | 'backlog'
  | 'documentation'
  | 'refine'
  | 'copilot'
  | 'knowledge_hub'
  | 'agent_studio'
  | 'stakeholders'
  | 'interview'
  | 'notes'
  | 'agenda'
  | 'automation_discovery';

interface SidebarProps {
  activeView: AppView;
  onChange: (view: AppView) => void;
  transcriptCount: number;
  epicCount: number;
  sessionCount: number;
  stakeholderCount?: number;
  noteCount?: number;
  upcomingMeetingCount?: number;
  projectName?: string;
  /** Progresso das 5 etapas do fluxo do PO (serviço nextStepService). Sem a prop, a Sidebar se comporta como antes. */
  stageProgress?: StageProgress[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onChange,
  transcriptCount,
  epicCount,
  sessionCount,
  stakeholderCount = 0,
  noteCount = 0,
  upcomingMeetingCount = 0,
  projectName,
  stageProgress
}) => {
  type Item = { id: AppView; label: string; icon: React.ReactNode; badge?: string; highlight?: boolean };

  // O id do progresso corresponde ao grupo na mesma ordem das 5 etapas; APOIO não é etapa.
  const progressByStage = new Map<StageId, StageProgress>((stageProgress ?? []).map(p => [p.id, p]));

  const groups: { step: string; title: string; stageId?: StageId; items: Item[] }[] = [
    {
      step: 'ETAPA 1',
      title: 'Visão',
      stageId: 'visao',
      items: [
        { id: 'project_hub', label: 'Hub do Projeto (Visão)', icon: <Rocket size={16} />, highlight: true },
        { id: 'stakeholders', label: 'Stakeholders', icon: <Users size={16} />, badge: stakeholderCount > 0 ? `${stakeholderCount}` : undefined },
        { id: 'notes', label: 'Anotações', icon: <NotebookPen size={16} />, badge: noteCount > 0 ? `${noteCount}` : undefined }
      ]
    },
    {
      step: 'ETAPA 2',
      title: 'Captura',
      stageId: 'captura',
      items: [
        { id: 'agenda', label: 'Agenda de Reuniões', icon: <CalendarClock size={16} />, badge: upcomingMeetingCount > 0 ? `${upcomingMeetingCount}` : undefined },
        { id: 'live_room', label: 'Gravação & Sala ao Vivo', icon: <Radio size={16} />, badge: transcriptCount > 0 ? `${transcriptCount}` : undefined },
        { id: 'meetings', label: 'Histórico de Entrevistas', icon: <History size={16} />, badge: sessionCount > 0 ? `${sessionCount}` : undefined }
      ]
    },
    {
      step: 'ETAPA 3',
      title: 'Análise',
      stageId: 'analise',
      items: [
        { id: 'automation_discovery', label: 'Discovery IA & Automação', icon: <Workflow size={16} />, badge: '10 Abas', highlight: true },
        { id: 'brain_dashboard', label: 'Segundo Cérebro', icon: <Brain size={16} /> }
      ]
    },
    {
      step: 'ETAPA 4',
      title: 'Backlog',
      stageId: 'backlog',
      items: [
        { id: 'backlog', label: 'Backlog & Histórias BDD', icon: <Zap size={16} />, badge: epicCount > 0 ? `${epicCount}` : undefined },
        { id: 'refine', label: 'Fatiar & Refinar (SPIDR)', icon: <Scissors size={16} /> }
      ]
    },
    {
      step: 'ETAPA 5',
      title: 'Entrega',
      stageId: 'entrega',
      items: [
        { id: 'documentation', label: 'PRD Vivo & SPEC.md (IA)', icon: <FileText size={16} /> },
        { id: 'agent_studio', label: 'Hub de Agentes & Git', icon: <Bot size={16} />, badge: '3 IAs' }
      ]
    },
    {
      step: 'APOIO',
      title: 'Copiloto & Biblioteca',
      items: [
        { id: 'interview', label: 'Copiloto me entrevista', icon: <MessageCircle size={16} /> },
        { id: 'copilot', label: 'Copiloto (Chat & Banca)', icon: <Sparkles size={16} /> },
        { id: 'knowledge_hub', label: 'Acervo de Métodos Ágeis', icon: <BookOpen size={16} /> }
      ]
    }
  ];

  return (
    <nav className="sidebar" aria-label="Navegação principal">
      {/* Faixa do projeto ativo. A saída para Gestão de Projetos vive só no cabeçalho
          (`WorkspaceHeader`, botão "← Gestão de Projetos") — antes havia um segundo botão
          "Sair" aqui, e no Modo Foco a lateral some e só o cabeçalho continua visível. */}
      <div style={{ padding: '4px 6px 10px 6px', borderBottom: '1px solid var(--border-subtle)', marginBottom: '10px' }}>
        <div style={{ marginTop: '6px', padding: '0 4px' }}>
          <div style={{ fontSize: '0.64rem', color: 'var(--accent-cyan)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
            Projeto Ativo:
          </div>
          <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {projectName || 'Projeto sem nome'}
          </div>
        </div>
      </div>

      {groups.map(group => {
        const progress = group.stageId ? progressByStage.get(group.stageId) : undefined;
        const isTodo = progress?.status === 'todo';
        return (
        <div key={group.title} className="sidebar-group" style={{ marginBottom: '12px', ...(isTodo ? { opacity: 0.55 } : {}) }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 8px', marginBottom: '4px' }}>
            <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#6366f1', background: 'rgba(99, 102, 241, 0.15)', padding: '1px 6px', borderRadius: '4px' }}>
              {group.step}
            </span>
            <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-dim)', fontWeight: 600 }}>
              {group.title}
            </span>
          </div>

          {/* Estado da etapa: concluída (✓), atual ("você está aqui") ou a fazer (grupo esmaecido).
              O detalhe vem dos dados reais do projeto, via nextStepService. */}
          {progress && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 8px', marginBottom: '4px', fontSize: '0.68rem', lineHeight: 1.35 }}>
              {progress.status === 'done' && (
                <span role="img" aria-label="Etapa concluída" style={{ color: 'var(--accent-emerald)', fontWeight: 800 }}>✓</span>
              )}
              {progress.status === 'current' && (
                <span style={{ color: 'var(--accent-cyan)', fontWeight: 800, whiteSpace: 'nowrap' }}>você está aqui</span>
              )}
              <span style={{ color: progress.status === 'current' ? 'var(--text-main)' : 'var(--text-dim)' }}>
                {progress.detail}
              </span>
            </div>
          )}

          {group.items.map(item => (
            <button
              key={item.id}
              id={`nav-${item.id}`}
              className={`sidebar-item${activeView === item.id ? ' active' : ''}`}
              onClick={() => onChange(item.id)}
            >
              {item.icon}
              <span className="sidebar-label">{item.label}</span>
              {item.badge && <span className="sidebar-badge">{item.badge}</span>}
            </button>
          ))}
        </div>
        );
      })}
    </nav>
  );
};
