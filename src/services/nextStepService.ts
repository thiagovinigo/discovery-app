import type { AppView } from '../components/Sidebar';
import type { DiscoveryProject, MeetingSession, UserStory } from '../types/discovery';
import type { PendingReview } from '../state/pendingReviewStore';
import { verifyStory } from './verificationService';

export type StageId = 'visao' | 'captura' | 'analise' | 'backlog' | 'entrega';
export type StageStatus = 'done' | 'current' | 'todo';

export interface StageProgress {
  id: StageId;
  label: string;
  status: StageStatus;
  /** Detalhe derivado dos dados (contagens reais), para a etapa dizer onde o PO está. */
  detail: string;
}

export interface NextStep {
  id: string;
  title: string;
  /** Por que este é o próximo passo, em uma frase. */
  why: string;
  cta: string;
  view: AppView;
}

const STAGE_LABELS: Record<StageId, string> = {
  visao: 'Visão',
  captura: 'Captura',
  analise: 'Análise',
  backlog: 'Backlog',
  entrega: 'Entrega'
};

const sessionsOf = (project: DiscoveryProject): MeetingSession[] => project.sessions ?? [];
const storiesOf = (project: DiscoveryProject): UserStory[] => {
  const stories: UserStory[] = [];
  for (const epic of project.epics ?? []) {
    for (const feature of epic.features ?? []) {
      stories.push(...(feature.userStories ?? []));
    }
  }
  return stories;
};

const hasVision = (project: DiscoveryProject): boolean =>
  (project.stakeholders ?? []).length > 0 && (project.prd?.valueProposition ?? '').trim().length > 0;

const hasTranscript = (project: DiscoveryProject): boolean =>
  sessionsOf(project).some(s => (s.rawTranscript ?? []).length > 0);

const hasAnalysis = (project: DiscoveryProject): boolean =>
  sessionsOf(project).some(s =>
    (s.mindMapNodes ?? []).some(n => n.type !== 'root') || !!s.minutes
  );

const hasRefinedOrReadyStory = (project: DiscoveryProject): boolean =>
  storiesOf(project).some(s => !!s.refinement || verifyStory(s).ready);

/**
 * Progresso das 5 etapas do fluxo do PO, derivado só do estado real do projeto:
 * visão (stakeholders + proposta de valor), captura (falas transcritas), análise
 * (nós no mapa mental ou ata), backlog (histórias) e entrega (história refinada
 * ou pronta para dev). A primeira etapa não concluída é a atual; as anteriores
 * estão concluídas e as posteriores, a fazer. Sem dados, nada é inventado.
 */
export function stageProgress(project: DiscoveryProject): StageProgress[] {
  const stakeholderCount = (project.stakeholders ?? []).length;
  const transcriptCount = sessionsOf(project).reduce((acc, s) => acc + (s.rawTranscript ?? []).length, 0);
  const mindMapCount = sessionsOf(project).reduce(
    (acc, s) => acc + (s.mindMapNodes ?? []).filter(n => n.type !== 'root').length, 0
  );
  const stories = storiesOf(project);
  const refinedCount = stories.filter(s => !!s.refinement || verifyStory(s).ready).length;

  const done: Record<StageId, boolean> = {
    visao: hasVision(project),
    captura: hasTranscript(project),
    analise: hasAnalysis(project),
    backlog: stories.length > 0,
    entrega: refinedCount > 0
  };

  const details: Record<StageId, string> = {
    visao: stakeholderCount === 0
      ? 'Nenhum stakeholder cadastrado'
      : (project.prd?.valueProposition ?? '').trim()
        ? `${stakeholderCount} stakeholder${stakeholderCount === 1 ? '' : 's'} · proposta de valor preenchida`
        : `${stakeholderCount} stakeholder${stakeholderCount === 1 ? '' : 's'} · proposta de valor pendente`,
    captura: transcriptCount === 0 ? 'Nenhuma fala capturada' : `${transcriptCount} falas transcritas`,
    analise: mindMapCount === 0 ? 'Nenhum nó no mapa mental' : `${mindMapCount} nós no mapa mental`,
    backlog: stories.length === 0 ? 'Nenhuma história' : `${stories.length} ${stories.length === 1 ? 'história' : 'histórias'}`,
    entrega: refinedCount === 0 ? 'Nenhuma história refinada ou pronta' : `${refinedCount} ${refinedCount === 1 ? 'história refinada ou pronta' : 'histórias refinadas ou prontas'}`
  };

  const ids: StageId[] = ['visao', 'captura', 'analise', 'backlog', 'entrega'];
  const firstOpen = ids.findIndex(id => !done[id]);
  return ids.map((id, i) => ({
    id,
    label: STAGE_LABELS[id],
    status: done[id] ? 'done' : i === firstOpen ? 'current' : 'todo',
    detail: details[id]
  }));
}

/**
 * O único próximo passo do PO, na ordem do fluxo — do estado real do projeto,
 * sem inventar nada. Propostas pendentes de revisão passam na frente de tudo:
 * nada entra no backlog sem o aceite do PO.
 */
