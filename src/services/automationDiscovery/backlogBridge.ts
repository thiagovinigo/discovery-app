import { newId } from '../ids';
import { planBacklogProposals, type Proposal } from '../backlogProposals';
import type {
  AutomationDiscoveryData,
  DiscoveryProject,
  Epic,
  Feature,
  RoadmapWave,
  UserStory
} from '../../types/discovery';
import { computeOpportunitiesTable } from './computed';
import { brl } from './format';

// =============================================================================================
// 11. Ponte com o Backlog (Transforma Oportunidades Priorizadas em Propostas E8.4)
// =============================================================================================

export function proposeAutomationOpportunitiesToBacklog(
  project: DiscoveryProject,
  data: AutomationDiscoveryData
): Proposal[] {
  const rows = computeOpportunitiesTable(data).filter(
    r => r.opportunity.title.trim().length > 0 && r.opportunity.status !== 'Descartada'
  );
  if (rows.length === 0) return [];

  const storiesByWave = new Map<RoadmapWave, UserStory[]>();
  for (const r of rows) {
    const wave = r.opportunity.roadmapWave;
    const list = storiesByWave.get(wave) ?? [];
    list.push({
      id: newId('us'),
      featureId: '',
      title: `${r.opportunity.id} — ${r.opportunity.title}`,
      asA: r.linkedProcess?.ownerRole || `Gestor de ${r.area || 'Operações'}`,
      iWantTo: `implementar ${r.opportunity.solutionType} no processo "${r.processName || r.opportunity.processId}"`,
      soThat: `liberemos ${Math.round(r.releasedHoursPerMonth)} h/mês (${brl(r.estimatedAnnualGain)}/ano) com controle humano`,
      storyPoints: r.opportunity.effort ? Math.max(1, r.opportunity.effort * 2) : 5,
      acceptanceCriteria: [
        {
          id: newId('ac'),
          scenario: `Automação de ${Math.round(r.opportunity.automatizableFraction * 100)}% do processo ${r.opportunity.processId}`,
          given: `que o processo "${r.processName || r.opportunity.processId}" consome ${Math.round(r.currentHoursPerMonth)} h/mês`,
          when: `a solução (${r.opportunity.solutionType}) processar os casos padrão`,
          then: `as exceções são encaminhadas para revisão humana (${r.opportunity.ownerSponsor || 'responsável da área'})`
        }
      ],
      tasks: [
        {
          id: newId('tsk'),
          title: r.opportunity.nextStep || `Configurar fluxo e integração para ${r.opportunity.id}`,
          type: 'backend',
          status: 'todo'
        }
      ]
    });
    storiesByWave.set(wave, list);
  }

  const features: Feature[] = [];
  for (const [wave, stories] of storiesByWave.entries()) {
    const featureId = newId('feat');
    features.push({
      id: featureId,
      epicId: '',
      title: `Onda Roadmap ${wave} — IA & Automação`,
      description: `Entregas priorizadas para a janela de ${wave} no Discovery de IA e Automação.`,
      valueProposition: `Liberar horas operacionais e reduzir retrabalho na onda ${wave}.`,
      effort: wave === '0–30 dias' ? 'S' : wave === '31–60 dias' ? 'M' : 'L',
      userStories: stories.map(s => ({ ...s, featureId }))
    });
  }

  const epicId = newId('epic');
  const candidateEpic: Epic = {
    id: epicId,
    title: 'Roadmap de IA e Automação (90 dias)',
    objective: 'Transformar os processos mapeados no Discovery em automações n8n, agentes e assistentes de IA.',
    businessValue: 'Capacidade operacional liberada com retorno medido em horas/mês e R$/ano.',
    status: 'discovery',
    features: features.map(f => ({ ...f, epicId }))
  };

  return planBacklogProposals(
    { okrs: project.okrs, epics: project.epics, prd: project.prd },
    { okrs: [], epics: [candidateEpic], prd: project.prd }
  );
}
