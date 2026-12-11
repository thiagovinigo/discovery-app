import type { DiscoveryChecklistItem } from '../../../types/discovery';

// =============================================================================================
// 1. Checklist de 17 Itens (Antes, Durante, Depois da Entrevista)
// =============================================================================================

export const DEFAULT_INTERVIEW_CHECKLIST: Omit<DiscoveryChecklistItem, 'owner' | 'status' | 'notes'>[] = [
  // ANTES (1 a 7)
  {
    number: 1,
    phase: 'Antes',
    item: 'Confirmar data, duração (2h) e participantes: o gestor e uma pessoa que executa o processo',
    why: 'O gestor conhece a estratégia; quem executa conhece o passo a passo real'
  },
  {
    number: 2,
    phase: 'Antes',
    item: 'Pedir o organograma e o tamanho do time',
    why: 'Evita gastar tempo da entrevista com perguntas básicas'
  },
  {
    number: 3,
    phase: 'Antes',
    item: 'Pedir os indicadores da área e o último resultado',
    why: 'Conecta as oportunidades às metas da área'
  },
  {
    number: 4,
    phase: 'Antes',
    item: 'Pedir os relatórios e planilhas usados no dia a dia',
    why: 'Planilhas críticas revelam trabalho manual e sistemas desconectados'
  },
  {
    number: 5,
    phase: 'Antes',
    item: 'Pedir a lista de sistemas e quem é o dono técnico de cada um',
    why: 'Adianta o preenchimento da aba Sistemas e Dados'
  },
  {
    number: 6,
    phase: 'Antes',
    item: 'Pedir 2 ou 3 exemplos reais de documentos do processo, sem dados pessoais',
    why: 'Ver o documento real mostra a dificuldade melhor que o relato'
  },
  {
    number: 7,
    phase: 'Antes',
    item: 'Preencher a Ficha da Área e anotar 3 hipóteses de oportunidade',
    why: 'Você entra na reunião preparado para testar hipóteses'
  },
  // DURANTE (8 a 12)
  {
    number: 8,
    phase: 'Durante',
    item: 'Combinar a gravação logo no início: Plaud no presencial, Granola no remoto (ou um anotador)',
    why: 'A gravação permite que a IA preencha a planilha depois e libera você para conduzir'
  },
  {
    number: 9,
    phase: 'Durante',
    item: 'Pedir para ver o processo rodando na tela por 5 minutos',
    why: 'O processo real quase sempre tem mais passos que o descrito'
  },
  {
    number: 10,
    phase: 'Durante',
    item: 'Preencher a ficha de cada processo citado, com volume, frequência e tempo',
    why: 'Sem número não há cálculo de horas nem de retorno'
  },
  {
    number: 11,
    phase: 'Durante',
    item: 'Anotar as frases literais das dores',
    why: 'Frases reais convencem a diretoria no relatório final'
  },
  {
    number: 12,
    phase: 'Durante',
    item: 'Fechar com o recap dos 3 achados e os documentos pendentes',
    why: 'Valida o entendimento na hora'
  },
  // DEPOIS (13 a 17)
  {
    number: 13,
    phase: 'Depois',
    item: 'Completar as fichas de processo e a aba Sistemas em até 24 horas (a IA preenche a partir da transcrição)',
    why: 'Depois de 24 horas você esquece os detalhes que não ficaram claros no áudio'
  },
  {
    number: 14,
    phase: 'Depois',
    item: 'Lançar as oportunidades com notas de 1 a 5',
    why: 'Alimenta o score, a matriz e o resumo automaticamente'
  },
  {
    number: 15,
    phase: 'Depois',
    item: 'Validar números e achados com o gestor por mensagem',
    why: 'Evita contestação na apresentação executiva'
  },
  {
    number: 16,
    phase: 'Depois',
    item: 'Atualizar o status na Ficha da Área',
    why: 'Mantém o controle de avanço do discovery'
  },
  {
    number: 17,
    phase: 'Depois',
    item: 'Agendar a validação de 15 minutos com o gestor',
    why: 'O gestor vira aliado da proposta'
  }
];
