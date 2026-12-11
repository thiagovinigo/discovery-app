import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PrototypeView } from './PrototypeView';
import type { DiscoveryProject, MeetingSession } from '../types/discovery';

afterEach(cleanup);

const makeSession = (over: Partial<MeetingSession> = {}): MeetingSession => ({
  id: 's1',
  title: 'Entrevista Compras',
  date: '04/11/2026',
  durationSeconds: 0,
  participants: [],
  rawTranscript: [],
  summary: { tldr: '', mainTakeaways: [], actionItems: [], goldenQuotes: [] },
  liveQuestions: [],
  painPoints: [],
  jtbds: [],
  mindMapNodes: [],
  mindMapEdges: [],
  userFlowSteps: [],
  ...over
});

describe('PrototypeView (E12.3 & E12.6)', () => {
  it('avisa quando não há etapas na jornada para gerar o protótipo', () => {
    render(
      <PrototypeView
        session={makeSession()}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
      />
    );

    expect(screen.getByText(/protótipo é montado a partir das etapas da Jornada e do Story Map/i)).toBeTruthy();
  });

  it('exibe o wireframe navegável dentro de um iframe com sandbox, avisa quando é baixa fidelidade e permite exportar HTML e PDF', () => {
    const onGenerateOffline = vi.fn();
    const onGenerateAI = vi.fn();

    const session = makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-04T19:00:00Z',
        source: 'offline',
        screens: [
          {
            id: 'sc-1',
            stepNumber: 1,
            title: 'Consultar fornecedor',
            actor: 'Comprador',
            goal: 'Validar fornecedor',
            fields: ['Campo: Fornecedor'],
            primaryAction: 'Finalizar',
            secondaryActions: ['Salvar rascunho'],
            errorState: 'CNPJ inválido',
            storyTitles: ['Validar CNPJ']
          }
        ],
        html: '<!DOCTYPE html><html><body><h1>Wireframe</h1></body></html>'
      }
    });

    render(
      <PrototypeView
        session={session}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={onGenerateOffline}
        onGenerateAI={onGenerateAI}
      />
    );

    // Rotula claramente o que veio de regras (baixa fidelidade, sem IA)
    expect(screen.getByText(/Wireframe de baixa fidelidade \(gerado por regras locais, sem IA\)/i)).toBeTruthy();

    // O HTML roda exclusivamente dentro de um iframe com atributo sandbox
    const iframe = screen.getByTitle('Quadro isolado do protótipo') as HTMLIFrameElement;
    expect(iframe).toBeTruthy();
    expect(iframe.getAttribute('sandbox')).toBe('allow-scripts');

    expect(screen.getByRole('button', { name: /Baixar HTML/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Exportar PDF/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Gerar HTML com IA/i }));
    expect(onGenerateAI).toHaveBeenCalledTimes(1);
  });
});

describe('PrototypeView: download do HTML (correção nº 2 da auditoria)', () => {
  it('baixa a versão saneada do protótipo (sem script/on*)', async () => {
    const session = makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'smooth' }
      ],
      prototype: {
        generatedAt: '2026-11-04T19:00:00Z',
        source: 'ai',
        screens: [
          {
            id: 'sc-1',
            stepNumber: 1,
            title: 'Consultar fornecedor',
            actor: 'Comprador',
            goal: 'Validar fornecedor',
            fields: [],
            primaryAction: 'Finalizar',
            secondaryActions: ['Salvar rascunho'],
            storyTitles: []
          }
        ],
        html: '<!DOCTYPE html><html><body><h1>Wireframe</h1><script>alert(1)</script><button onclick="alert(2)">ok</button></body></html>'
      }
    });

    let captured: Blob | null = null;
    const createSpy = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
      captured = blob as Blob;
      return 'blob:fake';
    });
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      render(
        <PrototypeView
          session={session}
          projectName="Portal Compras"
          isGenerating={false}
          onGenerateOffline={vi.fn()}
          onGenerateAI={vi.fn()}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /Baixar HTML/i }));

      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(captured).not.toBeNull();
      const text = await captured!.text();
      expect(text).toContain('<h1>Wireframe</h1>');
      expect(text).not.toContain('<script');
      expect(text).not.toContain('onclick');
      expect(text).not.toContain('alert(1)');
    } finally {
      createSpy.mockRestore();
      revokeSpy.mockRestore();
      clickSpy.mockRestore();
    }
  });
});

