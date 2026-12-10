import { callAI } from './aiClient';
import { storageService } from './storageService';
import {
  coachTemplate,
  synthesizerTemplate
} from './studioTemplates';

// E6.2: o Studio mantém só os agentes que não duplicam outras telas. SPIDR vive no `refine`,
// Jira no backlog e SPEC.md na documentação — os agentes `slicer`, `spec_architect` e `jira_sync`
// foram removidos junto com seus painéis.
export type StudioAgentId = 'synthesizer' | 'coach';

export interface StudioAgentResult {
  text: string;
  /** 'ai' = resposta da IA; 'template' = texto de exemplo (sem chave de API ou com a IA falhando). */
  source: 'ai' | 'template';
}

interface StudioAgentConfig {
  label: string;
  temperature: number;
  systemPrompt: string;
  userPrompt: (input: string) => string;
  template: (input: string) => string;
  /** Pausa antes do texto de exemplo, para a resposta não parecer instantânea. */
  templateDelayMs: number;
}

const AGENTS: Record<StudioAgentId, StudioAgentConfig> = {
  synthesizer: {
    label: 'Discovery Synthesizer',
    temperature: 0.3,
    systemPrompt:
      'Você é o Discovery Synthesizer AI do Discovery ao Done. Analise as notas brutas de entrevista e produza uma síntese executiva em Markdown contendo: ' +
      '1. Job To Be Done Principal (JTBD no formato Quando... Quero... Para...), 2. Dores Críticas Mapeadas (Pain Points com citações e impacto), 3. Oportunidades Priorizadas (Opportunity Solution Tree de Teresa Torres), 4. Hipótese Falsificável ("Acreditamos que... Saberemos que tivemos sucesso se...").',
    userPrompt: input => `Notas da entrevista de discovery:\n${input}`,
    template: synthesizerTemplate,
    templateDelayMs: 800
  },
  coach: {
    label: 'Agile Coach',
    temperature: 0.3,
    systemPrompt:
      'Você é o Agile Coach Prescriber AI no Discovery ao Done. Analise o desafio ou gargalo do time de produto/engenharia com base em métodos ágeis modernos (Flight Levels Klaus Leopold, SAFe, Kanban, Scrum, LeSS, Shape Up, OKRs). ' +
      'Estruture em Markdown com: 🎯 Diagnóstico da Causa Raiz, 📚 Prática Recomendada do Acervo (com autor/método), e 🚀 Plano de Ação Imediato em 3 Passos concretos.',
    userPrompt: input => `Problema / Cenário do time:\n${input}`,
    template: coachTemplate,
    templateDelayMs: 800
  }
};

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Roda um agente do Studio. Com chave de API chama a IA; sem chave, ou se a IA falhar, devolve o texto de
 * exemplo do agente. `fallbackDelayMs` existe para os testes não esperarem a pausa.
 */
export async function runStudioAgent(
  id: StudioAgentId,
  input: string,
  options: { fallbackDelayMs?: number } = {}
): Promise<StudioAgentResult> {
  const agent = AGENTS[id];

  if (storageService.getApiKey()) {
    try {
      const text = await callAI({
        json: false,
        temperature: agent.temperature,
        systemPrompt: agent.systemPrompt,
        userPrompt: agent.userPrompt(input)
      });
      return { text, source: 'ai' };
    } catch (e: unknown) {
      console.warn(`Erro ao chamar IA no ${agent.label}, usando texto de exemplo:`, e);
    }
  }

  await wait(options.fallbackDelayMs ?? agent.templateDelayMs);
  return { text: agent.template(input), source: 'template' };
}