export function nextStep(project: DiscoveryProject, pendingReview?: PendingReview | null): NextStep {
  const proposals = pendingReview?.proposals ?? [];
  if (proposals.length > 0) {
    return {
      id: 'review-proposals',
      title: `Revise as ${proposals.length} propostas para o backlog`,
      why: 'A última reunião gerou propostas. Nada entra no backlog sem o seu aceite.',
      cta: 'Revisar propostas',
      view: 'backlog'
    };
  }

  const stakeholders = project.stakeholders ?? [];
  if (stakeholders.length === 0) {
    return {
      id: 'add-stakeholders',
      title: 'Cadastre as pessoas que você vai entrevistar',
      why: 'A entrevista precisa de gente de verdade: sem stakeholders, não há quem ouvir.',
      cta: 'Cadastrar stakeholders',
      view: 'stakeholders'
    };
  }

  if (!(project.prd?.valueProposition ?? '').trim()) {
    return {
      id: 'fill-vision',
      title: 'Descreva a visão do produto com o Copiloto',
      why: 'O Copiloto Entrevistador preenche a proposta de valor e o público-alvo em 10 perguntas.',
      cta: 'Preencher com o Copiloto',
      view: 'interview'
    };
  }

  const sessions = sessionsOf(project);
  if (sessions.length === 0) {
    return {
      id: 'create-room',
      title: 'Crie a primeira sala e grave a entrevista',
      why: 'O discovery começa ouvindo: microfone ao vivo, captura de aba ou transcrição importada.',
      cta: 'Criar a primeira sala',
      view: 'live_room'
    };
  }

  if (!hasTranscript(project)) {
    return {
      id: 'capture-first-talk',
      title: 'Grave ou importe a primeira conversa',
      why: 'A sala existe, mas ainda não tem falas. Sem falas, não há tópicos, mapa nem backlog.',
      cta: 'Ir para a sala',
      view: 'live_room'
    };
  }

  if (!hasAnalysis(project)) {
    return {
      id: 'analyze-talk',
      title: 'Analise a conversa para extrair tópicos e o mapa mental',
      why: 'As falas já estão lá. A análise tira dores, JTBDs e perguntas do que foi dito — e cria o mapa mental.',
      cta: 'Analisar agora',
      view: 'live_room'
    };
  }

  // Os poderes da IA depois da entrevista: questionar, revisar e prototipar.
  // O guia leva o PO a eles, na ordem em que aparecem — não direto ao backlog.
  const unanswered = sessionsOf(project).flatMap(s => (s.liveQuestions ?? []).filter(q => !q.asked));
  if (unanswered.length > 0) {
    return {
      id: 'answer-questions',
      title: `Responda às ${unanswered.length} perguntas que a IA gerou`,
      why: 'A IA criou perguntas durante e depois da conversa, ancoradas nas falas. Cada resposta vira evidência.',
      cta: 'Ver as perguntas',
      view: 'live_room'
    };
  }

  const needsReview = sessionsOf(project).some(s =>
    ((s.painPoints ?? []).length > 0 || (s.jtbds ?? []).length > 0) &&
    (s.guidedReview?.decisions ?? []).length === 0
  );
  if (needsReview) {
    return {
      id: 'review-with-copilot',
      title: 'Revise junto com o copiloto',
      why: 'Confirme ou conteste cada dor e JTBD com o copiloto — e veja o mapa mental que nasceu da conversa.',
      cta: 'Revisar com o copiloto',
      view: 'live_room'
    };
  }

  const needsPrototype = sessionsOf(project).some(s =>
    (s.userFlowSteps ?? []).length > 0 && !s.prototype
  );
  if (needsPrototype) {
    return {
      id: 'generate-prototype',
      title: 'Gere as telas do protótipo a partir da conversa',
      why: 'A IA monta o wireframe navegável a partir da jornada e do story map — as telas nascem do que foi ouvido.',
      cta: 'Gerar as telas',
      view: 'live_room'
    };
  }

  const stories = storiesOf(project);
  if (stories.length === 0) {
    return {
      id: 'generate-backlog',
      title: 'Gere o backlog a partir das reuniões',
      why: 'As dores e os JTBDs já foram mapeados. Agora eles viram épicos e histórias.',
      cta: 'Gerar o backlog',
      view: 'backlog'
    };
  }

  if (!hasRefinedOrReadyStory(project)) {
    return {
      id: 'refine-story',
      title: 'Refine a primeira história (3Ws + aceite)',
      why: 'O backlog existe, mas nenhuma história está refinada. Refine uma para deixá-la pronta para dev.',
      cta: 'Refinar história',
      view: 'backlog'
    };
  }

  return {
    id: 'export-docs',
    title: 'Exporte PRD, SPEC e os demais documentos',
    why: 'O backlog está refinado. Os documentos são gerados dos dados reais do projeto.',
    cta: 'Ver os documentos',
    view: 'documentation'
  };
}
