import { parseJsonLoose } from '../aiClient';
import { plain } from '../knowledgeService';
import type { AutomationDiscoveryData, MeetingSession } from '../../types/discovery';
import type { AiTextCaller } from './aiCaller';
import {
  addAutomationOpportunity,
  addDiscoveryArea,
  addDiscoverySystem,
  addProcessSheet,
  saveAreaScriptAnswer
} from './crud';
import { extractAutomationDiscoveryOffline, type TranscriptExtractionSummary } from './extraction';

export async function extractAutomationDiscoveryWithAI(
  currentData: AutomationDiscoveryData,
  session: MeetingSession,
  callAi?: AiTextCaller
): Promise<TranscriptExtractionSummary> {
  if (!callAi || session.rawTranscript.length === 0) {
    return extractAutomationDiscoveryOffline(currentData, session);
  }

  const transcriptText = session.rawTranscript
    .map(s => `[${s.timestamp}] ${s.speaker}: ${s.text}`)
    .join('\n');

  const systemPrompt = `Você é um consultor sênior executando a skill "discovery-preencher-planilha" da metodologia Discovery de IA e Automação.
REGRAS DE OURO:
1. NUNCA invente números que não foram ditos na transcrição. Se volume, minutos, pessoas ou % de exceção não foram ditos, retorne null nesses campos.
2. Se o entrevistado disse horas totais por mês (ex.: "gasto 40 horas no mês nisso") sem dizer volume e minutos separados, converta em monthlyVolume = 1 e standardMinutes = horas * 60 (ex.: 2400).
3. Frase da dor (literalPainQuote) deve usar as palavras literais do entrevistado.
4. Deixe as notas de 1 a 5 das oportunidades em branco (não invente scores sem validação do consultor).
5. Retorne APENAS um JSON válido com a estrutura:
{
  "area": { "name": "...", "managerName": "...", "role": "...", "headcount": 0, "mainKpis": "...", "declaredPain": "..." },
  "scriptAnswers": { "2.2": "...", "3.1": "...", "4.1": "...", "5.2": "...", "6.1": "..." },
  "processes": [
    {
      "name": "Verbo + objeto",
      "trigger": "...",
      "mainSteps": "...",
      "finalDeliverable": "...",
      "ownerRole": "...",
      "frequency": "Diária",
      "monthlyVolume": null,
      "standardMinutes": null,
      "peopleInvolved": null,
      "exceptionRate": null,
      "systemsUsed": "...",
      "dataInputFormat": "...",
      "structuredData": "Sim | Parcial | Não",
      "documentedRules": "Sim | Parcial | Não",
      "bottlenecks": "...",
      "errorImpact": "...",
      "literalPainQuote": "...",
      "seasonality": "...",
      "candidateSolution": "Automação n8n | Agente de IA | Assistente Claude | Analytics / BI | Redesenho de processo"
    }
  ],
  "systems": [
    { "name": "...", "type": "ERP | WMS | PDV | CRM | BI | Planilha | Portal externo | Comunicação | RH | Outro", "purpose": "...", "hasApi": "Sim | Não | Não sei", "hasPersonalDataLgpd": "Sim | Não" }
  ],
  "opportunities": [
    { "title": "O que faz, sobre qual processo e onde fica o controle humano", "processName": "...", "solutionType": "Automação n8n", "automatizableFraction": 0.6, "otherGains": "..." }
  ]
}`;

  try {
    const raw = await callAi(systemPrompt, `Título da sessão: ${session.title}\nTranscrição:\n${transcriptText}`, 0.2);
    const parsed = parseJsonLoose(raw) as any;
    if (!parsed || typeof parsed !== 'object') {
      return extractAutomationDiscoveryOffline(currentData, session);
    }

    let next = currentData;
    let addedAreas = 0;
    let updatedScriptNotes = 0;
    let addedProcesses = 0;
    let addedSystems = 0;
    let addedOpportunities = 0;

    const areaName = parsed.area?.name?.trim() || session.title || 'Área Entrevistada';
    let targetArea = next.areas.find(a => plain(a.name) === plain(areaName));
    if (!targetArea) {
      next = addDiscoveryArea(next, {
        name: areaName,
        managerName: parsed.area?.managerName || '',
        role: parsed.area?.role || '',
        headcount: Number(parsed.area?.headcount) || 0,
        mainKpis: parsed.area?.mainKpis || '',
        declaredPain: parsed.area?.declaredPain || '',
        interviewDate: session.date || new Date().toISOString().slice(0, 10),
        status: 'Realizada'
      });
      targetArea = next.areas[next.areas.length - 1];
      addedAreas++;
    }

    if (parsed.scriptAnswers && typeof parsed.scriptAnswers === 'object') {
      for (const [qNum, ans] of Object.entries(parsed.scriptAnswers)) {
        if (typeof ans === 'string' && ans.trim()) {
          next = saveAreaScriptAnswer(next, targetArea.id, qNum, ans.trim());
          updatedScriptNotes++;
        }
      }
    }

    if (Array.isArray(parsed.systems)) {
      const existingSys = new Set(next.systems.map(s => plain(s.name)));
      for (const s of parsed.systems) {
        if (!s?.name || existingSys.has(plain(s.name))) continue;
        next = addDiscoverySystem(next, {
          name: s.name,
          type: s.type || 'Outro',
          areasUsing: targetArea.name,
          purpose: s.purpose || '',
          hasApi: s.hasApi === 'Sim' || s.hasApi === 'Não' ? s.hasApi : 'Não sei',
          hasPersonalDataLgpd: s.hasPersonalDataLgpd === 'Sim' ? 'Sim' : 'Não'
        });
        existingSys.add(plain(s.name));
        addedSystems++;
      }
    }

    if (Array.isArray(parsed.processes)) {
      for (const p of parsed.processes) {
        if (!p?.name) continue;
        next = addProcessSheet(next, {
          area: targetArea.name,
          name: p.name,
          trigger: p.trigger || '',
          mainSteps: p.mainSteps || '',
          finalDeliverable: p.finalDeliverable || '',
          ownerRole: p.ownerRole || '',
          frequency: p.frequency || 'Diária',
          monthlyVolume: typeof p.monthlyVolume === 'number' ? p.monthlyVolume : undefined,
          standardMinutes: typeof p.standardMinutes === 'number' ? p.standardMinutes : undefined,
          peopleInvolved: typeof p.peopleInvolved === 'number' ? p.peopleInvolved : undefined,
          exceptionRate: typeof p.exceptionRate === 'number' ? p.exceptionRate : undefined,
          systemsUsed: p.systemsUsed || '',
          dataInputFormat: p.dataInputFormat || '',
          structuredData: p.structuredData === 'Sim' || p.structuredData === 'Não' ? p.structuredData : 'Parcial',
          documentedRules: p.documentedRules === 'Sim' || p.documentedRules === 'Não' ? p.documentedRules : 'Parcial',
          bottlenecks: p.bottlenecks || '',
          errorImpact: p.errorImpact || '',
          literalPainQuote: p.literalPainQuote || '',
          seasonality: p.seasonality || '',
          candidateSolution: p.candidateSolution || undefined
        });
        addedProcesses++;
      }
    }

    if (Array.isArray(parsed.opportunities)) {
      for (const o of parsed.opportunities) {
        if (!o?.title) continue;
        const matchedProc =
          next.processes.find(p => o.processName && plain(p.name) === plain(o.processName)) ??
          next.processes[next.processes.length - 1];
        if (!matchedProc) continue;
        next = addAutomationOpportunity(next, {
          title: o.title,
          processId: matchedProc.id,
          solutionType: o.solutionType || matchedProc.candidateSolution,
          automatizableFraction:
            typeof o.automatizableFraction === 'number' ? o.automatizableFraction : 0.6,
          otherGains: o.otherGains || '',
          status: 'Mapeada'
        });
        addedOpportunities++;
      }
    }

    return {
      data: next,
      source: 'ai',
      addedAreas,
      updatedScriptNotes,
      addedProcesses,
      addedSystems,
      addedOpportunities
    };
  } catch {
    return extractAutomationDiscoveryOffline(currentData, session);
  }
}

// =============================================================================================
// 10. Skill `discovery-readout-executivo`: Relatório Executivo de Readout (8 seções + Anexos)
// =============================================================================================
