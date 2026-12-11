import { newId } from '../ids';
import { plain } from '../knowledgeService';
import type {
  AutomationDiscoveryData,
  AutomationOpportunity,
  CandidateSolutionType,
  DiscoveryArea,
  DiscoveryChecklistItem,
  DiscoveryPremises,
  DiscoverySystem,
  ProcessSheet
} from '../../types/discovery';

// =============================================================================================
// 5. Operações de Mutação Imutável (Áreas, Roteiro, Processos, Sistemas, Oportunidades)
// =============================================================================================

export function updateDiscoveryPremises(
  data: AutomationDiscoveryData,
  patch: Partial<DiscoveryPremises>
): AutomationDiscoveryData {
  return {
    ...data,
    premises: { ...data.premises, ...patch },
    updatedAt: new Date().toISOString()
  };
}

export function updateChecklistItem(
  data: AutomationDiscoveryData,
  number: number,
  patch: Partial<Pick<DiscoveryChecklistItem, 'status' | 'owner' | 'notes'>>
): AutomationDiscoveryData {
  return {
    ...data,
    checklist: data.checklist.map(item => (item.number === number ? { ...item, ...patch } : item)),
    updatedAt: new Date().toISOString()
  };
}

export function addDiscoveryArea(
  data: AutomationDiscoveryData,
  partial: Partial<Omit<DiscoveryArea, 'id'>> & { name: string }
): AutomationDiscoveryData {
  const area: DiscoveryArea = {
    id: newId('area'),
    name: partial.name.trim(),
    managerName: partial.managerName?.trim() ?? '',
    role: partial.role?.trim() ?? '',
    executiveSponsor: partial.executiveSponsor?.trim() ?? '',
    interviewDate: partial.interviewDate?.trim() ?? '',
    status: partial.status ?? 'A agendar',
    headcount: partial.headcount ?? 0,
    location: partial.location?.trim() ?? '',
    mainKpis: partial.mainKpis?.trim() ?? '',
    yearGoals: partial.yearGoals?.trim() ?? '',
    mainSystems: partial.mainSystems?.trim() ?? '',
    currentAiUsage: partial.currentAiUsage?.trim() ?? '',
    digitalMaturity: partial.digitalMaturity ?? 2,
    declaredPain: partial.declaredPain?.trim() ?? '',
    followUpContacts: partial.followUpContacts?.trim() ?? '',
    notes: partial.notes?.trim() ?? ''
  };
  return {
    ...data,
    areas: [...data.areas, area],
    updatedAt: new Date().toISOString()
  };
}

export function updateDiscoveryArea(
  data: AutomationDiscoveryData,
  areaId: string,
  patch: Partial<Omit<DiscoveryArea, 'id'>>
): AutomationDiscoveryData {
  return {
    ...data,
    areas: data.areas.map(a => (a.id === areaId ? { ...a, ...patch } : a)),
    updatedAt: new Date().toISOString()
  };
}

export function removeDiscoveryArea(data: AutomationDiscoveryData, areaId: string): AutomationDiscoveryData {
  const nextAnswers = { ...data.scriptAnswersByArea };
  delete nextAnswers[areaId];
  return {
    ...data,
    areas: data.areas.filter(a => a.id !== areaId),
    scriptAnswersByArea: nextAnswers,
    updatedAt: new Date().toISOString()
  };
}

export function saveAreaScriptAnswer(
  data: AutomationDiscoveryData,
  areaId: string,
  questionNumber: string,
  notes: string
): AutomationDiscoveryData {
  const prevAreaAnswers = data.scriptAnswersByArea[areaId] ?? {};
  return {
    ...data,
    scriptAnswersByArea: {
      ...data.scriptAnswersByArea,
      [areaId]: {
        ...prevAreaAnswers,
        [questionNumber]: notes
      }
    },
    updatedAt: new Date().toISOString()
  };
}

export function nextProcessId(processes: ProcessSheet[]): string {
  const used = new Set(processes.map(p => p.id));
  for (let i = 1; i <= 999; i++) {
    const candidate = `P-${String(i).padStart(2, '0')}`;
    if (!used.has(candidate)) return candidate;
  }
  return `P-${processes.length + 1}`;
}

