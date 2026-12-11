import type { InterviewScriptQuestion } from '../../../types/discovery';

export const INTERVIEW_SCRIPT_PART_2: InterviewScriptQuestion[] = [
  // B5 — Dores, gargalos e custo do problema (15 min)
  {
    blockId: 'B5',
    blockTitle: 'B5. Dores, gargalos e custo do problema',
    blockMinutes: 15,
    number: '5.1',
    question: 'Onde o trabalho trava esperando aprovação, resposta de outra área, fornecedor ou loja?',
    whatToLookFor: 'Filas de espera, gargalos entre áreas e SLAs informais.',
    probing: 'Quanto tempo fica parado em média esperando essa resposta?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B5',
    blockTitle: 'B5. Dores, gargalos e custo do problema',
    blockMinutes: 15,
    number: '5.2',
    question: 'Quais erros ou retrabalhos acontecem todo mês? Qual foi o último erro caro ou desgastante?',
    whatToLookFor: 'Custo real do erro: multa, perda de mercadoria, pagamento errado, ruptura, reclamação de cliente.',
    probing: 'Quanto isso custou em dinheiro, tempo ou desgaste com cliente/fornecedor?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B5',
    blockTitle: 'B5. Dores, gargalos e custo do problema',
    blockMinutes: 15,
    number: '5.3',
    question: 'Quais perguntas a diretoria ou outras áreas fazem toda semana e que dão trabalho para responder?',
    whatToLookFor: 'Candidatos para assistente de IA / BI conversacional / relatórios automáticos.',
    probing: 'Quanto tempo alguém gasta para montar essa resposta quando pedem de última hora?',
    feedsTab: 'Oportunidades'
  },
  {
    blockId: 'B5',
    blockTitle: 'B5. Dores, gargalos e custo do problema',
    blockMinutes: 15,
    number: '5.4',
    question: 'Quais decisões importantes hoje são tomadas no sentimento porque o dado demora ou dá trabalho levantar?',
    whatToLookFor: 'Oportunidades de decisão assistida por IA ou alertas preditivos.',
    probing: 'Que informação você gostaria de receber pronta toda segunda-feira às 8h?',
    feedsTab: 'Oportunidades'
  },
  {
    blockId: 'B5',
    blockTitle: 'B5. Dores, gargalos e custo do problema',
    blockMinutes: 15,
    number: '5.5',
    question: 'Quando tem pico (fim de mês, promoção, sazonalidade, inventário), o que quebra primeiro?',
    whatToLookFor: 'Restrições de capacidade, horas extras e risco operacional em momentos críticos.',
    probing: 'Vocês fazem hora extra ou deixam atividade para trás nesses períodos?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B5',
    blockTitle: 'B5. Dores, gargalos e custo do problema',
    blockMinutes: 15,
    number: '5.6',
    question: 'Se a empresa crescer 30% no próximo ano sem contratar ninguém na sua área, o que inviabiliza a operação?',
    whatToLookFor: 'Processos que não escalam e justificam investimento imediato em automação.',
    probing: 'Qual tarefa teria que parar de ser manual para a área aguentar esse crescimento?',
    feedsTab: 'Oportunidades'
  },
  // B6 — Oportunidades e visão de futuro (15 min)
  {
    blockId: 'B6',
    blockTitle: 'B6. Oportunidades e visão de futuro',
    blockMinutes: 15,
    number: '6.1',
    question: 'Se você pudesse tirar 3 tarefas repetitivas da frente do seu time amanhã, quais seriam?',
    whatToLookFor: 'Desejo explícito do gestor; geralmente aponta quick wins com alta adesão.',
    probing: 'O que o time faria com as horas liberadas dessas 3 tarefas?',
    feedsTab: 'Oportunidades'
  },
  {
    blockId: 'B6',
    blockTitle: 'B6. Oportunidades e visão de futuro',
    blockMinutes: 15,
    number: '6.2',
    question: 'Onde um assistente de IA ajudaria mais hoje: responder dúvidas sobre regras internas, analisar documentos, preparar relatórios ou revisar exceções?',
    whatToLookFor: 'Separar casos de Assistente Claude, Agente de IA, Automação n8n e Analytics.',
    probing: 'Quem usaria esse assistente no dia a dia: analista, comprador, gerente de loja, atendimento?',
    feedsTab: 'Oportunidades'
  },
  {
    blockId: 'B6',
    blockTitle: 'B6. Oportunidades e visão de futuro',
    blockMinutes: 15,
    number: '6.3',
    question: 'Das hipóteses que trouxemos para testar com vocês, quais fazem sentido na prática e quais não param em pé?',
    whatToLookFor: 'Validar ou descartar com humildade as hipóteses preparadas antes da entrevista.',
    probing: 'O que impediria essa ideia de funcionar na rotina real de vocês?',
    feedsTab: 'Oportunidades'
  },
  {
    blockId: 'B6',
    blockTitle: 'B6. Oportunidades e visão de futuro',
    blockMinutes: 15,
    number: '6.4',
    question: 'Para as melhores oportunidades, qual seria o resultado ideal em 30 dias (piloto) e em 90 dias (escala)?',
    whatToLookFor: 'Critério de sucesso claro e escopo enxuto para a primeira entrega.',
    probing: 'Com qual loja, categoria, fornecedor ou equipe vale começar o piloto?',
    feedsTab: 'Oportunidades'
  },
  {
    blockId: 'B6',
    blockTitle: 'B6. Oportunidades e visão de futuro',
    blockMinutes: 15,
    number: '6.5',
    question: 'Em quais decisões a IA pode agir sozinha e onde precisa obrigatoriamente de aprovação humana?',
    whatToLookFor: 'Desenho de controle humano (human-in-the-loop) e alçadas de aprovação.',
    probing: 'Até que valor ou tipo de caso pode ir no automático sem alguém revisar?',
    feedsTab: 'Oportunidades'
  },
  // B7 — Riscos, governança e pessoas (5 min)
  {
    blockId: 'B7',
    blockTitle: 'B7. Riscos, governança e pessoas',
    blockMinutes: 5,
    number: '7.1',
    question: 'O que não pode dar errado de jeito nenhum se automatizarmos parte desses processos?',
    whatToLookFor: 'Riscos operacionais, fiscais, financeiros, jurídicos ou de imagem.',
    probing: 'Qual seria o plano de contingência se a automação falhar por duas horas?',
    feedsTab: 'Oportunidades'
  },
  {
    blockId: 'B7',
    blockTitle: 'B7. Riscos, governança e pessoas',
    blockMinutes: 5,
    number: '7.2',
    question: 'Como você imagina a reação do time? Quem na equipe seria o campeão para testar primeiro?',
    whatToLookFor: 'Resistência cultural, necessidade de treinamento e identificação do usuário-chave.',
    probing: 'Quem é a pessoa do time que mais gosta de testar ferramenta nova?',
    feedsTab: 'Ficha da Área'
  },
  {
    blockId: 'B7',
    blockTitle: 'B7. Riscos, governança e pessoas',
    blockMinutes: 5,
    number: '7.3',
    question: 'Existe alguma mudança prevista (troca de ERP, reestruturação, auditoria) que afete esses processos nos próximos meses?',
    whatToLookFor: 'Dependências externas que podem bloquear ou adiar uma iniciativa.',
    probing: 'Vale esperar essa mudança ou fazer uma solução rápida antes?',
    feedsTab: 'Oportunidades'
  },
  // B8 — Fechamento e próximos passos (5 min)
  {
    blockId: 'B8',
    blockTitle: 'B8. Fechamento e próximos passos',
    blockMinutes: 5,
    number: '8.1',
    question: 'Recapitular em voz alta os 3 principais processos e as 2 ou 3 oportunidades mais fortes identificadas na conversa.',
    whatToLookFor: 'Confirmação imediata do gestor de que o retrato está fiel.',
    probing: 'Se eu apresentar exatamente assim para a diretoria, representa bem a realidade da área?',
    feedsTab: 'Checklist'
  },
  {
    blockId: 'B8',
    blockTitle: 'B8. Fechamento e próximos passos',
    blockMinutes: 5,
    number: '8.2',
    question: 'Listar os documentos, relatórios ou exemplos de arquivos que ficaram de ser enviados após a reunião.',
    whatToLookFor: 'Responsável e data de entrega dos materiais pendentes.',
    probing: 'Quem do time consegue me mandar esses exemplos até amanhã?',
    feedsTab: 'Checklist'
  },
  {
    blockId: 'B8',
    blockTitle: 'B8. Fechamento e próximos passos',
    blockMinutes: 5,
    number: '8.3',
    question: 'Indicar quem devemos procurar se surgir dúvida de detalhe técnico ou de volume durante a consolidação.',
    whatToLookFor: 'Ponto focal operacional para validação rápida.',
    probing: 'Posso chamar essa pessoa direto no WhatsApp ou e-mail para tirar dúvidas pontuais?',
    feedsTab: 'Ficha da Área'
  },
  {
    blockId: 'B8',
    blockTitle: 'B8. Fechamento e próximos passos',
    blockMinutes: 5,
    number: '8.4',
    question: 'Tem algo importante sobre a rotina da área que eu não perguntei e deveria saber?',
    whatToLookFor: 'Pergunta final aberta; costuma revelar a dor mais política ou o problema que ninguém colocou no papel.',
    probing: 'Silêncio de 5 segundos após perguntar — deixe o entrevistado pensar.',
    feedsTab: 'Ficha da Área'
  }
];
