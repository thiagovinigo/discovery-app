import { plain } from '../knowledgeService';
import type {
  AutomationDiscoveryData,
  MeetingSession,
  ProcessFrequency,
  SystemCategory,
  YesPartialNo
} from '../../types/discovery';
import { ensureAutomationDiscovery } from './defaults';
import {
  addAutomationOpportunity,
  addDiscoveryArea,
  addDiscoverySystem,
  addProcessSheet,
  saveAreaScriptAnswer,
  suggestSolutionTypeForProcess,
  updateChecklistItem
} from './crud';

// =============================================================================================
// 9. Skill `discovery-preencher-planilha`: Extração da Transcrição (Regras Locais + IA)
// =============================================================================================

export interface TranscriptExtractionSummary {
  data: AutomationDiscoveryData;
  source: 'offline' | 'ai';
  addedAreas: number;
  updatedScriptNotes: number;
  addedProcesses: number;
  addedSystems: number;
  addedOpportunities: number;
}

/**
 * Converte menções de tempo da fala em volume mensal e minutos por execução.
 * Regra do Guia do Consultor: se o entrevistado disse apenas "gasto 40 horas no mês nisso",
 * registra volume = 1 e minutos = 2400 para que a fórmula `volume * minutos / 60` resulte em 40h/mês.
 */
export function parseSpokenVolumeAndMinutes(text: string): {
  frequency?: ProcessFrequency;
  monthlyVolume?: number;
  standardMinutes?: number;
  peopleInvolved?: number;
  exceptionRate?: number;
} {
  const result: {
    frequency?: ProcessFrequency;
    monthlyVolume?: number;
    standardMinutes?: number;
    peopleInvolved?: number;
    exceptionRate?: number;
  } = {};

  if (/\b(todo dia|todos os dias|diariament|diaria|por dia)\b/i.test(text)) {
    result.frequency = 'Diária';
  } else if (/\b(toda semana|semanal|por semana)\b/i.test(text)) {
    result.frequency = 'Semanal';
  } else if (/\b(quinzenal|a cada 15 dias)\b/i.test(text)) {
    result.frequency = 'Quinzenal';
  } else if (/\b(todo mes|mensal|fechamento do mes|por mes)\b/i.test(text)) {
    result.frequency = 'Mensal';
  }

  const peopleMatch = /(\d{1,3})\s*(?:pessoas|analistas|compradores|operadores|assistentes|colaboradores)/i.exec(text);
  if (peopleMatch) {
    result.peopleInvolved = Number(peopleMatch[1]);
  }

  const excMatch = /(\d{1,2})\s*%\s*(?:de excec|fogem|excecao|erro|problema|fora do padrao)/i.exec(plain(text));
  if (excMatch) {
    result.exceptionRate = Number(excMatch[1]) / 100;
  }

  const volPerMonthMatch = /(\d{1,5})\s*(?:vezes|casos|notas|pedidos|chamados|clientes|cadastros|itens)?\s*por\s*m[eê]s/i.exec(text);
  const volPerDayMatch = /(\d{1,4})\s*(?:vezes|casos|notas|pedidos|chamados|clientes|cadastros|itens)?\s*por\s*dia/i.exec(text);
  const minMatch = /(\d{1,3})\s*minutos?\b/i.exec(text);
  const hoursMonthTotalMatch = /(\d{1,3})\s*horas?\s*(?:no\s*m[eê]s|por\s*m[eê]s|mensais)/i.exec(text);

  if (volPerMonthMatch) {
    result.monthlyVolume = Number(volPerMonthMatch[1]);
  } else if (volPerDayMatch) {
    result.monthlyVolume = Number(volPerDayMatch[1]) * 22;
    result.frequency = result.frequency ?? 'Diária';
  }

  if (minMatch) {
    result.standardMinutes = Number(minMatch[1]);
  }

  // Regra "40 horas no mês" -> volume = 1, minutos = horas * 60
  if (!result.monthlyVolume && !result.standardMinutes && hoursMonthTotalMatch) {
    const hours = Number(hoursMonthTotalMatch[1]);
    result.monthlyVolume = 1;
    result.standardMinutes = hours * 60;
    result.frequency = result.frequency ?? 'Mensal';
  }

  return result;
}

