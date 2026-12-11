import { plain } from '../knowledgeService';
import type {
  AutomationDiscoveryData,
  CandidateSolutionType,
  OpportunityQuadrant,
  RoadmapWave
} from '../../types/discovery';
import {
  computeOpportunitiesTable,
  computeProcessInventoryRow,
  type ComputedOpportunityRow
} from './computed';

// =============================================================================================
// 7. Priorização (Matriz Impacto × Esforço, Top 10) & Resumo Executivo do Discovery
// =============================================================================================

export interface QuadrantSummary {
  quadrant: OpportunityQuadrant;
  meaning: string;
  count: number;
  annualGain: number;
}

export interface AreaSummaryRow {
  area: string;
  status: string;
  mappedProcessesCount: number;
  currentHoursPerMonth: number;
  opportunitiesCount: number;
  releasedHoursPerMonth: number;
  estimatedAnnualGain: number;
}

export interface WaveSummaryRow {
  wave: RoadmapWave;
  opportunitiesCount: number;
  releasedHoursPerMonth: number;
  estimatedAnnualGain: number;
}

export interface SolutionTypeSummaryRow {
  solutionType: CandidateSolutionType;
  opportunitiesCount: number;
  releasedHoursPerMonth: number;
  estimatedAnnualGain: number;
}

export interface DuplicateProcessAllocationWarning {
  processId: string;
  processName: string;
  totalFraction: number;
  opportunityIds: string[];
}

export interface DiscoverySummaryReport {
  scopedAreasCount: number;
  interviewedAreasCount: number; // Realizada ou Consolidada
  mappedProcessesCount: number;
  totalMappedHoursPerMonth: number;
  totalMonthlyProcessCost: number;
  activeOpportunitiesCount: number;
  totalReleasedHoursPerMonth: number;
  totalEstimatedMonthlyGain: number;
  totalEstimatedAnnualGain: number;
  equivalentFteReleased: number; // totalReleasedHoursPerMonth / 176
  quickWinsCount: number;
  quadrants: QuadrantSummary[];
  top10Opportunities: ComputedOpportunityRow[];
  byArea: AreaSummaryRow[];
  byWave: WaveSummaryRow[];
  bySolutionType: SolutionTypeSummaryRow[];
  overAllocatedProcesses: DuplicateProcessAllocationWarning[];
}

