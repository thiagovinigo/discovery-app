import React, { useState } from 'react';
import { Epic, OKR, UserStory, ChecklistItem, DiscoveryProject } from '../types/discovery';
import {
  Layers,
  Target
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { BacklogHeader } from './DiscoveryToDoneView/BacklogHeader';
import { OnboardingGuide } from './DiscoveryToDoneView/OnboardingGuide';
import { OkrList } from './DiscoveryToDoneView/OkrList';
import { EpicList } from './DiscoveryToDoneView/EpicList';
import { ExportModal } from './DiscoveryToDoneView/ExportModal';

interface DiscoveryToDoneViewProps {
  okrs: OKR[];
  epics: Epic[];
  project?: DiscoveryProject;
  onGenerateBacklogWithAI: () => void;
  isGenerating: boolean;
  onUpdateTaskStatus: (epicId: string, featId: string, storyId: string, taskId: string, newStatus: 'todo' | 'in_progress' | 'done') => void;
  onToggleChecklistItem?: (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => void;
  onNavigateToLiveRoom?: () => void;
  onNavigateToRefine?: () => void;
  onNavigateToDocumentation?: () => void;
}

export const DiscoveryToDoneView: React.FC<DiscoveryToDoneViewProps> = ({
  okrs,
  epics,
  project,
  onGenerateBacklogWithAI,
  isGenerating,
  onUpdateTaskStatus,
  onToggleChecklistItem,
  onNavigateToLiveRoom,
  onNavigateToRefine,
  onNavigateToDocumentation
}) => {
  const [activeTab, setActiveTab] = useState<'epics' | 'okrs'>('epics');
  const [expandedEpicId, setExpandedEpicId] = useState<string | null>(epics[0]?.id || null);
  const [expandedStoryId, setExpandedStoryId] = useState<string | null>(null);
  const [copiedStoryId, setCopiedStoryId] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [activeExportTab, setActiveExportTab] = useState<'jira' | 'github' | 'linear'>('jira');
  const [copiedExportMsg, setCopiedExportMsg] = useState(false);

  // Local state for DoR and DoD toggles if callback is not passed
  const [localChecklists, setLocalChecklists] = useState<Record<string, { dor: ChecklistItem[]; dod: ChecklistItem[] }>>({});

  const handleFireConfetti = () => {
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.7 }
    });
    onGenerateBacklogWithAI();
  };

  const getStoryChecklists = (us: UserStory) => {
    if (localChecklists[us.id]) {
      return localChecklists[us.id];
    }
    const defaultDor: ChecklistItem[] = us.dorChecklist || [
      { id: 'dor-1', label: 'Problema e persona claramente identificados', checked: true },
      { id: 'dor-2', label: 'Critérios de aceite em formato BDD Gherkin', checked: true },
      { id: 'dor-3', label: 'Dependências técnicas mapeadas', checked: true },
      { id: 'dor-4', label: `Estimativa de Story Points calibrada (${us.storyPoints || 3} pts)`, checked: true }
    ];

    const defaultDod: ChecklistItem[] = us.dodChecklist || [
      { id: 'dod-1', label: 'Testes unitários e de integração passando', checked: false },
      { id: 'dod-2', label: 'Revisão de código (PR) aprovada por pares', checked: false },
      { id: 'dod-3', label: 'Validação de critérios Gherkin em staging', checked: false },
      { id: 'dod-4', label: 'Documentação técnica de API e logs atualizada', checked: false }
    ];

    return { dor: defaultDor, dod: defaultDod };
  };

  const handleToggleChecklist = (epicId: string, featId: string, storyId: string, type: 'dor' | 'dod', itemId: string) => {
    if (onToggleChecklistItem) {
      onToggleChecklistItem(epicId, featId, storyId, type, itemId);
    }
    setLocalChecklists(prev => {
      const current = prev[storyId] || getStoryChecklists(
        epics.find(e => e.id === epicId)?.features.find(f => f.id === featId)?.userStories.find(s => s.id === storyId) as UserStory
      );
      const targetList = type === 'dor' ? [...current.dor] : [...current.dod];
      const itemIndex = targetList.findIndex(i => i.id === itemId);
      if (itemIndex >= 0) {
        targetList[itemIndex] = { ...targetList[itemIndex], checked: !targetList[itemIndex].checked };
      }
      return {
        ...prev,
        [storyId]: {
          ...current,
          [type]: targetList
        }
      };
    });
  };

  const handleCopyStory = (us: UserStory) => {
    const acText = us.acceptanceCriteria
      .map(ac => `Scenario: ${ac.scenario}\nGiven ${ac.given}\nWhen ${ac.when}\nThen ${ac.then}`)
      .join('\n\n');

    const evidenceText = us.evidenceQuote
      ? `*Evidência da Entrevista (${us.evidenceQuote.speaker}):*\n"${us.evidenceQuote.text}"\n\n`
      : '';

    const fullText = `*User Story: ${us.title}* (${us.storyPoints || 3} pts)\n` +
      `Como ${us.asA}\nEu quero ${us.iWantTo}\nPara que ${us.soThat}\n\n` +
      evidenceText +
      `*Critérios de Aceite (BDD):*\n${acText}\n\n` +
      `*Tasks Técnicas:*\n` +
      us.tasks.map(t => `- [${t.type.toUpperCase()}] ${t.title}`).join('\n');

    navigator.clipboard.writeText(fullText);
    setCopiedStoryId(us.id);
    setTimeout(() => setCopiedStoryId(null), 2000);
  };

  const handleCopyExportText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedExportMsg(true);
    setTimeout(() => setCopiedExportMsg(false), 2000);
  };

  // Safe dummy project if none provided
  const targetProject = project || {
    id: 'proj-active',
    name: 'Discovery ao Done',
    description: 'Segundo Cérebro de Produto',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sessions: [],
    okrs,
    epics,
    prd: { id: 'prd-1', title: 'PRD', version: '1.0', lastUpdated: '', problemStatement: '', targetAudience: '', valueProposition: '', inScope: [], outOfScope: [], successMetrics: [], assumptions: [], risksAndMitigations: [] },
    leanCanvas: { problem: [], existingAlternatives: [], customerSegments: [], earlyAdopters: [], uniqueValueProposition: '', highLevelConcept: '', solution: [], channels: [], revenueStreams: [], costStructure: [], keyMetrics: [], unfairAdvantage: '' },
    decisionLog: []
  };

  return (
    <div className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', height: '100%', minHeight: '520px' }}>
      <BacklogHeader
        isGenerating={isGenerating}
        onGenerate={handleFireConfetti}
        onOpenExport={(tab) => { setActiveExportTab(tab); setIsExportModalOpen(true); }}
        onNavigateToDocumentation={onNavigateToDocumentation}
      />

      <OnboardingGuide
        projectName={targetProject.name}
        epicsCount={epics.length}
        isGenerating={isGenerating}
        onNavigateToLiveRoom={onNavigateToLiveRoom}
        onGenerate={handleFireConfetti}
        onExploreEpics={() => { setActiveTab('epics'); if (epics[0]) setExpandedEpicId(epics[0].id); }}
        onOpenExport={(tab) => { setActiveExportTab(tab); setIsExportModalOpen(true); }}
        onNavigateToRefine={onNavigateToRefine}
        onNavigateToDocumentation={onNavigateToDocumentation}
      />

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
        <button
          onClick={() => setActiveTab('epics')}
          style={{
            padding: '6px 14px',
            borderRadius: '8px',
            fontSize: '0.82rem',
            fontWeight: 700,
            background: activeTab === 'epics' ? 'var(--primary-light)' : 'transparent',
            color: activeTab === 'epics' ? '#a5b4fc' : 'var(--text-muted)',
            border: activeTab === 'epics' ? '1px solid rgba(99, 102, 241, 0.4)' : '1px solid transparent',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <Layers size={14} />
          Épicos & Features ({epics.length})
        </button>

        <button
          onClick={() => setActiveTab('okrs')}
          style={{
            padding: '6px 14px',
            borderRadius: '8px',
            fontSize: '0.82rem',
            fontWeight: 700,
            background: activeTab === 'okrs' ? 'var(--accent-cyan-light)' : 'transparent',
            color: activeTab === 'okrs' ? '#67e8f9' : 'var(--text-muted)',
            border: activeTab === 'okrs' ? '1px solid rgba(6, 182, 212, 0.4)' : '1px solid transparent',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <Target size={14} />
          OKRs & OBIs de Negócio ({okrs.length})
        </button>
      </div>

      {activeTab === 'okrs' && <OkrList okrs={okrs} />}

      {activeTab === 'epics' && (
        <EpicList
          epics={epics}
          expandedEpicId={expandedEpicId}
          onToggleEpic={(id) => setExpandedEpicId(expandedEpicId === id ? null : id)}
          expandedStoryId={expandedStoryId}
          onToggleStory={(id) => setExpandedStoryId(expandedStoryId === id ? null : id)}
          copiedStoryId={copiedStoryId}
          onCopyStory={handleCopyStory}
          getStoryChecklists={getStoryChecklists}
          onToggleChecklist={handleToggleChecklist}
          onUpdateTaskStatus={onUpdateTaskStatus}
          onNavigateToLiveRoom={onNavigateToLiveRoom}
        />
      )}

      {isExportModalOpen && (
        <ExportModal
          project={targetProject}
          storyCount={epics.reduce((acc, e) => acc + e.features.reduce((fAcc, f) => fAcc + f.userStories.length, 0), 0)}
          activeTab={activeExportTab}
          onTabChange={setActiveExportTab}
          onClose={() => setIsExportModalOpen(false)}
          copied={copiedExportMsg}
          onCopy={handleCopyExportText}
        />
      )}
    </div>
  );
};