describe('PrototypeView: versões do protótipo (Fase 1 — protótipo vivo)', () => {
  const screenV1 = {
    id: 'sc-1',
    stepNumber: 1,
    title: 'Consultar fornecedor',
    actor: 'Comprador',
    goal: 'Validar fornecedor',
    fields: ['Campo: Fornecedor'],
    primaryAction: 'Finalizar',
    secondaryActions: ['Salvar rascunho'],
    errorState: 'CNPJ inválido',
    storyTitles: ['Validar CNPJ']
  };
  const screenV2 = {
    ...screenV1,
    id: 'sc-2',
    title: 'Emitir pedido',
    goal: 'Emitir o pedido sem travar',
    fields: ['Campo: Pedido'],
    primaryAction: 'Emitir pedido',
    errorState: undefined,
    storyTitles: ['Emitir pedido']
  };
  const htmlV1 = '<!DOCTYPE html><html><body><h1>Wireframe v1</h1></body></html>';
  const htmlV2 = '<!DOCTYPE html><html><body><h1>Protótipo IA v2</h1></body></html>';

  const makeVersionedSession = (): MeetingSession =>
    makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-05T10:00:00.000Z',
        source: 'ai',
        screens: [screenV2],
        html: htmlV2
      },
      prototypeVersions: [
        {
          version: 1,
          generatedAt: '2026-11-04T19:00:00.000Z',
          source: 'offline',
          origin: 'geração inicial',
          screens: [screenV1],
          html: htmlV1
        },
        {
          version: 2,
          generatedAt: '2026-11-05T10:00:00.000Z',
          source: 'ai',
          origin: 'geração inicial',
          screens: [screenV2],
          html: htmlV2
        }
      ]
    });

  const renderVersioned = (onRestoreVersion = vi.fn()) => {
    render(
      <PrototypeView
        session={makeVersionedSession()}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onRestoreVersion={onRestoreVersion}
      />
    );
    return { onRestoreVersion };
  };

  const iframeHtml = () =>
    (screen.getByTitle('Quadro isolado do protótipo') as HTMLIFrameElement).getAttribute('srcdoc') ?? '';

  it('mostra o seletor de versões com origem e fonte, e trocar de versão mostra o html e o resumo daquela versão', () => {
    renderVersioned();

    expect(screen.getByRole('button', { name: /v1 · offline · geração inicial/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /v2 · ai · geração inicial/i })).toBeTruthy();

    // Começa na versão atual (v2).
    expect(iframeHtml()).toContain('Protótipo IA v2');
    expect(screen.getByText(/Emitir o pedido sem travar/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /v1 · offline · geração inicial/i }));

    expect(iframeHtml()).toContain('Wireframe v1');
    expect(screen.getByText(/Validar fornecedor/)).toBeTruthy();
    // Trocar de versão não apaga nada: a v2 continua no seletor.
    expect(screen.getByRole('button', { name: /v2 · ai · geração inicial/i })).toBeTruthy();
  });

  it('sessão legada (só prototype, sem versões) aparece como v1', () => {
    const session = makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-04T19:00:00.000Z',
        source: 'offline',
        screens: [screenV1],
        html: htmlV1
      }
    });

    render(
      <PrototypeView
        session={session}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onRestoreVersion={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: /v1 · offline · geração inicial/i })).toBeTruthy();
    expect(iframeHtml()).toContain('Wireframe v1');
  });

  it('restaurar pede confirmação em dois passos e chama onRestoreVersion com a versão escolhida', () => {
    const { onRestoreVersion } = renderVersioned();

    fireEvent.click(screen.getByRole('button', { name: /v1 · offline · geração inicial/i }));
    fireEvent.click(screen.getByRole('button', { name: /Restaurar esta versão/i }));

    // Primeiro passo não restaura: pede confirmação inline (nunca window.confirm).
    expect(onRestoreVersion).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Confirmar restauração da v1/i })).toBeTruthy();

    // Cancelar desiste sem restaurar.
    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));
    expect(onRestoreVersion).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Confirmar restauração da v1/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Restaurar esta versão/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar restauração da v1/i }));
    expect(onRestoreVersion).toHaveBeenCalledTimes(1);
    expect(onRestoreVersion).toHaveBeenCalledWith(1);
  });

  it('não oferece restaurar a versão atual', () => {
    renderVersioned();

    // Começa na v2, que é a atual: sem botão de restaurar.
    expect(screen.queryByRole('button', { name: /Restaurar esta versão/i })).toBeNull();
  });
});