export function computeDiscoverySummary(data: AutomationDiscoveryData): DiscoverySummaryReport {
  const namedAreas = data.areas.filter(a => a.name.trim().length > 0);
  const namedProcesses = data.processes.filter(p => p.name.trim().length > 0);
  const inventoryRows = namedProcesses.map(p => computeProcessInventoryRow(p, data.premises));
  const oppRows = computeOpportunitiesTable(data);
  const activeOpps = oppRows.filter(
    r => r.opportunity.title.trim().length > 0 && r.opportunity.status !== 'Descartada'
  );

  const scopedAreasCount = namedAreas.length;
  const interviewedAreasCount = namedAreas.filter(
    a => a.status === 'Realizada' || a.status === 'Consolidada'
  ).length;
  const mappedProcessesCount = inventoryRows.length;
  const totalMappedHoursPerMonth = inventoryRows.reduce((acc, r) => acc + r.hoursPerMonth, 0);
  const totalMonthlyProcessCost = inventoryRows.reduce((acc, r) => acc + r.monthlyCost, 0);

  const activeOpportunitiesCount = activeOpps.length;
  const totalReleasedHoursPerMonth = activeOpps.reduce((acc, r) => acc + r.releasedHoursPerMonth, 0);
  const totalEstimatedMonthlyGain = activeOpps.reduce((acc, r) => acc + r.estimatedMonthlyGain, 0);
  const totalEstimatedAnnualGain = activeOpps.reduce((acc, r) => acc + r.estimatedAnnualGain, 0);
  const equivalentFteReleased = totalReleasedHoursPerMonth / 176;

  const quadrantDefs: { quadrant: OpportunityQuadrant; meaning: string }[] = [
    { quadrant: 'Quick win', meaning: 'Alto impacto e baixo esforço — priorizar nos primeiros 30 dias' },
    { quadrant: 'Projeto estratégico', meaning: 'Alto impacto e alto esforço — planejar para 31–90 dias' },
    { quadrant: 'Melhoria incremental', meaning: 'Baixo impacto e baixo esforço — fazer se sobrar capacidade' },
    { quadrant: 'Rever / backlog', meaning: 'Baixo impacto e alto esforço — evitar agora' }
  ];

  const quadrants: QuadrantSummary[] = quadrantDefs.map(def => {
    const matches = activeOpps.filter(r => r.quadrant === def.quadrant);
    return {
      quadrant: def.quadrant,
      meaning: def.meaning,
      count: matches.length,
      annualGain: matches.reduce((acc, r) => acc + r.estimatedAnnualGain, 0)
    };
  });

  const quickWinsCount = quadrants.find(q => q.quadrant === 'Quick win')?.count ?? 0;

  const top10Opportunities = [...activeOpps]
    .filter(r => r.ranking !== null)
    .sort((a, b) => (a.ranking as number) - (b.ranking as number))
    .slice(0, 10);

  // Resumo por área (inclui áreas cadastradas e áreas avulsas mencionadas em processos)
  const areaNames = Array.from(
    new Set([
      ...namedAreas.map(a => a.name.trim()),
      ...namedProcesses.map(p => p.area.trim()).filter(Boolean)
    ])
  );

  const byArea: AreaSummaryRow[] = areaNames.map(areaName => {
    const areaObj = namedAreas.find(a => plain(a.name) === plain(areaName));
    const procs = inventoryRows.filter(r => plain(r.process.area) === plain(areaName));
    const opps = activeOpps.filter(r => plain(r.area) === plain(areaName));
    return {
      area: areaName,
      status: areaObj?.status ?? 'A agendar',
      mappedProcessesCount: procs.length,
      currentHoursPerMonth: procs.reduce((acc, r) => acc + r.hoursPerMonth, 0),
      opportunitiesCount: opps.length,
      releasedHoursPerMonth: opps.reduce((acc, r) => acc + r.releasedHoursPerMonth, 0),
      estimatedAnnualGain: opps.reduce((acc, r) => acc + r.estimatedAnnualGain, 0)
    };
  });

  const waves: RoadmapWave[] = ['0–30 dias', '31–60 dias', '61–90 dias', 'Backlog'];
  const byWave: WaveSummaryRow[] = waves.map(wave => {
    const opps = activeOpps.filter(r => r.opportunity.roadmapWave === wave);
    return {
      wave,
      opportunitiesCount: opps.length,
      releasedHoursPerMonth: opps.reduce((acc, r) => acc + r.releasedHoursPerMonth, 0),
      estimatedAnnualGain: opps.reduce((acc, r) => acc + r.estimatedAnnualGain, 0)
    };
  });

  const solutionTypes: CandidateSolutionType[] = [
    'Automação n8n',
    'Agente de IA',
    'Assistente Claude',
    'Analytics / BI',
    'Redesenho de processo'
  ];
  const bySolutionType: SolutionTypeSummaryRow[] = solutionTypes.map(solutionType => {
    const opps = activeOpps.filter(r => r.opportunity.solutionType === solutionType);
    return {
      solutionType,
      opportunitiesCount: opps.length,
      releasedHoursPerMonth: opps.reduce((acc, r) => acc + r.releasedHoursPerMonth, 0),
      estimatedAnnualGain: opps.reduce((acc, r) => acc + r.estimatedAnnualGain, 0)
    };
  });

  // Checa se mais de uma oportunidade aponta para o mesmo processo somando > 100% de automação
  const allocByProc = new Map<string, { totalFraction: number; opportunityIds: string[] }>();
  for (const r of activeOpps) {
    if (!r.opportunity.processId) continue;
    const prev = allocByProc.get(r.opportunity.processId) ?? { totalFraction: 0, opportunityIds: [] };
    prev.totalFraction += r.opportunity.automatizableFraction || 0;
    prev.opportunityIds.push(r.opportunity.id);
    allocByProc.set(r.opportunity.processId, prev);
  }
  const overAllocatedProcesses: DuplicateProcessAllocationWarning[] = [];
  for (const [processId, info] of allocByProc.entries()) {
    if (info.totalFraction > 1.001) {
      const proc = namedProcesses.find(p => p.id === processId);
      overAllocatedProcesses.push({
        processId,
        processName: proc?.name || processId,
        totalFraction: info.totalFraction,
        opportunityIds: info.opportunityIds
      });
    }
  }

  return {
    scopedAreasCount,
    interviewedAreasCount,
    mappedProcessesCount,
    totalMappedHoursPerMonth,
    totalMonthlyProcessCost,
    activeOpportunitiesCount,
    totalReleasedHoursPerMonth,
    totalEstimatedMonthlyGain,
    totalEstimatedAnnualGain,
    equivalentFteReleased,
    quickWinsCount,
    quadrants,
    top10Opportunities,
    byArea,
    byWave,
    bySolutionType,
    overAllocatedProcesses
  };
}