export function nextOpportunityId(opportunities: AutomationOpportunity[]): string {
  const used = new Set(opportunities.map(o => o.id));
  for (let i = 1; i <= 999; i++) {
    const candidate = `O-${String(i).padStart(2, '0')}`;
    if (!used.has(candidate)) return candidate;
  }
  return `O-${opportunities.length + 1}`;
}

/**
 * Heurística do Guia do Consultor (pergunta Q22 da ficha de processo):
 * - Dados estruturados ('Sim') + regra clara ('Sim') -> 'Automação n8n'
 * - PDF, imagem, áudio, WhatsApp ou texto livre, ou julgamento parcial -> 'Agente de IA'
 * - Dúvidas repetidas que chegam ao time -> 'Assistente Claude'
 * - Decisão tomada sem dado ou dado atrasado -> 'Analytics / BI'
 * - Processo quebrado, sem dono ou sem regra ('Não' e sem dono) -> 'Redesenho de processo'
 */
export function suggestSolutionTypeForProcess(process: Partial<ProcessSheet>): CandidateSolutionType {
  const combined = plain(
    `${process.name ?? ''} ${process.trigger ?? ''} ${process.mainSteps ?? ''} ${process.dataInputFormat ?? ''} ${process.bottlenecks ?? ''} ${process.literalPainQuote ?? ''}`
  );
  if (
    process.structuredData === 'Não' &&
    process.documentedRules === 'Não' &&
    !(process.ownerRole ?? '').trim()
  ) {
    return 'Redesenho de processo';
  }
  if (/\b(duvida|pergunta|consulta|politica|procedimento|atendimento interno)\b/.test(combined)) {
    return 'Assistente Claude';
  }
  if (/\b(relatorio|dashboard|indicador|kpi|bi|decisao no escuro|fechamento|consolidar planilha)\b/.test(combined) && process.structuredData === 'Sim' && process.documentedRules !== 'Sim') {
    return 'Analytics / BI';
  }
  if (process.structuredData === 'Sim' && process.documentedRules === 'Sim') {
    return 'Automação n8n';
  }
  if (
    /\b(pdf|foto|imagem|audio|whatsapp|texto livre|nota fiscal|xml|e-mail|email|laudo|contrato)\b/.test(combined) ||
    process.structuredData === 'Não' ||
    process.structuredData === 'Parcial' ||
    process.documentedRules === 'Parcial'
  ) {
    return 'Agente de IA';
  }
  if (process.documentedRules === 'Não') {
    return 'Redesenho de processo';
  }
  return 'Automação n8n';
}

export function addProcessSheet(
  data: AutomationDiscoveryData,
  partial: Partial<Omit<ProcessSheet, 'id'>> = {}
): AutomationDiscoveryData {
  const id = nextProcessId(data.processes);
  const sheet: ProcessSheet = {
    id,
    area: partial.area?.trim() ?? (data.areas[0]?.name ?? ''),
    name: partial.name?.trim() ?? '',
    trigger: partial.trigger?.trim() ?? '',
    mainSteps: partial.mainSteps?.trim() ?? '',
    finalDeliverable: partial.finalDeliverable?.trim() ?? '',
    ownerRole: partial.ownerRole?.trim() ?? '',
    frequency: partial.frequency ?? 'Diária',
    monthlyVolume: partial.monthlyVolume,
    standardMinutes: partial.standardMinutes,
    peopleInvolved: partial.peopleInvolved,
    exceptionRate: partial.exceptionRate,
    exceptionMinutes: partial.exceptionMinutes,
    systemsUsed: partial.systemsUsed?.trim() ?? '',
    dataInputFormat: partial.dataInputFormat?.trim() ?? '',
    structuredData: partial.structuredData ?? 'Parcial',
    documentedRules: partial.documentedRules ?? 'Parcial',
    bottlenecks: partial.bottlenecks?.trim() ?? '',
    errorImpact: partial.errorImpact?.trim() ?? '',
    literalPainQuote: partial.literalPainQuote?.trim() ?? '',
    seasonality: partial.seasonality?.trim() ?? '',
    customHourlyCost: partial.customHourlyCost,
    candidateSolution: partial.candidateSolution ?? suggestSolutionTypeForProcess(partial)
  };
  return {
    ...data,
    processes: [...data.processes, sheet],
    updatedAt: new Date().toISOString()
  };
}