describe('PrototypeView: comparação de versões (Fase 2 — protótipo vivo)', () => {
  const screenV1 = {
    id: 'sc-1',
    stepNumber: 1,
    title: 'Consultar fornecedor',
    actor: 'Comprador',
    goal: 'Validar fornecedor',
    fields: ['Campo: Fornecedor'],
    primaryAction: 'Finalizar',
    secondaryActions: ['Salvar rascunho'],
    errorState: 'CNPJ inválido',
    storyTitles: ['Validar CNPJ']
  };
  const screenV2 = {
    ...screenV1,
    id: 'sc-2',
    title: 'Emitir pedido',
    goal: 'Emitir o pedido sem travar',
    fields: ['Campo: Pedido'],
    primaryAction: 'Emitir pedido',
    errorState: undefined,
    storyTitles: ['Emitir pedido']
  };
  const htmlV1 = '<!DOCTYPE html><html><body><h1>Wireframe v1</h1></body></html>';
  const htmlV2 = '<!DOCTYPE html><html><body><h1>Protótipo IA v2</h1></body></html>';

  const makeVersionedSession = (): MeetingSession =>
    makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-05T10:00:00.000Z',
        source: 'ai',
        screens: [screenV2],
        html: htmlV2
      },
      prototypeVersions: [
        {
          version: 1,
          generatedAt: '2026-11-04T19:00:00.000Z',
          source: 'offline',
          origin: 'geração inicial',
          screens: [screenV1],
          html: htmlV1
        },
        {
          version: 2,
          generatedAt: '2026-11-05T10:00:00.000Z',
          source: 'ai',
          origin: 'geração inicial',
          screens: [screenV2],
          html: htmlV2
        }
      ]
    });

  const renderVersioned = () =>
    render(
      <PrototypeView
        session={makeVersionedSession()}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onRestoreVersion={vi.fn()}
      />
    );

  it('botão "Comparar versões" abre a comparação e "Voltar ao protótipo" fecha', () => {
    renderVersioned();

    fireEvent.click(screen.getByRole('button', { name: /Comparar versões/i }));

    expect(screen.getByRole('heading', { name: /Comparar versões/i })).toBeTruthy();
    expect(screen.getByText(/Tela 1 alterada/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Voltar ao protótipo/i }));

    expect(screen.queryByRole('heading', { name: /Comparar versões/i })).toBeNull();
    expect(screen.getByText(/Protótipo Navegável/i)).toBeTruthy();
  });

  it('com uma só versão, a comparação mostra o estado vazio em vez de conteúdo fictício', () => {
    const session = makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-04T19:00:00.000Z',
        source: 'offline',
        screens: [screenV1],
        html: htmlV1
      }
    });

    render(
      <PrototypeView
        session={session}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onRestoreVersion={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Comparar versões/i }));
    expect(screen.getByText(/a comparação precisa de pelo menos 2 versões/i)).toBeTruthy();
  });
});