const KNOWN_SYSTEM_PATTERNS: { pattern: RegExp; name: string; type: SystemCategory }[] = [
  { pattern: /\b(sap|totvs|protheus|winthor|consinco|sankhya|senior|linx|erp)\b/i, name: 'ERP', type: 'ERP' },
  { pattern: /\b(wms)\b/i, name: 'WMS', type: 'WMS' },
  { pattern: /\b(pdv|frente de caixa)\b/i, name: 'PDV', type: 'PDV' },
  { pattern: /\b(salesforce|hubspot|rd station|pipedrive|crm)\b/i, name: 'CRM', type: 'CRM' },
  { pattern: /\b(power\s*bi|metabase|looker|tableau|qlik)\b/i, name: 'Power BI / BI', type: 'BI' },
  { pattern: /\b(excel|planilha|google sheets)\b/i, name: 'Planilha Excel / Sheets', type: 'Planilha' },
  { pattern: /\b(whatsapp|zap)\b/i, name: 'WhatsApp', type: 'Comunicação' },
  { pattern: /\b(e-mail|email|outlook|gmail)\b/i, name: 'E-mail', type: 'Comunicação' },
  { pattern: /\b(portal|sefaz)\b/i, name: 'Portal Externo / SEFAZ', type: 'Portal externo' }
];

