import React, { useMemo, useState } from 'react';
import {
  Bot,
  Building2,
  ClipboardCheck,
  Clock,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Sparkles,
  TrendingUp,
  Workflow
} from 'lucide-react';
import {
  computeDiscoverySummary,
  computeOpportunitiesTable,
  computeProcessInventoryRow,
  ensureAutomationDiscovery,
  evaluateReadoutQualityChecklist,
  exportProcessesInventoryToCsv,
  extractAutomationDiscoveryOffline,
  extractAutomationDiscoveryWithAI,
  generateExecutiveReadoutMarkdown,
  getAutomationDiscoveryAiCaller,
  proposeAutomationOpportunitiesToBacklog,
  updateAutomationOpportunity,
  validatePremisesWeights
} from '../services/automationDiscoveryService';
import { evaluateOpportunityWithJev, type JevOpportunityVerdict } from '../services/jevDecisionService';
import type { Proposal } from '../services/backlogProposals';
import type {
  AutomationDiscoveryData,
  ChecklistPhase,
  DiscoveryProject,
  MeetingSession,
  SystemCategory
} from '../types/discovery';
import { brl } from './AutomationDiscoveryView/shared';
import { CapaTab } from './AutomationDiscoveryView/CapaTab';
import { ChecklistTab } from './AutomationDiscoveryView/ChecklistTab';
import { AreasTab } from './AutomationDiscoveryView/AreasTab';
import { RoteiroTab } from './AutomationDiscoveryView/RoteiroTab';
import { ProcessosTab } from './AutomationDiscoveryView/ProcessosTab';
import { InventarioTab } from './AutomationDiscoveryView/InventarioTab';
import { SistemasTab } from './AutomationDiscoveryView/SistemasTab';
import { OportunidadesTab } from './AutomationDiscoveryView/OportunidadesTab';
import { ReadoutTab } from './AutomationDiscoveryView/ReadoutTab';

export type DiscoverySubTab =
  | 'capa'
  | 'checklist'
  | 'areas'
  | 'roteiro'
  | 'processos'
  | 'inventario'
  | 'sistemas'
  | 'oportunidades'
  | 'readout';

interface AutomationDiscoveryViewProps {
  project: DiscoveryProject;
  activeSession?: MeetingSession;
  onSaveAutomationDiscovery: (nextData: AutomationDiscoveryData) => void;
  onProposeToBacklog?: (proposals: Proposal[]) => void;
  onNotify?: (type: 'error' | 'info' | 'success', text: string) => void;
}

