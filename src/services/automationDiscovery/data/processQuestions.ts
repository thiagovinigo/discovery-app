import type { ProcessSheet } from '../../../types/discovery';

// =============================================================================================
// 3. Ficha de Processo (22 perguntas padrão e metadados)
// =============================================================================================

export interface ProcessQuestionMeta {
  number: number;
  field: keyof ProcessSheet;
  label: string;
  tip: string;
  feedsColumn: string;
  isGoldenFour?: boolean;
}

export const PROCESS_SHEET_22_QUESTIONS: ProcessQuestionMeta[] = [
  { number: 1, field: 'area', label: 'Área', tip: 'Ex.: Comercial / Compras, Financeiro, Operações de Loja', feedsColumn: 'Área' },
  { number: 2, field: 'name', label: 'Nome do processo (verbo + objeto)', tip: 'Ex.: Cadastrar produto novo, Conciliar notas fiscais, Responder cliente', feedsColumn: 'Processo' },
  { number: 3, field: 'trigger', label: 'O que dispara o processo? (gatilho)', tip: 'Ex.: E-mail do fornecedor, pedido no portal, fechamento do dia', feedsColumn: 'Descrição' },
  { number: 4, field: 'mainSteps', label: 'Quais são as etapas principais? (3 a 6 passos)', tip: 'Descreva na ordem real em que acontece na tela', feedsColumn: 'Descrição' },
  { number: 5, field: 'finalDeliverable', label: 'Qual é a entrega final?', tip: 'Ex.: Pedido emitido no ERP, relatório enviado, título baixado', feedsColumn: 'Descrição' },
  { number: 6, field: 'ownerRole', label: 'Quem é o dono do processo? (cargo, não nome)', tip: 'Cargo responsável pelo resultado do processo', feedsColumn: 'Dono' },
  { number: 7, field: 'frequency', label: 'Qual é a frequência?', tip: 'Selecione: Diária, Semanal, Quinzenal, Mensal ou Por evento', feedsColumn: 'Frequência' },
  { number: 8, field: 'monthlyVolume', label: 'Quantas vezes roda por mês? (volume mensal)', tip: 'Número inteiro. Se for diário em 22 dias úteis, multiplique por 22', feedsColumn: 'Volume/mês', isGoldenFour: true },
  { number: 9, field: 'standardMinutes', label: 'Quantos minutos leva uma execução no caso padrão?', tip: 'Número em minutos. Ex.: 15 para quinze minutos, 90 para 1h30', feedsColumn: 'Min/execução', isGoldenFour: true },
  { number: 10, field: 'peopleInvolved', label: 'Quantas pessoas executam esse processo?', tip: 'Quantidade de pessoas que fazem essa atividade', feedsColumn: 'Pessoas', isGoldenFour: true },
  { number: 11, field: 'exceptionRate', label: 'Que % dos casos foge do padrão (vira exceção)?', tip: 'Ex.: 20% — casos que exigem análise manual, aprovação ou retrabalho', feedsColumn: '% exceção', isGoldenFour: true },
  { number: 12, field: 'exceptionMinutes', label: 'Quantos minutos leva um caso com exceção?', tip: 'Número em minutos para resolver o caso difícil', feedsColumn: 'Exceção / gargalo' },
  { number: 13, field: 'systemsUsed', label: 'Quais sistemas o processo usa?', tip: 'Liste na ordem de uso: ERP, WMS, Planilha, WhatsApp, E-mail, Portal', feedsColumn: 'Sistemas' },
  { number: 14, field: 'dataInputFormat', label: 'De onde vêm os dados e em que formato?', tip: 'Ex.: PDF por e-mail, planilha Excel, tela do ERP, foto no WhatsApp', feedsColumn: 'Entrada de dados' },
  { number: 15, field: 'structuredData', label: 'Os dados já estão estruturados (campos fixos)?', tip: 'Selecione: Sim, Parcial ou Não', feedsColumn: 'Dado estruturado?' },
  { number: 16, field: 'documentedRules', label: 'As regras de decisão são claras e documentadas?', tip: 'Selecione: Sim, Parcial ou Não', feedsColumn: 'Regra clara?' },
  { number: 17, field: 'bottlenecks', label: 'Onde o processo trava ou espera alguém?', tip: 'Filas de aprovação, resposta de fornecedor, conferência manual', feedsColumn: 'Exceção / gargalo' },
  { number: 18, field: 'errorImpact', label: 'O que acontece quando dá erro? Qual é o impacto?', tip: 'Multa, perda, ruptura, atraso, retrabalho, insatisfação do cliente', feedsColumn: 'Impacto do erro' },
  { number: 19, field: 'literalPainQuote', label: 'Qual é a dor, nas palavras do time? (frase literal)', tip: 'Anote entre aspas como a pessoa falou na entrevista', feedsColumn: 'Frase da dor' },
  { number: 20, field: 'seasonality', label: 'Tem pico ou sazonalidade?', tip: 'Ex.: fim do mês, segunda-feira, campanhas promocionais, safra', feedsColumn: 'Exceção / gargalo' },
  { number: 21, field: 'customHourlyCost', label: 'Custo-hora diferente da Capa (R$)? (opcional)', tip: 'Deixe em branco para usar o custo-hora padrão da aba Capa', feedsColumn: 'Custo/hora' },
  { number: 22, field: 'candidateSolution', label: 'Qual tipo de solução parece mais adequado?', tip: 'Selecione: Automação n8n, Agente de IA, Assistente Claude, Analytics / BI, Redesenho de processo ou Não se aplica', feedsColumn: 'Solução candidata' }
];
