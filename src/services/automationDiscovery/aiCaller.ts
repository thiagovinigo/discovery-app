import { callAI } from '../aiClient';
import { storageService } from '../storageService';

export type AiTextCaller = (systemPrompt: string, userMessage: string, temperature?: number) => Promise<string>;

/**
 * Roteia as chamadas de IA da view de Automation Discovery por este service (E5.2): lê
 * provedor, chave e modelo do storageService e devolve o AiTextCaller usado por
 * extractAutomationDiscoveryWithAI e evaluateOpportunityWithJev. Sem chave configurada,
 * devolve undefined e os fluxos caem no caminho offline — o mesmo comportamento do
 * caller que a view montava inline antes. Erros do callAI propagam para o chamador.
 */
export function getAutomationDiscoveryAiCaller(): AiTextCaller | undefined {
  const apiKey = storageService.getApiKey();
  if (!apiKey) return undefined;
  const provider = storageService.getAiProvider();
  const model = storageService.getModel();
  return (systemPrompt, userMessage, temperature) =>
    callAI({ provider, apiKey, model, systemPrompt, userPrompt: userMessage, temperature });
}

// =============================================================================================
// 1. Checklist de 17 Itens (Antes, Durante, Depois da Entrevista)
// =============================================================================================