export const AutomationDiscoveryView: React.FC<AutomationDiscoveryViewProps> = ({
  project,
  activeSession,
  onSaveAutomationDiscovery,
  onProposeToBacklog,
  onNotify
}) => {
  const data = useMemo(() => ensureAutomationDiscovery(project), [project]);
  const summary = useMemo(() => computeDiscoverySummary(data), [data]);
  const inventoryRows = useMemo(
    () => data.processes.map(p => computeProcessInventoryRow(p, data.premises)),
    [data.processes, data.premises]
  );
  const opportunityRows = useMemo(() => computeOpportunitiesTable(data), [data]);
  const qualityChecklist = useMemo(() => evaluateReadoutQualityChecklist(data), [data]);
  const weightsValidation = useMemo(() => validatePremisesWeights(data.premises), [data.premises]);

  const [activeTab, setActiveTab] = useState<DiscoverySubTab>('capa');
  const [checklistPhaseFilter, setChecklistPhaseFilter] = useState<'Todas' | ChecklistPhase>('Todas');
  const [selectedAreaId, setSelectedAreaId] = useState<string>(() => data.areas[0]?.id ?? '');
  const [selectedProcessId, setSelectedProcessId] = useState<string>(() => data.processes[0]?.id ?? '');
  const [inventoryAreaFilter, setInventoryAreaFilter] = useState<string>('Todas');
  const [inventorySolutionFilter, setInventorySolutionFilter] = useState<string>('Todas');
  const [isExtractingFromSession, setIsExtractingFromSession] = useState(false);
  const [jevBusyId, setJevBusyId] = useState<string | null>(null);
  const [jevVerdicts, setJevVerdicts] = useState<Record<string, JevOpportunityVerdict>>({});

  // Formulários rápidos de adição
  const [newAreaName, setNewAreaName] = useState('');
  const [newAreaManager, setNewAreaManager] = useState('');
  const [newSystemName, setNewSystemName] = useState('');
  const [newSystemType, setNewSystemType] = useState<SystemCategory>('ERP');
  const [newOppTitle, setNewOppTitle] = useState('');
  const [newOppProcessId, setNewOppProcessId] = useState('');

  const effectiveSelectedAreaId =
    data.areas.find(a => a.id === selectedAreaId)?.id ?? data.areas[0]?.id ?? '';
  const effectiveSelectedProcess =
    data.processes.find(p => p.id === selectedProcessId) ?? data.processes[0] ?? null;

  const commit = (next: AutomationDiscoveryData) => {
    onSaveAutomationDiscovery(next);
  };

  const handleExtractFromTranscript = async () => {
    const targetSession = activeSession ?? project.sessions[0];
    if (!targetSession || targetSession.rawTranscript.length === 0) {
      onNotify?.('info', 'Selecione ou grave uma sessão com transcrição na Sala ao Vivo primeiro.');
      return;
    }

    setIsExtractingFromSession(true);
    try {
      const caller = getAutomationDiscoveryAiCaller();

      const res = caller
        ? await extractAutomationDiscoveryWithAI(data, targetSession, caller)
        : extractAutomationDiscoveryOffline(data, targetSession);

      commit(res.data);
      onNotify?.(
        'success',
        `Planilha preenchida (${res.source === 'ai' ? 'IA' : 'Regras locais'}): +${res.addedProcesses} processo(s), +${res.addedSystems} sistema(s), +${res.addedOpportunities} oportunidade(s).`
      );
    } finally {
      setIsExtractingFromSession(false);
    }
  };

  const handleDownloadReadoutMarkdown = () => {
    const md = generateExecutiveReadoutMarkdown(data);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `readout-executivo-${(data.premises.clientName || project.name).toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('success', 'Relatório Executivo de Readout (.md) exportado.');
  };

  const handleDownloadInventoryCsv = () => {
    const csv = exportProcessesInventoryToCsv(data);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventario-processos-${(data.premises.clientName || project.name).toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('success', 'Inventário de Processos (.csv para Excel) exportado.');
  };

  const handleSendOpportunitiesToBacklog = () => {
    const proposals = proposeAutomationOpportunitiesToBacklog(project, data);
    if (proposals.length === 0) {
      onNotify?.('info', 'Cadastre ao menos uma oportunidade ativa antes de enviar para o Backlog.');
      return;
    }
    onProposeToBacklog?.(proposals);
    onNotify?.('success', `${proposals.length} proposta(s) gerada(s) para revisão no Backlog!`);
  };

  const handleRunJevOnOpportunity = async (oppId: string) => {
    const opp = data.opportunities.find(o => o.id === oppId);
    if (!opp) return;
    const proc = data.processes.find(p => p.id === opp.processId);

    setJevBusyId(oppId);
    try {
      const caller = getAutomationDiscoveryAiCaller();

      const verdict = await evaluateOpportunityWithJev(
        opp,
        proc,
        data.premises.loadedHourlyCost,
        caller
      );
      setJevVerdicts(prev => ({ ...prev, [oppId]: verdict }));

      commit(
        updateAutomationOpportunity(data, oppId, {
          solutionType: verdict.solutionChoice.choice,
          impact: verdict.impactScore.score,
          effort: verdict.effortScore.score,
          risk: verdict.riskScore.score,
          dataReadiness: verdict.dataReadinessScore.score,
          roadmapWave: verdict.waveChoice.choice
        })
      );

      onNotify?.(
        'success',
        `Jev (${verdict.source === 'ai' ? 'IA' : 'System-One Local'} · ${Math.round(verdict.overallConfidence * 100)}% conf.): ${verdict.goVerdict.answer.toUpperCase()} — Onda ${verdict.waveChoice.choice}.`
      );
    } finally {
      setJevBusyId(null);
    }
  };

  const handleRunJevBatch = async () => {
    const activeOpps = data.opportunities.filter(o => o.status !== 'Descartada');
    if (activeOpps.length === 0) {
      onNotify?.('info', 'Nenhuma oportunidade ativa para decidir com Jev.');
      return;
    }

    setJevBusyId('batch');
    try {
      const caller = getAutomationDiscoveryAiCaller();

      let nextData = data;
      const nextVerdicts: Record<string, JevOpportunityVerdict> = { ...jevVerdicts };

      for (const opp of activeOpps) {
        const proc = nextData.processes.find(p => p.id === opp.processId);
        const verdict = await evaluateOpportunityWithJev(
          opp,
          proc,
          nextData.premises.loadedHourlyCost,
          caller
        );
        nextVerdicts[opp.id] = verdict;
        nextData = updateAutomationOpportunity(nextData, opp.id, {
          solutionType: verdict.solutionChoice.choice,
          impact: verdict.impactScore.score,
          effort: verdict.effortScore.score,
          risk: verdict.riskScore.score,
          dataReadiness: verdict.dataReadinessScore.score,
          roadmapWave: verdict.waveChoice.choice
        });
      }

      setJevVerdicts(nextVerdicts);
      commit(nextData);
      onNotify?.(
        'success',
        `Jev em lote concluído: ${activeOpps.length} oportunidade(s) calibrada(s) com notas, solução e onda!`
      );
    } finally {
      setJevBusyId(null);
    }
  };

  const subTabs: { id: DiscoverySubTab; label: string; badge?: string; icon: React.ReactNode }[] = [
    { id: 'capa', label: '1. Capa & Premissas', icon: <FileSpreadsheet size={15} /> },
    {
      id: 'checklist',
      label: '2. Checklist (17)',
      badge: `${data.checklist.filter(i => i.status === 'Feito').length}/17`,
      icon: <ClipboardCheck size={15} />
    },
    {
      id: 'areas',
      label: '3. Ficha da Área',
      badge: `${data.areas.length}`,
      icon: <Building2 size={15} />
    },
    { id: 'roteiro', label: '4. Roteiro 2h (40)', icon: <Clock size={15} /> },
    {
      id: 'processos',
      label: '5. Processos (22)',
      badge: `${data.processes.length}`,
      icon: <Workflow size={15} />
    },
    {
      id: 'inventario',
      label: '6. Inventário',
      badge: `${Math.round(summary.totalMappedHoursPerMonth)}h`,
      icon: <Layers size={15} />
    },
    {
      id: 'sistemas',
      label: '7. Sistemas & LGPD',
      badge: `${data.systems.length}`,
      icon: <Database size={15} />
    },
    {
      id: 'oportunidades',
      label: '8. Oportunidades',
      badge: `${summary.activeOpportunitiesCount}`,
      icon: <Bot size={15} />
    },
    {
      id: 'readout',
      label: '9. Priorização & Readout',
      badge: `${qualityChecklist.filter(c => c.passed).length}/12`,
      icon: <TrendingUp size={15} />
    }
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 text-slate-100">
      {/* Cabeçalho Principal + Botão de Preenchimento por Transcrição */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-semibold mb-2">
            <Sparkles size={13} />
            METODOLOGIA DISCOVERY DE IA E AUTOMAÇÃO (3 SEMANAS · 10 ABAS)
          </div>
          <h1 className="text-2xl font-bold text-white">
            Discovery de IA & Automação — {data.premises.clientName || project.name}
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Mapeie processos com os 4 números obrigatórios, avalie sistemas/LGPD, calcule capacidade liberada e gere o Readout Executivo de 90 dias.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExtractFromTranscript}
            disabled={isExtractingFromSession}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold transition"
          >
            <Sparkles size={15} />
            {isExtractingFromSession
              ? 'Extraindo da transcrição...'
              : 'Preencher da Transcrição (Sala ao Vivo)'}
          </button>
          <button
            type="button"
            onClick={handleDownloadInventoryCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            <Download size={14} />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadReadoutMarkdown}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition"
          >
            <FileText size={14} />
            Exportar Readout (.md)
          </button>
        </div>
      </div>

      {/* KPIs Rápidos no Topo */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Áreas (Realizadas / Escopo)</div>
          <div className="text-xl font-bold text-white mt-1">
            {summary.interviewedAreasCount} / {summary.scopedAreasCount}
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Processos Mapeados</div>
          <div className="text-xl font-bold text-white mt-1">
            {summary.mappedProcessesCount}{' '}
            <span className="text-xs font-normal text-slate-400">
              ({Math.round(summary.totalMappedHoursPerMonth)} h/mês)
            </span>
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Oportunidades Ativas</div>
          <div className="text-xl font-bold text-indigo-400 mt-1">
            {summary.activeOpportunitiesCount}{' '}
            <span className="text-xs font-normal text-emerald-400">
              ({summary.quickWinsCount} Quick Wins)
            </span>
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Capacidade Liberável</div>
          <div className="text-xl font-bold text-emerald-400 mt-1">
            {Math.round(summary.totalReleasedHoursPerMonth)} h/mês{' '}
            <span className="text-xs font-normal text-slate-400">
              ({summary.equivalentFteReleased.toFixed(1)} FTE)
            </span>
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Ganho Anual Estimado</div>
          <div className="text-xl font-bold text-amber-400 mt-1">
            {brl(summary.totalEstimatedAnnualGain)}
          </div>
        </div>
      </div>

      {/* Navegação das 9 Abas Operacionais */}
      <div className="flex flex-wrap gap-1.5 bg-slate-900/70 p-2 rounded-xl border border-slate-800">
        {subTabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] ${
                  activeTab === tab.id ? 'bg-indigo-800 text-indigo-100' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'capa' && (
        <CapaTab data={data} weightsValidation={weightsValidation} commit={commit} />
      )}
      {activeTab === 'checklist' && (
        <ChecklistTab data={data} checklistPhaseFilter={checklistPhaseFilter} setChecklistPhaseFilter={setChecklistPhaseFilter} commit={commit} />
      )}
      {activeTab === 'areas' && (
        <AreasTab data={data} setSelectedAreaId={setSelectedAreaId} newAreaName={newAreaName} setNewAreaName={setNewAreaName} newAreaManager={newAreaManager} setNewAreaManager={setNewAreaManager} commit={commit} />
      )}
      {activeTab === 'roteiro' && (
        <RoteiroTab data={data} effectiveSelectedAreaId={effectiveSelectedAreaId} setSelectedAreaId={setSelectedAreaId} commit={commit} />
      )}
      {activeTab === 'processos' && (
        <ProcessosTab data={data} effectiveSelectedProcess={effectiveSelectedProcess} setSelectedProcessId={setSelectedProcessId} onNotify={onNotify} commit={commit} />
      )}
      {activeTab === 'inventario' && (
        <InventarioTab data={data} inventoryRows={inventoryRows} inventoryAreaFilter={inventoryAreaFilter} setInventoryAreaFilter={setInventoryAreaFilter} inventorySolutionFilter={inventorySolutionFilter} setInventorySolutionFilter={setInventorySolutionFilter} />
      )}
      {activeTab === 'sistemas' && (
        <SistemasTab data={data} newSystemName={newSystemName} setNewSystemName={setNewSystemName} newSystemType={newSystemType} setNewSystemType={setNewSystemType} commit={commit} />
      )}
      {activeTab === 'oportunidades' && (
        <OportunidadesTab data={data} opportunityRows={opportunityRows} jevBusyId={jevBusyId} jevVerdicts={jevVerdicts} newOppTitle={newOppTitle} setNewOppTitle={setNewOppTitle} newOppProcessId={newOppProcessId} setNewOppProcessId={setNewOppProcessId} onNotify={onNotify} handleRunJevOnOpportunity={handleRunJevOnOpportunity} handleRunJevBatch={handleRunJevBatch} commit={commit} />
      )}
      {activeTab === 'readout' && (
        <ReadoutTab summary={summary} qualityChecklist={qualityChecklist} handleSendOpportunitiesToBacklog={handleSendOpportunitiesToBacklog} />
      )}
    </div>
  );
};
