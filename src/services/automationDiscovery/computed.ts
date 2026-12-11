import type {
  AutomationDiscoveryData,
  AutomationOpportunity,
  DiscoveryPremises,
  OpportunityQuadrant,
  ProcessSheet
} from '../../types/discovery';
import { PROCESS_SHEET_22_QUESTIONS } from './data';

// =============================================================================================
// 6. Cálculos do Inventário de Processos e das Oportunidades (Fórmulas idênticas à Planilha)
// =============================================================================================

export interface ComputedProcessInventoryRow {
  process: ProcessSheet;
  answeredCount: number;
  hasFourGoldenNumbers: boolean;
  headerBadge: string; // ex: '21 de 22 respondidas · 4 números ok' ou '10 de 22 respondidas · faltam números'
  description: string; // Gatilho → Etapas → Entrega final
  hoursPerMonth: number; // (volume * standardMinutes) / 60
  effectiveHourlyCost: number; // customHourlyCost ?? premises.loadedHourlyCost
  monthlyCost: number; // hoursPerMonth * effectiveHourlyCost
  exceptionBottleneckPeak: string;
  hoursPerPersonPerMonth: number;
  exceedsMonthlyWorkdayLimit: boolean; // > 176h por pessoa/mês
}

export function computeProcessInventoryRow(
  process: ProcessSheet,
  premises: DiscoveryPremises
): ComputedProcessInventoryRow {
  let answeredCount = 0;
  for (const q of PROCESS_SHEET_22_QUESTIONS) {
    const val = process[q.field];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      answeredCount++;
    }
  }

  const hasVolume = typeof process.monthlyVolume === 'number' && process.monthlyVolume > 0;
  const hasMinutes = typeof process.standardMinutes === 'number' && process.standardMinutes > 0;
  const hasPeople = typeof process.peopleInvolved === 'number' && process.peopleInvolved > 0;
  const hasExceptionRate = typeof process.exceptionRate === 'number' && process.exceptionRate >= 0;

  const hasFourGoldenNumbers = hasVolume && hasMinutes && hasPeople && hasExceptionRate;
  const headerBadge = `${answeredCount} de 22 respondidas · ${
    hasFourGoldenNumbers ? '4 números ok' : 'faltam números'
  }`;

  const descParts = [process.trigger, process.mainSteps, process.finalDeliverable]
    .map(s => s?.trim())
    .filter(Boolean);
  const description = descParts.join(' → ');

  // Regra conservadora do Guia do Consultor: Horas/mês usa apenas o tempo do caso padrão (Q8 * Q9 / 60)
  const hoursPerMonth =
    hasVolume && hasMinutes ? ((process.monthlyVolume as number) * (process.standardMinutes as number)) / 60 : 0;

  const effectiveHourlyCost =
    typeof process.customHourlyCost === 'number' && process.customHourlyCost > 0
      ? process.customHourlyCost
      : premises.loadedHourlyCost;

  const monthlyCost = hoursPerMonth * effectiveHourlyCost;

  const excParts: string[] = [];
  if (typeof process.exceptionMinutes === 'number' && process.exceptionMinutes > 0) {
    excParts.push(`Exceção: ${process.exceptionMinutes} min`);
  }
  if (process.bottlenecks?.trim()) {
    excParts.push(`Gargalo: ${process.bottlenecks.trim()}`);
  }
  if (process.seasonality?.trim()) {
    excParts.push(`Pico: ${process.seasonality.trim()}`);
  }
  const exceptionBottleneckPeak = excParts.join(' | ');

  const hoursPerPersonPerMonth =
    hasPeople && (process.peopleInvolved as number) > 0 ? hoursPerMonth / (process.peopleInvolved as number) : 0;

  const exceedsMonthlyWorkdayLimit = hoursPerPersonPerMonth > 176;

  return {
    process,
    answeredCount,
    hasFourGoldenNumbers,
    headerBadge,
    description,
    hoursPerMonth,
    effectiveHourlyCost,
    monthlyCost,
    exceptionBottleneckPeak,
    hoursPerPersonPerMonth,
    exceedsMonthlyWorkdayLimit
  };
}