export function extractAutomationDiscoveryOffline(
  currentData: AutomationDiscoveryData,
  session: MeetingSession
): TranscriptExtractionSummary {
  let next = ensureAutomationDiscovery({
    id: 'tmp',
    name: currentData.premises.clientName,
    description: '',
    createdAt: '',
    updatedAt: '',
    sessions: [],
    okrs: [],
    epics: [],
    prd: {} as any,
    leanCanvas: {} as any,
    decisionLog: [],
    automationDiscovery: currentData
  });

  const fullText = session.rawTranscript.map(s => s.text).join('\n');
  let addedAreas = 0;
  let updatedScriptNotes = 0;
  let addedProcesses = 0;
  let addedSystems = 0;
  let addedOpportunities = 0;

  // 1. Garante uma Área para a sessão se ainda não houver nenhuma
  let targetArea = next.areas[0];
  if (!targetArea) {
    const inferredAreaName = session.title.replace(/^entrevista\s*[-:–]?\s*/i, '').trim() || 'Área Entrevistada';
    next = addDiscoveryArea(next, {
      name: inferredAreaName,
      managerName: session.participants[0] ?? '',
      interviewDate: session.date || new Date().toISOString().slice(0, 10),
      status: session.rawTranscript.length > 0 ? 'Realizada' : 'Agendada',
      declaredPain: session.painPoints[0]?.description ?? ''
    });
    targetArea = next.areas[next.areas.length - 1];
    addedAreas++;
  }

  // 2. Mapeia sistemas citados na conversa sem inventar dados
  const existingSystemNames = new Set(next.systems.map(s => plain(s.name)));
  const detectedSystems: string[] = [];
  for (const sys of KNOWN_SYSTEM_PATTERNS) {
    if (sys.pattern.test(fullText)) {
      detectedSystems.push(sys.name);
      if (!existingSystemNames.has(plain(sys.name))) {
        const hasLgpd = /\b(cpf|rg|salario|dados pessoais|lgpd|cliente pessoa fisica)\b/i.test(fullText) ? 'Sim' : 'Não';
        next = addDiscoverySystem(next, {
          name: sys.name,
          type: sys.type,
          areasUsing: targetArea.name,
          purpose: 'Citado na transcrição da entrevista',
          hasApi: 'Não sei',
          dataQuality: 3,
          hasPersonalDataLgpd: hasLgpd
        });
        existingSystemNames.add(plain(sys.name));
        addedSystems++;
      }
    }
  }

  // 3. Cria processos a partir de etapas da jornada ou falas com números/dores
  const parsedNumbers = parseSpokenVolumeAndMinutes(fullText);
  const existingProcNames = new Set(next.processes.map(p => plain(p.name)));

  const candidateSteps =
    session.userFlowSteps.length > 0
      ? session.userFlowSteps.slice(0, 5)
      : session.painPoints.slice(0, 3).map((p, idx) => ({
          id: p.id,
          stepNumber: idx + 1,
          title: p.description.slice(0, 60),
          actor: targetArea.role || 'Analista da área',
          systemAction: p.description,
          painPointDetected: p.description,
          frictionLevel: 'critical' as const,
          quote: p.quote
        }));

  for (const step of candidateSteps) {
    const procName = step.title.trim();
    if (!procName || existingProcNames.has(plain(procName))) continue;

    const stepText = `${step.title} ${step.systemAction} ${step.painPointDetected ?? ''} ${step.quote ?? ''}`;
    const stepNums = parseSpokenVolumeAndMinutes(stepText);
    const structured: YesPartialNo = /\b(pdf|foto|whatsapp|audio|texto livre|papel)\b/i.test(stepText)
      ? 'Não'
      : 'Parcial';

    next = addProcessSheet(next, {
      area: targetArea.name,
      name: procName,
      trigger: `Início da atividade (${step.actor || 'time'})`,
      mainSteps: step.systemAction || procName,
      finalDeliverable: ' Etapa concluída no fluxo da área',
      ownerRole: step.actor || '',
      frequency: stepNums.frequency ?? parsedNumbers.frequency ?? 'Diária',
      monthlyVolume: stepNums.monthlyVolume ?? parsedNumbers.monthlyVolume,
      standardMinutes: stepNums.standardMinutes ?? parsedNumbers.standardMinutes,
      peopleInvolved: stepNums.peopleInvolved ?? parsedNumbers.peopleInvolved,
      exceptionRate: stepNums.exceptionRate ?? parsedNumbers.exceptionRate,
      systemsUsed: detectedSystems.join(', '),
      dataInputFormat: structured === 'Não' ? 'Documentos / mensagens desestruturadas' : 'Sistemas e planilhas da área',
      structuredData: structured,
      documentedRules: 'Parcial',
      bottlenecks: step.painPointDetected ?? '',
      literalPainQuote: step.quote ?? session.painPoints[0]?.quote ?? '',
      candidateSolution: suggestSolutionTypeForProcess({
        name: procName,
        mainSteps: step.systemAction,
        dataInputFormat: stepText,
        structuredData: structured,
        documentedRules: 'Parcial'
      })
    });
    existingProcNames.add(plain(procName));
    addedProcesses++;

    // 4. Para cada processo com dor/oportunidade, cria oportunidade candidata (sem inventar notas 1 a 5)
    const createdProc = next.processes[next.processes.length - 1];
    const oppTitle = `${createdProc.candidateSolution} para ${createdProc.name} (com revisão humana nas exceções)`;
    next = addAutomationOpportunity(next, {
      title: oppTitle,
      processId: createdProc.id,
      solutionType: createdProc.candidateSolution,
      automatizableFraction: 0.6,
      otherGains: step.painPointDetected ? `Reduzir gargalo: ${step.painPointDetected}` : 'Redução de retrabalho manual',
      roadmapWave: '0–30 dias',
      status: 'Mapeada'
    });
    addedOpportunities++;
  }

  // 5. Registra anotações chave no Roteiro 2h da área
  if (session.painPoints.length > 0) {
    const painSummary = session.painPoints.map(p => `${p.description}${p.quote ? ` ("${p.quote}")` : ''}`).join(' | ');
    next = saveAreaScriptAnswer(next, targetArea.id, '5.2', painSummary);
    updatedScriptNotes++;
  }
  if (detectedSystems.length > 0) {
    next = saveAreaScriptAnswer(next, targetArea.id, '4.1', `Sistemas identificados: ${detectedSystems.join(', ')}`);
    updatedScriptNotes++;
  }

  // Marca item 8 e 13 do checklist como Em andamento / Feito quando há transcrição
  if (session.rawTranscript.length > 0) {
    next = updateChecklistItem(next, 8, { status: 'Feito' });
    next = updateChecklistItem(next, 13, { status: 'Em andamento' });
  }

  return {
    data: next,
    source: 'offline',
    addedAreas,
    updatedScriptNotes,
    addedProcesses,
    addedSystems,
    addedOpportunities
  };
}
