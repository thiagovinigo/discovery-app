import type {
  AutomationDiscoveryData,
  DiscoveryChecklistItem,
  DiscoveryPremises,
  DiscoveryProject
} from '../../types/discovery';
import { DEFAULT_INTERVIEW_CHECKLIST } from './data';

// =============================================================================================
// 4. Inicialização e Premissas (Capa)
// =============================================================================================

export function createDefaultPremises(projectName = ''): DiscoveryPremises {
  return {
    clientName: projectName.trim(),
    discoveryPeriod: '',
    consultant: '',
    loadedHourlyCost: 45,
    hourlyCostSource: 'Padrão R$ 45/h — ajustar com RH ou controladoria',
    weightImpact: 0.40,
    weightDataReadiness: 0.20,
    weightEffort: 0.25,
    weightRisk: 0.15,
    highImpactCutoff: 4,
    lowEffortCutoff: 2
  };
}

export function createDefaultChecklist(): DiscoveryChecklistItem[] {
  return DEFAULT_INTERVIEW_CHECKLIST.map(item => ({
    ...item,
    owner: '',
    status: 'Pendente',
    notes: ''
  }));
}

export function initAutomationDiscovery(projectName = ''): AutomationDiscoveryData {
  return {
    premises: createDefaultPremises(projectName),
    checklist: createDefaultChecklist(),
    areas: [],
    scriptAnswersByArea: {},
    processes: [],
    systems: [],
    opportunities: [],
    updatedAt: new Date().toISOString()
  };
}

export function ensureAutomationDiscovery(project: DiscoveryProject): AutomationDiscoveryData {
  if (!project.automationDiscovery) {
    return initAutomationDiscovery(project.name);
  }
  const current = project.automationDiscovery;
  return {
    premises: {
      ...createDefaultPremises(project.name),
      ...current.premises
    },
    checklist:
      Array.isArray(current.checklist) && current.checklist.length === 17
        ? current.checklist
        : createDefaultChecklist(),
    areas: Array.isArray(current.areas) ? current.areas : [],
    scriptAnswersByArea: current.scriptAnswersByArea ?? {},
    processes: Array.isArray(current.processes) ? current.processes : [],
    systems: Array.isArray(current.systems) ? current.systems : [],
    opportunities: Array.isArray(current.opportunities) ? current.opportunities : [],
    updatedAt: current.updatedAt || new Date().toISOString()
  };
}

export function validatePremisesWeights(premises: DiscoveryPremises): {
  sum: number;
  isValid: boolean;
  message: string;
} {
  const sum = Math.round(
    (premises.weightImpact + premises.weightDataReadiness + premises.weightEffort + premises.weightRisk) * 100
  ) / 100;
  const isValid = Math.abs(sum - 1) < 0.001;
  return {
    sum,
    isValid,
    message: isValid ? 'OK (soma 100%)' : `Ajustar pesos: soma atual ${(sum * 100).toFixed(0)}% (deve somar 100%)`
  };
}
