import type { AutomationDiscoveryData } from '../../types/discovery';
import { computeDiscoverySummary } from './summary';
import { computeProcessInventoryRow } from './computed';
import { brl } from './format';

// =============================================================================================
// 10. Skill `discovery-readout-executivo`: Relatório Executivo de Readout (8 seções + Anexos)
// =============================================================================================


export function generateExecutiveReadoutMarkdown(data: AutomationDiscoveryData): string {
  const summary = computeDiscoverySummary(data);
  const invRows = data.processes
    .filter(p => p.name.trim().length > 0)
    .map(p => computeProcessInventoryRow(p, data.premises))
    .sort((a, b) => b.hoursPerMonth - a.hoursPerMonth);

  const client = data.premises.clientName || 'Cliente';
  const period = data.premises.discoveryPeriod || 'Período atual';
  const consultant = data.premises.consultant || 'Consultoria de IA & Automação';

  const top5 = summary.top10Opportunities.slice(0, 5);
  const wave030 = summary.byWave.find(w => w.wave === '0–30 dias');

  const lines: string[] = [
    `# Diagnóstico de Oportunidades de IA e Automação — ${client}`,
    ``,
    `**Período:** ${period} | **Responsável:** ${consultant} | **Data:** ${new Date().toLocaleDateString('pt-BR')}`,
    ``,
    `---`,
    ``,
    `## 1. Sumário Executivo`,
    ``,
    `> **Manchete Executiva:** O discovery mapeou **${summary.mappedProcessesCount} processos** em **${summary.scopedAreasCount} área(s)** (${Math.round(summary.totalMappedHoursPerMonth)} h/mês, equivalente a ${brl(summary.totalMonthlyProcessCost)}/mês em tempo operacional) e identificou **${summary.activeOpportunitiesCount} oportunidades de IA e automação** com potencial de liberar **${Math.round(summary.totalReleasedHoursPerMonth)} horas/mês** (**${summary.equivalentFteReleased.toFixed(1)} FTE equivalentes** em capacidade liberada) e **${brl(summary.totalEstimatedAnnualGain)}/ano** em produtividade.`,
    ``,
    `### Cinco Indicadores do Discovery`,
    `- **Áreas entrevistadas:** ${summary.interviewedAreasCount} de ${summary.scopedAreasCount}`,
    `- **Processos mapeados:** ${summary.mappedProcessesCount} (${Math.round(summary.totalMappedHoursPerMonth)} horas/mês)`,
    `- **Oportunidades priorizadas:** ${summary.activeOpportunitiesCount} (${summary.quickWinsCount} Quick Wins)`,
    `- **Capacidade liberável:** ${Math.round(summary.totalReleasedHoursPerMonth)} horas/mês (${summary.equivalentFteReleased.toFixed(1)} FTE equivalentes)`,
    `- **Ganho anual estimado em capacidade liberada:** ${brl(summary.totalEstimatedAnnualGain)}/ano`,
    ``,
    `### Recomendação e Decisão Pedida à Diretoria`,
    `- Aprovar o início imediato da **Onda 1 (0–30 dias)** com **${wave030?.opportunitiesCount ?? 0} iniciativa(s)** e potencial de liberar **${Math.round(wave030?.releasedHoursPerMonth ?? 0)} h/mês** (${brl(wave030?.estimatedAnnualGain ?? 0)}/ano).`,
    `- Confirmar os patrocinadores (sponsors) das 5 prioridades e liberar os acessos técnicos de leitura/API junto à TI.`,
    ``,
    `## 2. Escopo, Método e Premissas`,
    ``,
    `- **Método:** Entrevistas estruturadas de 2 horas por área com gestor e executor, observação de tela, inventário dos 4 números por processo e priorização ponderada.`,
    `- **Custo-hora carregado utilizado:** R$ ${data.premises.loadedHourlyCost}/h (*Fonte: ${data.premises.hourlyCostSource}*).`,
    `- **Regra de cálculo:** $\\text{Horas/mês} = (\\text{Volume mensal} \\times \\text{Minutos no caso padrão}) \\div 60$. Os tempos de exceção são documentados separadamente para manter a estimativa conservadora e defensável.`,
    `- **Pesos do Score (1 a 5):** Impacto ${(data.premises.weightImpact * 100).toFixed(0)}%, Dados prontos ${(data.premises.weightDataReadiness * 100).toFixed(0)}%, Esforço invertido ${(data.premises.weightEffort * 100).toFixed(0)}%, Risco invertido ${(data.premises.weightRisk * 100).toFixed(0)}%.`,
    ``,
    `## 3. Onde o Tempo Está Hoje`,
    ``,
    `| Área | Status | Processos | Horas atuais/mês | Oportunidades | Horas liberáveis/mês | Ganho anual (R$) |`,
    `|---|---|---:|---:|---:|---:|---:|`,
    ...summary.byArea.map(
      a =>
        `| ${a.area} | ${a.status} | ${a.mappedProcessesCount} | ${Math.round(a.currentHoursPerMonth)} h | ${a.opportunitiesCount} | ${Math.round(a.releasedHoursPerMonth)} h | ${brl(a.estimatedAnnualGain)} |`
    ),
    ``,
    `### Maiores Processos Mapeados e Voz do Time`,
    ...invRows.slice(0, 8).map(
      r =>
        `- **${r.process.id} — ${r.process.name}** (${r.process.area}): **${Math.round(r.hoursPerMonth)} h/mês** (${brl(r.monthlyCost)}/mês)${
          r.process.literalPainQuote ? ` — *"${r.process.literalPainQuote}"*` : ''
        }`
    ),
    ``,
    `## 4. Mapa de Oportunidades (Matriz Impacto × Esforço)`,
    ``,
    `| Quadrante | Significado | Qtd. Oportunidades | Ganho Anual Estimado |`,
    `|---|---|---:|---:|`,
    ...summary.quadrants.map(
      q => `| **${q.quadrant}** | ${q.meaning} | ${q.count} | ${brl(q.annualGain)} |`
    ),
    ``,
    `### Por Tipo de Solução`,
    `| Tipo de Solução | Oportunidades | Horas liberáveis/mês | Ganho Anual Estimado |`,
    `|---|---:|---:|---:|`,
    ...summary.bySolutionType.map(
      s =>
        `| ${s.solutionType} | ${s.opportunitiesCount} | ${Math.round(s.releasedHoursPerMonth)} h | ${brl(s.estimatedAnnualGain)} |`
    ),
    ``,
    `## 5. As Cinco Prioridades`,
    ``,
    ...(top5.length === 0
      ? [`*Preencha as 4 notas (Impacto, Esforço, Risco e Dados) nas oportunidades para ranquear as 5 prioridades.*`]
      : top5.flatMap(r => [
          `### #${r.ranking} — ${r.opportunity.id}: ${r.opportunity.title}`,
          `- **Processo base:** ${r.opportunity.processId} (${r.processName} — ${r.area})`,
          `- **Tipo de solução:** ${r.opportunity.solutionType} | **Quadrante:** ${r.quadrant} | **Score:** ${r.score?.toFixed(2)}`,
          `- **Capacidade liberada:** ${Math.round(r.releasedHoursPerMonth)} h/mês de ${Math.round(r.currentHoursPerMonth)} h/mês (${Math.round(r.opportunity.automatizableFraction * 100)}% automatizável) → **${brl(r.estimatedAnnualGain)}/ano**`,
          `- **Outros ganhos:** ${r.opportunity.otherGains || 'Redução de erro e maior velocidade operacional'}`,
          `- **Dono / Sponsor:** ${r.opportunity.ownerSponsor || 'A definir'} | **Próximo passo:** ${r.opportunity.nextStep || 'A definir'}`,
          ``
        ])),
    `## 6. Roadmap de 90 Dias`,
    ``,
    `| Onda | Oportunidades | Horas liberáveis/mês | Ganho Anual Estimado |`,
    `|---|---:|---:|---:|`,
    ...summary.byWave.map(
      w =>
        `| **${w.wave}** | ${w.opportunitiesCount} | ${Math.round(w.releasedHoursPerMonth)} h | ${brl(w.estimatedAnnualGain)} |`
    ),
    ``,
    `## 7. Dados, Sistemas e Governança (LGPD)`,
    ``,
    ...(data.systems.length === 0
      ? [`*Nenhum sistema cadastrado na aba Sistemas e Dados.*`]
      : [
          `| Sistema | Tipo | Áreas | Tem API? | Qualidade (1–5) | Dados pessoais (LGPD)? | Restrições / Dono técnico |`,
          `|---|---|---|---|---:|---|---|`,
          ...data.systems.map(
            s =>
              `| ${s.name} | ${s.type} | ${s.areasUsing} | ${s.hasApi} | ${s.dataQuality} | ${s.hasPersonalDataLgpd} | ${s.technicalOwner || '—'} ${s.securityRestrictions ? `(${s.securityRestrictions})` : ''} |`
          )
        ]),
    ``,
    `## 8. Decisão e Próximos Passos`,
    ``,
    `1. **Aprovar o escopo da Onda 1 (0–30 dias)** e validar os sponsors de negócio.`,
    `2. **Liberar acessos técnicos e credenciais de homologação** junto aos responsáveis de TI dos sistemas mapeados.`,
    `3. **Definir o rito semanal de acompanhamento** dos pilotos com medição antes/depois das horas liberadas.`
  ];

  return lines.join('\n');
}

