import React, { useState } from 'react';
import { githubCrawlerService, CrawlerLogEntry } from '../services/githubCrawlerService';
import { runStudioAgent } from '../services/studioAgentService';
import type { StudioAgentId, StudioAgentResult } from '../services/studioAgentService';
import { AgentDirectory } from './AgentStudioView/AgentDirectory';
import { CrawlerPanel } from './AgentStudioView/CrawlerPanel';
import { CoachPanel } from './AgentStudioView/CoachPanel';
import { SynthesizerPanel } from './AgentStudioView/SynthesizerPanel';
import { MovedFlows } from './AgentStudioView/MovedFlows';
import type { AgentStudioTab } from './AgentStudioView/AgentDirectory';
export type { AgentStudioTab } from './AgentStudioView/AgentDirectory';
import {
  Bot
} from 'lucide-react';

interface AgentStudioViewProps {
  onNewPracticesAdded?: (count: number) => void;
  onNavigateToKnowledgeHub?: () => void;
  onNavigateToRefine?: () => void;
  onNavigateToBacklog?: () => void;
  onNavigateToDocumentation?: () => void;
}

export const AgentStudioView: React.FC<AgentStudioViewProps> = ({
  onNewPracticesAdded,
  onNavigateToKnowledgeHub,
  onNavigateToRefine,
  onNavigateToBacklog,
  onNavigateToDocumentation
}) => {
  const [activeAgentTab, setActiveAgentTab] = useState<AgentStudioTab>('crawler');

  // Agent 1 State: GitHub Crawler & Material Git
  const [repoUrl, setRepoUrl] = useState('https://github.com/thiagovinigo/agile-coach-ai.git');
  const [isCrawling, setIsCrawling] = useState(false);
  const [crawlerLogs, setCrawlerLogs] = useState<CrawlerLogEntry[]>([]);
  const [crawlComplete, setCrawlComplete] = useState(false);
  const [crawledStats, setCrawledStats] = useState<{ files: number; practices: number } | null>(null);

  // Agent 2 State: Discovery Synthesizer
  const [rawNotes, setRawNotes] = useState(
    'Entrevistamos 3 analistas financeiros e 2 lojistas sobre o processo de liquidação mensal.\n' +
    'Eles relatam que gastam 4 dias no Excel batendo extratos com o sistema bancário legado.\n' +
    'Quando há divergência de centavos, o lote inteiro de 200 lojistas é bloqueado, gerando ligações furiosas para o suporte.\n' +
    'Eles gostariam de aprovação automática para divergências irrelevantes e relatórios em tempo real sem depender de TI.'
  );
  const [synthesizedDiscovery, setSynthesizedDiscovery] = useState<string | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  // Agent 3 State: Agile Coach Prescriber
  const [teamProblem, setTeamProblem] = useState('Nossos 6 squads de produto têm muitas dependências entre si e a entrega do trimestre sempre atrasa por causa de integrações não alinhadas.');
  const [coachPrescription, setCoachPrescription] = useState<string | null>(null);
  const [isPrescribing, setIsPrescribing] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [resultSource, setResultSource] = useState<Partial<Record<StudioAgentId, StudioAgentResult['source']>>>({});

  const handleCopyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Roda um agente e guarda a origem do resultado, para avisar quando for só um exemplo
  const runAgent = async (
    id: StudioAgentId,
    input: string,
    setBusy: (busy: boolean) => void,
    setResult: (text: string) => void
  ) => {
    setBusy(true);
    const result = await runStudioAgent(id, input);
    setResult(result.text);
    setResultSource(prev => ({ ...prev, [id]: result.source }));
    setBusy(false);
  };

  const handleRunCrawler = async () => {
    setIsCrawling(true);
    setCrawlerLogs([]);
    setCrawlComplete(false);

    try {
      const result = await githubCrawlerService.crawlRepository(repoUrl, (log) => {
        setCrawlerLogs(prev => [...prev, log]);
      });

      setCrawledStats({ files: result.filesScanned, practices: result.practicesExtracted });
      setCrawlComplete(true);
      if (onNewPracticesAdded) {
        onNewPracticesAdded(result.practicesExtracted);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsCrawling(false);
    }
  };

  const handleRunCoach = () => runAgent('coach', teamProblem, setIsPrescribing, setCoachPrescription);

  const handleRunSynthesizer = () => runAgent('synthesizer', rawNotes, setIsSynthesizing, setSynthesizedDiscovery);

  return (
    <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', height: '100%', minHeight: '600px' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #10b981, #06b6d4, #6366f1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 20px rgba(16, 185, 129, 0.4)'
          }}>
            <Bot size={24} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Central de Agentes Especialistas de IA & Material Git</h2>
              <span className="badge badge-emerald">3 Agentes Ativos</span>
              <span className="badge badge-purple" style={{ fontSize: '0.7rem' }}>Etapa 5 de 5 da Jornada</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Acesso unificado aos agentes autônomos para ler repositórios Git, sintetizar discovery e prescrever métodos ágeis
            </p>
          </div>
        </div>
      </div>

      {/* Visual Directory: 3 Agentes e Material Git */}
      <AgentDirectory activeTab={activeAgentTab} onSelectTab={setActiveAgentTab} />

      {/* Fluxos que mudaram de lugar (E6.2): SPIDR, Jira e SPEC.md vivem cada um numa só tela */}
      <MovedFlows
        onNavigateToRefine={onNavigateToRefine}
        onNavigateToBacklog={onNavigateToBacklog}
        onNavigateToDocumentation={onNavigateToDocumentation}
      />

      {/* Main Tab Area */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {/* AGENT 1: GITHUB CRAWLER */}
        {activeAgentTab === 'crawler' && (
          <CrawlerPanel
            repoUrl={repoUrl}
            onRepoUrlChange={setRepoUrl}
            isCrawling={isCrawling}
            crawlerLogs={crawlerLogs}
            crawlComplete={crawlComplete}
            crawledStats={crawledStats}
            onRunCrawler={handleRunCrawler}
            onNavigateToKnowledgeHub={onNavigateToKnowledgeHub}
          />
        )}

        {/* AGENT 2: AGILE COACH PRESCRIBER */}
        {activeAgentTab === 'coach' && (
          <CoachPanel
            teamProblem={teamProblem}
            onTeamProblemChange={setTeamProblem}
            isPrescribing={isPrescribing}
            prescription={coachPrescription}
            isExampleResult={resultSource.coach === 'template'}
            copiedKey={copiedKey}
            onCopyText={handleCopyText}
            onRunCoach={handleRunCoach}
          />
        )}

        {/* AGENT 3: DISCOVERY SYNTHESIZER */}
        {activeAgentTab === 'synthesizer' && (
          <SynthesizerPanel
            rawNotes={rawNotes}
            onRawNotesChange={setRawNotes}
            isSynthesizing={isSynthesizing}
            result={synthesizedDiscovery}
            isExampleResult={resultSource.synthesizer === 'template'}
            copiedKey={copiedKey}
            onCopyText={handleCopyText}
            onRunSynthesizer={handleRunSynthesizer}
          />
        )}
      </div>
    </div>
  );
};
