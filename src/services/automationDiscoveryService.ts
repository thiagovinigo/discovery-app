/**
 * Fachada do Epic E13 — Discovery de IA e Automação.
 *
 * A implementação vive em `./automationDiscovery/` (dados tabulares em `data/`,
 * CRUD em `crud.ts`, cálculos em `computed.ts`/`summary.ts`, extração em
 * `extraction*.ts`, readout em `readout.ts` e ponte com o backlog em
 * `backlogBridge.ts`). Este arquivo só reexporta tudo para não quebrar os
 * importadores existentes (`AutomationDiscoveryView`, `jevDecisionService`,
 * `projectBlueprints` e os testes do E13).
 */
export * from './automationDiscovery/aiCaller';
export * from './automationDiscovery/data';
export * from './automationDiscovery/defaults';
export * from './automationDiscovery/crud';
export * from './automationDiscovery/computed';
export * from './automationDiscovery/summary';
export * from './automationDiscovery/readoutQuality';
export * from './automationDiscovery/extraction';
export * from './automationDiscovery/extractionAi';
export * from './automationDiscovery/readout';
export * from './automationDiscovery/backlogBridge';
