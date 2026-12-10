import type { LiveQuestionSuggestion } from '../../types/discovery';

export type QuestionKind = 'time' | 'manual' | 'error' | 'cost' | 'customer' | 'solution' | 'topic' | 'filler';

export interface TypeQuestion {
  question: (clause: string, phrase: string) => string;
  reason: string;
  category: LiveQuestionSuggestion['category'];
}

/**
 * O que se pergunta sobre cada sinal da fala, por tipo de sessão. A detecção do sinal (tempo, manual, erro, custo,
 * cliente, solução) é a mesma em todos os tipos — só a pergunta muda: discovery usa Mom Test/JTBD/5 Porquês,
 * alinhamento pergunta decisão, responsável, prazo e bloqueio, e refinamento pergunta aceite, escopo, dependência
 * e estimativa. Entrevista usa as perguntas de discovery (quem entrevista continua sendo o PO).
 */
export const QUESTION_BY_TYPE: Record<QuestionKind, Record<'discovery' | 'alignment' | 'refinement', TypeQuestion>> = {
  time: {
    discovery: {
      question: () => 'Quando essa demora acontece, qual é o impacto no restante do trabalho e quem fica bloqueado?',
      reason: 'The Mom Test: rastrear o efeito real do tempo perdido no fluxo.',
      category: 'quantification'
    },
    alignment: {
      question: () => 'Quem é o responsável por resolver essa demora e qual é o prazo combinado?',
      reason: 'Alinhamento: sem responsável e prazo, a demora volta na próxima reunião.',
      category: 'owner'
    },
    refinement: {
      question: () => 'Qual critério de aceite mostra que essa demora foi resolvida e como ele é medido?',
      reason: 'Refinamento: o aceite precisa ser observável para a história ser verificável.',
      category: 'acceptance'
    }
  },
  manual: {
    discovery: {
      question: () => 'Quantas pessoas se envolvem nessa etapa manual e o que acontece quando alguém comete um erro?',
      reason: 'Quantificação do esforço operacional e do retrabalho.',
      category: 'quantification'
    },
    alignment: {
      question: () => 'Quem executa essa etapa manual hoje e o que acontece se essa pessoa ficar indisponível?',
      reason: 'Alinhamento: sem um responsável nomeado, ninguém leva a etapa adiante.',
      category: 'owner'
    },
    refinement: {
      question: () => 'O que entra no escopo desta etapa manual e o que fica fora dela?',
      reason: 'Refinamento: deixar o limite explícito evita que o escopo cresça sem querer.',
      category: 'scope'
    }
  },
  error: {
    discovery: {
      question: () => 'Na última vez que travou ou deu erro, qual foi o contorno exato que vocês fizeram para continuar?',
      reason: 'The Mom Test: identificar o comportamento de contorno (workaround) que comprova a dor.',
      category: 'mom_test'
    },
    alignment: {
      question: () => 'O que foi decidido sobre esse erro: quem resolve e até quando?',
      reason: 'Alinhamento: sem uma decisão registrada, o erro volta na próxima reunião.',
      category: 'decision'
    },
    refinement: {
      question: () => 'Qual é o comportamento esperado quando esse erro acontece e como ele é testado?',
      reason: 'Refinamento: o comportamento esperado e o teste são o critério de aceite.',
      category: 'acceptance'
    }
  },
  cost: {
    discovery: {
      question: () => 'Na última vez que isso aconteceu, qual foi a perda estimada e como vocês chegaram nesse número?',
      reason: 'Quantificação de impacto real para priorização.',
      category: 'quantification'
    },
    alignment: {
      question: () => 'Qual foi a decisão sobre essa perda: quem responde por ela e até quando?',
      reason: 'Alinhamento: a perda precisa de uma decisão e de um responsável.',
      category: 'decision'
    },
    refinement: {
      question: () => 'Como o custo dessa perda é medido e qual critério de aceite mostra que está sob controle?',
      reason: 'Refinamento: o custo precisa de uma medida e de um aceite para ser verificável.',
      category: 'acceptance'
    }
  },
  customer: {
    discovery: {
      question: () => 'Qual foi o último caso de reclamação disso? O que a pessoa disse, o que vocês responderam e o que aconteceu depois?',
      reason: 'Validação de risco e urgência na percepção de quem sofre o problema.',
      category: 'risk_validation'
    },
    alignment: {
      question: () => 'Quem ficou responsável por responder a essa reclamação e qual foi o prazo dado?',
      reason: 'Alinhamento: a reclamação precisa de um responsável e de um prazo.',
      category: 'owner'
    },
    refinement: {
      question: () => 'De quais partes do sistema essa reclamação depende para ser resolvida?',
      reason: 'Refinamento: dependências escondidas são a principal causa de atraso.',
      category: 'dependency'
    }
  },
  solution: {
    discovery: {
      question: () => 'O que vocês fazem hoje para contornar isso? Descreva o passo a passo da última vez e onde deu errado.',
      reason: 'Desafiar soluções prematuras para entender a real necessidade por trás do pedido.',
      category: 'premature_solution'
    },
    alignment: {
      question: () => 'O que ficou decidido sobre esse pedido: quem vai avaliar e até quando?',
      reason: 'Alinhamento: o pedido precisa de uma decisão, não só de uma opinião.',
      category: 'decision'
    },
    refinement: {
      question: () => 'Como esse pedido pode ser dividido em partes menores que entreguem valor sozinhas?',
      reason: 'Refinamento: histórias menores são mais fáceis de estimar e validar (INVEST).',
      category: 'scope'
    }
  },
  topic: {
    discovery: {
      question: (_clause, phrase) => `Pode me descrever com detalhes o último caso real em que você vivenciou essa situação de "${phrase}"?`,
      reason: 'The Mom Test: buscar fatos concretos do passado recente em vez de opiniões genéricas.',
      category: 'mom_test'
    },
    alignment: {
      question: (_clause, phrase) => `Sobre "${phrase}": o que já foi decidido e o que ainda está em aberto?`,
      reason: 'Alinhamento: sem uma decisão registrada, o assunto volta na próxima reunião.',
      category: 'decision'
    },
    refinement: {
      question: (_clause, phrase) => `Qual critério de aceite mostra que "${phrase}" está pronto?`,
      reason: 'Refinamento: o assunto precisa de um critério de aceite observável.',
      category: 'acceptance'
    }
  },
  filler: {
    discovery: {
      question: () => 'Que decisão, prazo ou meta da sua área foi afetada por isso na última vez? Me dê um exemplo recente.',
      reason: '5 Porquês: conectar o detalhe operacional ao objetivo da área.',
      category: 'five_whys'
    },
    alignment: {
      question: () => 'O que está bloqueando a decisão sobre isso e quem pode desbloquear?',
      reason: 'Alinhamento: o que trava a decisão precisa de um nome para desbloquear.',
      category: 'blocker'
    },
    refinement: {
      question: () => 'O que ainda é incerto na estimativa disso e o que falta para estimar?',
      reason: 'Refinamento: a incerteza declarada mostra onde falta conversar antes de começar.',
      category: 'estimate'
    }
  }
};