describe('PrototypeView: chat do protótipo (Fase 3 — protótipo vivo)', () => {
  const screenV1 = {
    id: 'sc-1',
    stepNumber: 1,
    title: 'Consultar fornecedor',
    actor: 'Comprador',
    goal: 'Validar fornecedor',
    fields: ['Campo: Fornecedor'],
    primaryAction: 'Finalizar',
    secondaryActions: ['Salvar rascunho'],
    errorState: 'CNPJ inválido',
    storyTitles: ['Validar CNPJ']
  };
  const htmlV1 = '<!DOCTYPE html><html><body><h1>Wireframe v1</h1></body></html>';

  const makeProject = (session: MeetingSession): DiscoveryProject => ({
    id: 'proj-1',
    name: 'Portal Compras',
    description: 'Portal de compras para fornecedores',
    createdAt: '2026-11-04',
    updatedAt: '2026-12-10',
    sessions: [session],
    okrs: [],
    epics: [],
    prd: {
      id: 'prd-1',
      title: 'PRD',
      version: '0.1',
      lastUpdated: '04/11/2026',
      problemStatement: '',
      targetAudience: '',
      valueProposition: '',
      inScope: [],
      outOfScope: [],
      successMetrics: [],
      assumptions: [],
      risksAndMitigations: []
    },
    decisionLog: [],
    personas: [],
    leanCanvas: {
      problem: [],
      existingAlternatives: [],
      customerSegments: [],
      earlyAdopters: [],
      uniqueValueProposition: '',
      highLevelConcept: '',
      solution: [],
      channels: [],
      revenueStreams: [],
      costStructure: [],
      keyMetrics: [],
      unfairAdvantage: ''
    },
    bugReports: []
  });

  it('mostra o chat com o aviso offline e aplicar a proposta chama onApplyChatEdit com a tela renomeada', async () => {
    const session = makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-04T19:00:00.000Z',
        source: 'offline',
        screens: [screenV1],
        html: htmlV1
      }
    });
    const onApplyChatEdit = vi.fn();
    render(
      <PrototypeView
        session={session}
        projectName="Portal Compras"
        project={makeProject(session)}
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onRestoreVersion={vi.fn()}
        onApplyChatEdit={onApplyChatEdit}
      />
    );

    expect(screen.getByText(/Sem chave de IA: edição estruturada por regras locais/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Mensagem para o chat do protótipo/i), {
      target: { value: 'renomeie a tela Consultar fornecedor para Consulta de fornecedores' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar/i }));

    expect(await screen.findByText(/Proposta de alteração/i)).toBeTruthy();
    expect(screen.getByText('Tela 1 alterada: título alterado')).toBeTruthy();
    expect(onApplyChatEdit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Aplicar alteração/i }));
    expect(onApplyChatEdit).toHaveBeenCalledTimes(1);
    expect(onApplyChatEdit.mock.calls[0][0].screens[0].title).toBe('Consulta de fornecedores');
  });

  it('sem o projeto, o chat não aparece (a tela do protótipo continua igual)', () => {
    const session = makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-04T19:00:00.000Z',
        source: 'offline',
        screens: [screenV1],
        html: htmlV1
      }
    });
    render(
      <PrototypeView
        session={session}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onRestoreVersion={vi.fn()}
      />
    );

    expect(screen.queryByLabelText(/Mensagem para o chat do protótipo/i)).toBeNull();
    expect(screen.getByText(/Protótipo Navegável/i)).toBeTruthy();
  });
});