export function exportProcessesInventoryToCsv(data: AutomationDiscoveryData): string {
  const headers = [
    'ID',
    'Área',
    'Processo',
    'Descrição (Gatilho -> Etapas -> Entrega)',
    'Dono (Cargo)',
    'Frequência',
    'Volume/mês',
    'Min/execução (padrão)',
    'Pessoas',
    'Horas/mês',
    'Custo/hora (R$)',
    'Custo mensal (R$)',
    '% Exceção',
    'Exceção / Gargalo / Pico',
    'Sistemas usados',
    'Entrada de dados',
    'Dado estruturado?',
    'Regra clara?',
    'Impacto do erro',
    'Frase literal da dor',
    'Solução candidata',
    'Status da Ficha'
  ];

  const escapeCsv = (val: unknown): string => {
    const str = val === undefined || val === null ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = data.processes
    .filter(p => p.name.trim().length > 0)
    .map(p => {
      const r = computeProcessInventoryRow(p, data.premises);
      return [
        p.id,
        p.area,
        p.name,
        r.description,
        p.ownerRole,
        p.frequency,
        p.monthlyVolume ?? '',
        p.standardMinutes ?? '',
        p.peopleInvolved ?? '',
        r.hoursPerMonth.toFixed(1),
        r.effectiveHourlyCost.toFixed(2),
        r.monthlyCost.toFixed(2),
        p.exceptionRate !== undefined ? `${Math.round(p.exceptionRate * 100)}%` : '',
        r.exceptionBottleneckPeak,
        p.systemsUsed,
        p.dataInputFormat,
        p.structuredData,
        p.documentedRules,
        p.errorImpact,
        p.literalPainQuote,
        p.candidateSolution,
        r.headerBadge
      ].map(escapeCsv).join(';');
    });

  return [headers.map(escapeCsv).join(';'), ...rows].join('\n');
}
