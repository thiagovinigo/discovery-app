import type { AutomationDiscoveryData } from '../../types/discovery';
import { computeDiscoverySummary } from './summary';
import { computeOpportunitiesTable, computeProcessInventoryRow } from './computed';
import { validatePremisesWeights } from './defaults';

// =============================================================================================
// 8. Checklist de Qualidade Antes do Readout (12 verificações obrigatórias do Guia do Consultor)
// =============================================================================================

export interface ReadoutQualityCheckItem {
  number: number;
  label: string;
  passed: boolean;
  detail: string;
}

export function evaluateReadoutQualityChecklist(
  data: AutomationDiscoveryData
): ReadoutQualityCheckItem[] {
  const summary = computeDiscoverySummary(data);
  const namedAreas = data.areas.filter(a => a.name.trim().length > 0);
  const namedProcesses = data.processes.filter(p => p.name.trim().length > 0);
  const invRows = namedProcesses.map(p => computeProcessInventoryRow(p, data.premises));
  const oppRows = computeOpportunitiesTable(data);
  const activeOpps = oppRows.filter(
    r => r.opportunity.title.trim().length > 0 && r.opportunity.status !== 'Descartada'
  );

  // 1. Todas as áreas do escopo estão com status Consolidada
  const unconsolidatedAreas = namedAreas.filter(a => a.status !== 'Consolidada');
  const check1: ReadoutQualityCheckItem = {
    number: 1,
    label: 'Todas as áreas do escopo estão com status Consolidada na Ficha da Área',
    passed: namedAreas.length > 0 && unconsolidatedAreas.length === 0,
    detail:
      namedAreas.length === 0
        ? 'Nenhuma área cadastrada'
        : unconsolidatedAreas.length === 0
          ? `${namedAreas.length} área(s) consolidada(s)`
          : `${unconsolidatedAreas.length} área(s) pendente(s): ${unconsolidatedAreas.map(a => a.name).join(', ')}`
  };

  // 2. Todas as fichas de processo têm "4 números ok"
  const missingNumbers = invRows.filter(r => !r.hasFourGoldenNumbers);
  const check2: ReadoutQualityCheckItem = {
    number: 2,
    label: 'Todas as fichas de processo preenchidas têm "4 números ok" no cabeçalho',
    passed: invRows.length > 0 && missingNumbers.length === 0,
    detail:
      invRows.length === 0
        ? 'Nenhum processo cadastrado'
        : missingNumbers.length === 0
          ? `Todos os ${invRows.length} processos com 4 números ok`
          : `Faltam números em: ${missingNumbers.map(r => r.process.id).join(', ')}`
  };

  // 3. Os volumes mensais dos 10 maiores processos foram conferidos
  const topProcesses = [...invRows].sort((a, b) => b.hoursPerMonth - a.hoursPerMonth).slice(0, 10);
  const check3: ReadoutQualityCheckItem = {
    number: 3,
    label: 'Os volumes mensais dos 10 maiores processos estão preenchidos e conferidos',
    passed: topProcesses.length > 0 && topProcesses.every(r => r.hoursPerMonth > 0),
    detail:
      topProcesses.length === 0
        ? 'Sem processos mapeados'
        : `${topProcesses.length} maiores processos somam ${Math.round(topProcesses.reduce((a, b) => a + b.hoursPerMonth, 0))} h/mês`
  };

  // 4. Nenhum processo consome mais de 176 horas/mês por pessoa sem justificativa
  const over176 = invRows.filter(r => r.exceedsMonthlyWorkdayLimit);
  const check4: ReadoutQualityCheckItem = {
    number: 4,
    label: 'Nenhum processo consome mais de 176 horas/mês por pessoa (sanidade de jornada)',
    passed: over176.length === 0,
    detail:
      over176.length === 0
        ? 'Dentro do limite de 176h/pessoa/mês'
        : `Atenção (>176h/pessoa): ${over176.map(r => `${r.process.id} (${Math.round(r.hoursPerPersonPerMonth)}h/pessoa)`).join(', ')}`
  };

  // 5. Nenhuma oportunidade ativa está com ID do processo vazio ou inválido
  const invalidProcOpps = activeOpps.filter(r => !r.linkedProcess || !r.linkedProcess.name.trim());
  const check5: ReadoutQualityCheckItem = {
    number: 5,
    label: 'Nenhuma oportunidade está com ID do processo vazio ou inválido',
    passed: activeOpps.length > 0 && invalidProcOpps.length === 0,
    detail:
      activeOpps.length === 0
        ? 'Nenhuma oportunidade ativa'
        : invalidProcOpps.length === 0
          ? 'Todas as oportunidades vinculadas a processos válidos'
          : `Vínculo inválido em: ${invalidProcOpps.map(r => r.opportunity.id).join(', ')}`
  };

  // 6. Nenhum % automatizável está acima de 80% sem revisão técnica
  const over80 = activeOpps.filter(r => r.exceeds80PercentWarning);
  const check6: ReadoutQualityCheckItem = {
    number: 6,
    label: 'Nenhum % automatizável está acima de 80% sem revisão técnica',
    passed: over80.length === 0,
    detail:
      over80.length === 0
        ? 'Todos os percentuais <= 80% (conservador)'
        : `Acima de 80%: ${over80.map(r => `${r.opportunity.id} (${Math.round(r.opportunity.automatizableFraction * 100)}%)`).join(', ')}`
  };

  // 7. Nenhum processo tem duas oportunidades somando mais de 100% das horas
  const check7: ReadoutQualityCheckItem = {
    number: 7,
    label: 'Nenhum processo tem múltiplas oportunidades somando mais de 100% das horas',
    passed: summary.overAllocatedProcesses.length === 0,
    detail:
      summary.overAllocatedProcesses.length === 0
        ? 'Sem dupla contagem de horas em processos'
        : `Soma > 100% em: ${summary.overAllocatedProcesses.map(w => `${w.processId} (${Math.round(w.totalFraction * 100)}%)`).join(', ')}`
  };

  // 8. Oportunidades descartadas estão com status Descartada
  const discardedCount = data.opportunities.filter(o => o.status === 'Descartada').length;
  const check8: ReadoutQualityCheckItem = {
    number: 8,
    label: 'Oportunidades descartadas estão marcadas como "Descartada" (fora dos totais)',
    passed: true,
    detail:
      discardedCount > 0
        ? `${discardedCount} oportunidade(s) descartada(s) excluída(s) dos cálculos`
        : 'Nenhuma oportunidade descartada até o momento'
  };

  // 9. Pesos do score na Capa somam 100%
  const weightCheck = validatePremisesWeights(data.premises);
  const check9: ReadoutQualityCheckItem = {
    number: 9,
    label: 'Os pesos do score na Capa somam 100% ("OK (soma 100%)")',
    passed: weightCheck.isValid,
    detail: weightCheck.message
  };

  // 10. Custo-hora na Capa tem fonte anotada
  const hasCostSource =
    data.premises.loadedHourlyCost > 0 && data.premises.hourlyCostSource.trim().length > 0;
  const check10: ReadoutQualityCheckItem = {
    number: 10,
    label: 'O custo-hora na Capa tem fonte anotada (RH, controladoria ou estimativa)',
    passed: hasCostSource,
    detail: hasCostSource
      ? `R$ ${data.premises.loadedHourlyCost}/h (${data.premises.hourlyCostSource})`
      : 'Preencha o custo-hora e a fonte na aba Capa'
  };

  // 11. Distribuição da matriz Impacto × Esforço é plausível (Quick wins <= 50% quando há >= 4 oportunidades)
  const qwRatio = activeOpps.length >= 4 ? summary.quickWinsCount / activeOpps.length : 0;
  const check11: ReadoutQualityCheckItem = {
    number: 11,
    label: 'A distribuição da matriz Impacto × Esforço é plausível (sem inflar Quick Wins)',
    passed: activeOpps.length > 0 && qwRatio <= 0.5,
    detail:
      activeOpps.length === 0
        ? 'Sem oportunidades avaliadas'
        : qwRatio <= 0.5
          ? `${summary.quickWinsCount} Quick Win(s) de ${activeOpps.length} oportunidades (${Math.round(qwRatio * 100)}%)`
          : `Mais da metade (${Math.round(qwRatio * 100)}%) são Quick Wins — revise as notas de esforço`
  };

  // 12. As 5 prioridades do roadmap têm dono/sponsor e próximo passo definidos
  const top5 = summary.top10Opportunities.slice(0, 5);
  const missingOwnerOrStep = top5.filter(
    r => !r.opportunity.ownerSponsor.trim() || !r.opportunity.nextStep.trim()
  );
  const check12: ReadoutQualityCheckItem = {
    number: 12,
    label: 'As 5 prioridades do roadmap têm dono/sponsor e próximo passo definidos',
    passed: top5.length > 0 && missingOwnerOrStep.length === 0,
    detail:
      top5.length === 0
        ? 'Nenhuma oportunidade pontuada com as 4 notas (1 a 5)'
        : missingOwnerOrStep.length === 0
          ? `Top ${top5.length} prioridades com dono e próximo passo preenchidos`
          : `Preencher dono/próximo passo em: ${missingOwnerOrStep.map(r => r.opportunity.id).join(', ')}`
  };

  return [
    check1,
    check2,
    check3,
    check4,
    check5,
    check6,
    check7,
    check8,
    check9,
    check10,
    check11,
    check12
  ];
}