describe('PrototypeView: backlog nos dois sentidos (Fase 4 — protótipo vivo)', () => {
  const screenV1 = {
    id: 'sc-1',
    stepNumber: 1,
    title: 'Consultar fornecedor',
    actor: 'Comprador',
    goal: 'Validar fornecedor',
    fields: ['Campo: Fornecedor'],
    primaryAction: 'Finalizar',
    secondaryActions: ['Salvar rascunho'],
    errorState: 'CNPJ inválido',
    storyTitles: ['Validar CNPJ']
  };
  const screenV2 = {
    ...screenV1,
    id: 'sc-2',
    title: 'Emitir pedido',
    goal: 'Emitir o pedido sem travar',
    fields: ['Campo: Pedido'],
    primaryAction: 'Emitir pedido',
    errorState: undefined,
    storyTitles: ['Emitir pedido']
  };
  const htmlV1 = '<!DOCTYPE html><html><body><h1>Wireframe v1</h1></body></html>';
  const htmlV2 = '<!DOCTYPE html><html><body><h1>Protótipo IA v2</h1></body></html>';

  const makeVersionedSession = (over: Partial<MeetingSession> = {}): MeetingSession =>
    makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-05T10:00:00.000Z',
        source: 'ai',
        screens: [screenV2],
        html: htmlV2
      },
      prototypeVersions: [
        { version: 1, generatedAt: '2026-11-04T19:00:00.000Z', source: 'offline', origin: 'geração inicial', screens: [screenV1], html: htmlV1 },
        { version: 2, generatedAt: '2026-11-05T10:00:00.000Z', source: 'ai', origin: 'geração inicial', screens: [screenV2], html: htmlV2 }
      ],
      ...over
    });

  const renderVersioned = (over: Partial<MeetingSession> = {}, handlers: { onProposeToBacklog?: () => void; onRegenerateStaleScreen?: (screenId: string) => void } = {}) => {
    const onProposeToBacklog = vi.fn(handlers.onProposeToBacklog ?? (() => {}));
    const onRegenerateStaleScreen = vi.fn(handlers.onRegenerateStaleScreen ?? (() => {}));
    render(
      <PrototypeView
        session={makeVersionedSession(over)}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onRestoreVersion={vi.fn()}
        onProposeToBacklog={onProposeToBacklog}
        onRegenerateStaleScreen={onRegenerateStaleScreen}
      />
    );
    return { onProposeToBacklog, onRegenerateStaleScreen };
  };

  it('mostra "Propor ao backlog" quando a versão atual difere da anterior e chama o handler', () => {
    const { onProposeToBacklog } = renderVersioned();

    const button = screen.getByRole('button', { name: /Propor ao backlog/ });
    expect(button).toBeTruthy();
    fireEvent.click(button);
    expect(onProposeToBacklog).toHaveBeenCalledTimes(1);
  });

  it('não mostra "Propor ao backlog" com uma só versão', () => {
    const session = makeSession({
      userFlowSteps: [
        { id: 'st-1', stepNumber: 1, title: 'Consultar fornecedor', actor: 'Comprador', systemAction: '', frictionLevel: 'critical' }
      ],
      prototype: {
        generatedAt: '2026-11-04T19:00:00.000Z',
        source: 'offline',
        screens: [screenV1],
        html: htmlV1
      }
    });
    render(
      <PrototypeView
        session={session}
        projectName="Portal Compras"
        isGenerating={false}
        onGenerateOffline={vi.fn()}
        onGenerateAI={vi.fn()}
        onProposeToBacklog={vi.fn()}
      />
    );

    expect(screen.queryByRole('button', { name: /Propor ao backlog/ })).toBeNull();
  });

  it('tela desatualizada mostra o aviso com o motivo e regenera ao clicar', () => {
    const { onRegenerateStaleScreen } = renderVersioned({
      prototypeStaleScreens: [{ screenId: 'sc-2', storyTitle: 'Emitir pedido', reason: 'deleted' }]
    });

    expect(screen.getByRole('button', { name: /Tela 1: Emitir pedido.*desatualizada/ })).toBeTruthy();
    expect(screen.getByText('Tela desatualizada')).toBeTruthy();
    expect(screen.getByText(/a história "Emitir pedido" foi excluída do backlog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Regenerar tela desatualizada/i }));
    expect(onRegenerateStaleScreen).toHaveBeenCalledTimes(1);
    expect(onRegenerateStaleScreen).toHaveBeenCalledWith('sc-2');
  });

  it('tela com história renomeada mostra o título novo no aviso', () => {
    renderVersioned({
      prototypeStaleScreens: [{ screenId: 'sc-2', storyTitle: 'Emitir pedido', reason: 'renamed', newTitle: 'Emitir pedido de compra' }]
    });

    expect(screen.getByText(/foi renomeada para "Emitir pedido de compra"/i)).toBeTruthy();
  });
});