export function updateProcessSheet(
  data: AutomationDiscoveryData,
  processId: string,
  patch: Partial<Omit<ProcessSheet, 'id'>>
): AutomationDiscoveryData {
  return {
    ...data,
    processes: data.processes.map(p => (p.id === processId ? { ...p, ...patch } : p)),
    updatedAt: new Date().toISOString()
  };
}

export function removeProcessSheet(data: AutomationDiscoveryData, processId: string): AutomationDiscoveryData {
  return {
    ...data,
    processes: data.processes.filter(p => p.id !== processId),
    updatedAt: new Date().toISOString()
  };
}

export function addDiscoverySystem(
  data: AutomationDiscoveryData,
  partial: Partial<Omit<DiscoverySystem, 'id'>> & { name: string }
): AutomationDiscoveryData {
  const system: DiscoverySystem = {
    id: newId('sys'),
    name: partial.name.trim(),
    type: partial.type ?? 'ERP',
    areasUsing: partial.areasUsing?.trim() ?? '',
    purpose: partial.purpose?.trim() ?? '',
    technicalOwner: partial.technicalOwner?.trim() ?? '',
    hasApi: partial.hasApi ?? 'Não sei',
    dataQuality: partial.dataQuality ?? 3,
    hasPersonalDataLgpd: partial.hasPersonalDataLgpd ?? 'Não',
    securityRestrictions: partial.securityRestrictions?.trim() ?? '',
    notes: partial.notes?.trim() ?? ''
  };
  return {
    ...data,
    systems: [...data.systems, system],
    updatedAt: new Date().toISOString()
  };
}

export function updateDiscoverySystem(
  data: AutomationDiscoveryData,
  systemId: string,
  patch: Partial<Omit<DiscoverySystem, 'id'>>
): AutomationDiscoveryData {
  return {
    ...data,
    systems: data.systems.map(s => (s.id === systemId ? { ...s, ...patch } : s)),
    updatedAt: new Date().toISOString()
  };
}

export function removeDiscoverySystem(data: AutomationDiscoveryData, systemId: string): AutomationDiscoveryData {
  return {
    ...data,
    systems: data.systems.filter(s => s.id !== systemId),
    updatedAt: new Date().toISOString()
  };
}

export function addAutomationOpportunity(
  data: AutomationDiscoveryData,
  partial: Partial<Omit<AutomationOpportunity, 'id'>> & { title: string; processId: string }
): AutomationDiscoveryData {
  const id = nextOpportunityId(data.opportunities);
  const linkedProcess = data.processes.find(p => p.id === partial.processId);
  const opp: AutomationOpportunity = {
    id,
    title: partial.title.trim(),
    processId: partial.processId,
    solutionType: partial.solutionType ?? linkedProcess?.candidateSolution ?? 'Automação n8n',
    automatizableFraction: partial.automatizableFraction ?? 0.6,
    otherGains: partial.otherGains?.trim() ?? '',
    impact: partial.impact,
    effort: partial.effort,
    risk: partial.risk,
    dataReadiness: partial.dataReadiness,
    roadmapWave: partial.roadmapWave ?? '0–30 dias',
    ownerSponsor: partial.ownerSponsor?.trim() ?? '',
    nextStep: partial.nextStep?.trim() ?? '',
    status: partial.status ?? 'Mapeada'
  };
  return {
    ...data,
    opportunities: [...data.opportunities, opp],
    updatedAt: new Date().toISOString()
  };
}

export function updateAutomationOpportunity(
  data: AutomationDiscoveryData,
  opportunityId: string,
  patch: Partial<Omit<AutomationOpportunity, 'id'>>
): AutomationDiscoveryData {
  return {
    ...data,
    opportunities: data.opportunities.map(o => (o.id === opportunityId ? { ...o, ...patch } : o)),
    updatedAt: new Date().toISOString()
  };
}

export function removeAutomationOpportunity(
  data: AutomationDiscoveryData,
  opportunityId: string
): AutomationDiscoveryData {
  return {
    ...data,
    opportunities: data.opportunities.filter(o => o.id !== opportunityId),
    updatedAt: new Date().toISOString()
  };
}
