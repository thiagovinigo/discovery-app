import type { InterviewScriptQuestion } from '../../../types/discovery';

// =============================================================================================
// 2. Roteiro 2h por Área (40 perguntas em 8 blocos de tempo = 120 minutos)
// =============================================================================================

export const INTERVIEW_SCRIPT_PART_1: InterviewScriptQuestion[] = [
  // B1 — Abertura e combinados (10 min)
  {
    blockId: 'B1',
    blockTitle: 'B1. Abertura e combinados',
    blockMinutes: 10,
    number: '1.1',
    question: 'Explicar o objetivo do discovery: mapear processos, identificar oportunidades de IA e automação e montar o plano de 90 dias.',
    whatToLookFor: 'Alinhar expectativa: não é auditoria nem corte de pessoas; é liberar tempo de trabalho repetitivo.',
    probing: 'Ficou claro o objetivo? Alguma preocupação antes de começarmos?',
    feedsTab: '—'
  },
  {
    blockId: 'B1',
    blockTitle: 'B1. Abertura e combinados',
    blockMinutes: 10,
    number: '1.2',
    question: 'Combinar a gravação da conversa: no presencial, ativar o Plaud na mesa; no remoto, ativar o Granola. Explicar que o áudio vira transcrição para preencher o diagnóstico sem perder detalhes.',
    whatToLookFor: 'Consentimento explícito dos participantes antes de começar a gravar. Se alguém não autorizar, seguir só com anotador humano.',
    probing: 'Tudo bem gravarmos a conversa apenas para fins do diagnóstico?',
    feedsTab: 'Checklist'
  },
  {
    blockId: 'B1',
    blockTitle: 'B1. Abertura e combinados',
    blockMinutes: 10,
    number: '1.3',
    question: 'Confirmar a agenda das 2 horas e quem está na sala (cargo e papel de cada pessoa).',
    whatToLookFor: 'Garantir que há visão de gestão e visão de execução real do processo.',
    probing: 'Tem algum processo importante da área que ninguém aqui executa diretamente?',
    feedsTab: 'Ficha da Área'
  },
  {
    blockId: 'B1',
    blockTitle: 'B1. Abertura e combinados',
    blockMinutes: 10,
    number: '1.4',
    question: 'Combinar a regra do jogo: exemplos reais, números aproximados quando não houver exatos e mostrar a tela quando possível.',
    whatToLookFor: 'Permissão para pedir tela compartilhada e exemplos concretos.',
    probing: 'Podemos abrir um exemplo real quando chegarmos nos processos?',
    feedsTab: '—'
  },
  // B2 — Contexto e estratégia da área (15 min)
  {
    blockId: 'B2',
    blockTitle: 'B2. Contexto e estratégia da área',
    blockMinutes: 15,
    number: '2.1',
    question: 'Qual é a missão da área dentro da operação e o que ela entrega para as outras áreas ou para o cliente final?',
    whatToLookFor: 'Papel da área na cadeia de valor (compra, estoque, loja, financeiro, atendimento etc.).',
    probing: 'Quem é o principal cliente interno da sua área? O que acontece se a sua área parar por um dia?',
    feedsTab: 'Ficha da Área'
  },
  {
    blockId: 'B2',
    blockTitle: 'B2. Contexto e estratégia da área',
    blockMinutes: 15,
    number: '2.2',
    question: 'Quais são os 3 a 5 indicadores pelos quais a área é cobrada? Qual é a meta e o resultado atual de cada um?',
    whatToLookFor: 'KPIs reais com número: margem, ruptura, perda, SLA, produtividade, DSO, NPS, giro.',
    probing: 'Qual desses indicadores mais tira o sono da diretoria hoje?',
    feedsTab: 'Ficha da Área'
  },
  {
    blockId: 'B2',
    blockTitle: 'B2. Contexto e estratégia da área',
    blockMinutes: 15,
    number: '2.3',
    question: 'Como o time está organizado hoje? Quantas pessoas em cada função e onde ficam (matriz, CD, lojas)?',
    whatToLookFor: 'Tamanho do time, distribuição por função, turnos e concentração de pessoas em tarefas operacionais.',
    probing: 'Onde tem mais gente fazendo o mesmo tipo de tarefa todos os dias?',
    feedsTab: 'Ficha da Área'
  },
  {
    blockId: 'B2',
    blockTitle: 'B2. Contexto e estratégia da área',
    blockMinutes: 15,
    number: '2.4',
    question: 'Quais são as metas ou projetos prioritários da área para os próximos 6 a 12 meses?',
    whatToLookFor: 'Crescimento planejado, abertura de lojas, troca de sistema, redução de custo, auditoria.',
    probing: 'O que precisa dar certo este ano para a área entregar a meta?',
    feedsTab: 'Ficha da Área'
  },
  {
    blockId: 'B2',
    blockTitle: 'B2. Contexto e estratégia da área',
    blockMinutes: 15,
    number: '2.5',
    question: 'A área já usa alguma automação, robô, ChatGPT, Claude ou ferramenta de IA hoje, mesmo que informal?',
    whatToLookFor: 'Maturidade digital, iniciativas existentes, uso informal de IA e campeões internos.',
    probing: 'O que funcionou e o que foi abandonado? Por quê?',
    feedsTab: 'Ficha da Área'
  },
  // B3 — Mapa de processos (40 min)
  {
    blockId: 'B3',
    blockTitle: 'B3. Mapa de processos',
    blockMinutes: 40,
    number: '3.1',
    question: 'Quais são os 5 a 8 processos principais que consomem a maior parte do tempo do time toda semana?',
    whatToLookFor: 'Lista inicial de processos candidatos para abrir ficha na aba Processos.',
    probing: 'Se você somar esses processos, eles explicam mais da metade da semana do time?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B3',
    blockTitle: 'B3. Mapa de processos',
    blockMinutes: 40,
    number: '3.2',
    question: 'Dos processos listados, quais são os 3 que mais consomem horas, geram erro ou atrasam decisões? Vamos abrir a ficha de cada um.',
    whatToLookFor: 'Priorizar os 3 a 5 processos que terão ficha completa preenchida na aba Processos.',
    probing: 'Se pudéssemos resolver só dois processos nos próximos 60 dias, quais seriam?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B3',
    blockTitle: 'B3. Mapa de processos',
    blockMinutes: 40,
    number: '3.3',
    question: 'Para cada processo prioritário: como começa (gatilho), quais são os passos do início ao fim e qual é a entrega final?',
    whatToLookFor: 'Fluxo real passo a passo, não o fluxo ideal.',
    probing: 'Me conta o último caso real que aconteceu ontem ou esta semana.',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B3',
    blockTitle: 'B3. Mapa de processos',
    blockMinutes: 40,
    number: '3.4',
    question: 'Você pode compartilhar a tela por 5 minutos e mostrar um caso real desse processo acontecendo?',
    whatToLookFor: 'Cliques manuais, copiar e colar entre sistemas, planilhas paralelas, leitura de PDF/e-mail/WhatsApp.',
    probing: 'Por que você precisou abrir essa outra tela ou planilha aqui?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B3',
    blockTitle: 'B3. Mapa de processos',
    blockMinutes: 40,
    number: '3.5',
    question: 'Com que frequência esse processo roda, qual é o volume por mês, quanto tempo leva cada execução e quantas pessoas fazem?',
    whatToLookFor: 'Os 4 números obrigatórios: frequência, volume mensal, minutos por execução e pessoas envolvidas.',
    probing: 'Em dia de pico ou fechamento, esse volume muda quanto?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B3',
    blockTitle: 'B3. Mapa de processos',
    blockMinutes: 40,
    number: '3.6',
    question: 'Que percentual dos casos segue o caminho padrão e que percentual vira exceção? O que causa a exceção?',
    whatToLookFor: 'Taxa de exceção e complexidade do caso difícil.',
    probing: 'De cada 10 casos, quantos vão direto sem precisar perguntar para ninguém?',
    feedsTab: 'Processos'
  },
  {
    blockId: 'B3',
    blockTitle: 'B3. Mapa de processos',
    blockMinutes: 40,
    number: '3.7',
    question: 'As regras de decisão desse processo estão escritas em algum lugar ou estão na cabeça das pessoas mais experientes?',
    whatToLookFor: 'Se a regra é clara (automação n8n) ou exige interpretação e contexto (agente/assistente de IA).',
    probing: 'Uma pessoa nova no time consegue executar em quanto tempo?',
    feedsTab: 'Processos'
  },
  // B4 — Dados, sistemas e integrações (15 min)
  {
    blockId: 'B4',
    blockTitle: 'B4. Dados, sistemas e integrações',
    blockMinutes: 15,
    number: '4.1',
    question: 'Quais sistemas, portais e planilhas o time abre todos os dias para trabalhar?',
    whatToLookFor: 'ERP, WMS, PDV, CRM, BI, portais de fornecedores/bancos, planilhas críticas, WhatsApp, e-mail.',
    probing: 'Tem alguma planilha que, se corromper hoje, para a área?',
    feedsTab: 'Sistemas e Dados'
  },
  {
    blockId: 'B4',
    blockTitle: 'B4. Dados, sistemas e integrações',
    blockMinutes: 15,
    number: '4.2',
    question: 'Onde o time precisa copiar informação de um lugar e digitar em outro?',
    whatToLookFor: 'Integrações inexistentes que viram trabalho manual de digitação ou conciliação.',
    probing: 'Quantas vezes por dia alguém faz esse copiar e colar?',
    feedsTab: 'Sistemas e Dados'
  },
  {
    blockId: 'B4',
    blockTitle: 'B4. Dados, sistemas e integrações',
    blockMinutes: 15,
    number: '4.3',
    question: 'Quais informações chegam em formato desestruturado: PDF, foto, nota fiscal, áudio, WhatsApp ou texto livre de e-mail?',
    whatToLookFor: 'Candidatos diretos para agentes de IA com leitura e interpretação de documentos ou mensagens.',
    probing: 'Quem lê esses arquivos hoje e o que faz com a informação depois?',
    feedsTab: 'Sistemas e Dados'
  },
  {
    blockId: 'B4',
    blockTitle: 'B4. Dados, sistemas e integrações',
    blockMinutes: 15,
    number: '4.4',
    question: 'De 1 a 5, quão confiáveis são os dados que vocês usam? Onde o dado vem errado, atrasado ou incompleto?',
    whatToLookFor: 'Qualidade de dados, cadastros sujos, divergência entre relatórios e necessidade de limpeza.',
    probing: 'Vocês confiam no número que sai do sistema ou conferem na planilha antes de decidir?',
    feedsTab: 'Sistemas e Dados'
  },
  {
    blockId: 'B4',
    blockTitle: 'B4. Dados, sistemas e integrações',
    blockMinutes: 15,
    number: '4.5',
    question: 'Esses sistemas têm API, exportação automática ou acesso a banco de dados? Quem é o dono técnico na TI ou fornecedor?',
    whatToLookFor: 'Viabilidade técnica de integração e quem precisa aprovar ou liberar acesso.',
    probing: 'Quando vocês precisam de um campo novo ou integração, quem faz e quanto tempo demora?',
    feedsTab: 'Sistemas e Dados'
  },
  {
    blockId: 'B4',
    blockTitle: 'B4. Dados, sistemas e integrações',
    blockMinutes: 15,
    number: '4.6',
    question: 'Algum processo lida com dados pessoais (CPF, nome, salário, saúde) ou informações confidenciais de preço e contrato?',
    whatToLookFor: 'Restrições de LGPD, sigilo comercial e governança de dados.',
    probing: 'Existe alguma política interna sobre onde esses dados podem circular?',
    feedsTab: 'Sistemas e Dados'
  },
];
