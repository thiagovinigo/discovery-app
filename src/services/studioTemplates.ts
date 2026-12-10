// Textos de exemplo dos agentes do Studio, usados quando não há chave de API ou a IA falha.
// Hoje são conteúdo fixo de um caso fictício de conciliação financeira.

/** Síntese de discovery de exemplo. */
export const synthesizerTemplate = (): string =>
  `🎯 **Síntese Autônoma de Discovery & JTBD:**\n\n` +
  `**1. Job To Be Done Principal (JTBD):**\n` +
  `"Quando fecho as transações do mês, Quero conciliar e liquidar os repasses de 200 lojistas em menos de 1 hora com precisão centesimal, Para que eu encerre o fechamento contábil sem horas extras nem atrito com fornecedores."\n\n` +
  `**2. Dores Críticas Mapeadas (Pain Points):**\n` +
  `• Bloqueio em cascata: 1 divergência isolada de R$ 0,05 paralisa o pagamento de todos os outros 199 lojistas saudáveis.\n` +
  `• Retrabalho manual: 4 dias desperdiçados cruzando planilhas manuais no Excel com relatórios bancários.\n` +
  `• Chamados de suporte: Lojistas sem visibilidade do status do repasse sobrecarregando o time de atendimento.\n\n` +
  `**3. Oportunidades Priorizadas (Opportunity Tree):**\n` +
  `• Oportunidade A: Regra de tolerância parametrizável para diferenças menores que R$ 1,00.\n` +
  `• Oportunidade B: Motor de conciliação assíncrono que processa lojistas válidos em lote e isola apenas as exceções.\n` +
  `• Oportunidade C: Portal de autoatendimento e webhook de extrato para o lojista.\n\n` +
  `**4. Hipótese Falsificável:**\n` +
  `"Acreditamos que implementar o isolamento automático de exceções reduzirá o tempo de fechamento de 4 dias para 30 minutos. Saberemos que tivemos sucesso se o volume de tickets de reclamação de atraso cair em 80% nos primeiros 30 dias."`;

/** Prescrição de coach ágil de exemplo. */
export const coachTemplate = (): string =>
  `🎯 **Diagnóstico do Agile Coach AI:**\n\n` +
  `**Problema Raiz Identificado:** Falta de visualização de dependências entre times (Silos Operacionais no Flight Level 1).\n\n` +
  `**Prática Recomendada do Acervo:** **Flight Levels Nível 2 (Coordenação entre Times - Klaus Leopold)** combinado com o ritual de **Scrum of Scrums / PI Planning do SAFe**.\n\n` +
  `**Plano de Ação Imediato:**\n` +
  `1. Montar um Board Kanban L2 compartilhado entre os 6 squads listando apenas as entregas com dependência mútua.\n` +
  `2. Limitar o WIP de projetos simultâneos em andamento no nível da coordenação para no máximo 3.\n` +
  `3. Estabelecer reunião rápida de alinhamento L2 de 15 minutos às terças e quintas com 1 representante de cada squad (PO ou Tech Lead).`;