export interface ComputedOpportunityRow {
  opportunity: AutomationOpportunity;
  linkedProcess?: ProcessSheet;
  area: string;
  processName: string;
  currentHoursPerMonth: number;
  releasedHoursPerMonth: number;
  estimatedMonthlyGain: number;
  estimatedAnnualGain: number;
  score: number | null;
  quadrant: OpportunityQuadrant | null;
  ranking: number | null;
  exceeds80PercentWarning: boolean;
}

export function classifyQuadrant(
  impact: number | undefined,
  effort: number | undefined,
  premises: DiscoveryPremises
): OpportunityQuadrant | null {
  if (typeof impact !== 'number' || typeof effort !== 'number') return null;
  if (impact >= premises.highImpactCutoff && effort <= premises.lowEffortCutoff) {
    return 'Quick win';
  }
  if (impact >= premises.highImpactCutoff && effort > premises.lowEffortCutoff) {
    return 'Projeto estratégico';
  }
  if (impact < premises.highImpactCutoff && effort <= premises.lowEffortCutoff) {
    return 'Melhoria incremental';
  }
  return 'Rever / backlog';
}

export function computeOpportunityScore(
  opp: AutomationOpportunity,
  premises: DiscoveryPremises
): number | null {
  if (
    typeof opp.impact !== 'number' ||
    typeof opp.effort !== 'number' ||
    typeof opp.risk !== 'number' ||
    typeof opp.dataReadiness !== 'number'
  ) {
    return null;
  }
  const raw =
    opp.impact * premises.weightImpact +
    opp.dataReadiness * premises.weightDataReadiness +
    (6 - opp.effort) * premises.weightEffort +
    (6 - opp.risk) * premises.weightRisk;
  return Math.round(raw * 100) / 100;
}

export function computeOpportunitiesTable(
  data: AutomationDiscoveryData
): ComputedOpportunityRow[] {
  const processMap = new Map<string, ComputedProcessInventoryRow>();
  for (const p of data.processes) {
    processMap.set(p.id, computeProcessInventoryRow(p, data.premises));
  }

  const rows: ComputedOpportunityRow[] = data.opportunities.map(opp => {
    const procRow = processMap.get(opp.processId);
    const currentHoursPerMonth = procRow ? procRow.hoursPerMonth : 0;
    const processMonthlyCost = procRow ? procRow.monthlyCost : 0;
    const fraction = Math.max(0, Math.min(1, opp.automatizableFraction || 0));
    const releasedHoursPerMonth = currentHoursPerMonth * fraction;
    const estimatedMonthlyGain = processMonthlyCost * fraction;
    const estimatedAnnualGain = estimatedMonthlyGain * 12;
    const score = computeOpportunityScore(opp, data.premises);
    const quadrant = classifyQuadrant(opp.impact, opp.effort, data.premises);

    return {
      opportunity: opp,
      linkedProcess: procRow?.process,
      area: procRow?.process.area || '',
      processName: procRow?.process.name || '',
      currentHoursPerMonth,
      releasedHoursPerMonth,
      estimatedMonthlyGain,
      estimatedAnnualGain,
      score,
      quadrant,
      ranking: null,
      exceeds80PercentWarning: fraction > 0.8
    };
  });

  // Ranking: 1 = maior score entre oportunidades não descartadas com score válido; empate desempatado pela ordem na lista
  const activeScored = rows
    .map((r, index) => ({ r, index }))
    .filter(item => item.r.opportunity.status !== 'Descartada' && item.r.score !== null)
    .sort((a, b) => {
      const diff = (b.r.score as number) - (a.r.score as number);
      return diff !== 0 ? diff : a.index - b.index;
    });

  activeScored.forEach((item, rankIdx) => {
    item.r.ranking = rankIdx + 1;
  });

  return rows;
}
