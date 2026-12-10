# SPEC: Discovery ao Done — Especificação Técnica

> **Produto:** Discovery ao Done — segundo cérebro de Product Management
> **Público-alvo deste documento:** agente de codificação trabalhando neste repositório
> **Versão do app:** 0.0.0 (`package.json`)
> **Data desta revisão:** 09/12/2026
> **Branch:** `main`, commit `cf9e9a0`
> **Repositório:** https://github.com/thiagovinigo/discovery-app (público)

> **Nota de escopo:** este arquivo especifica o próprio discovery-app. O app também gera um SPEC **por projeto do usuário** (via `exportToAISpec`, em `src/services/exportService.ts`); esse SPEC gerado deriva só dos dados do projeto e mostra "Não informado" quando falta informação — não é este arquivo.

---

## 1. Stack e ferramentas

| Camada | Tecnologia e versão (`package.json`) |
|---|---|
| Linguagem | TypeScript `~6.0.2` (modo estrito; checagem via `tsconfig.app.json` e `tsconfig.node.json`) |
| UI | React `^19.2.8` + React DOM `^19.2.8` |
| Build/dev | Vite `^8.3.0` + `@vitejs/plugin-react` `^6.1.1` |
| Ícones | `lucide-react` `^1.58.0` |
| Efeitos | `canvas-confetti` `^1.9.4` |
| Testes | Vitest `^5.0.5`, jsdom `^30.1.3`, Testing Library (`@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^7.0.1`), `fake-indexeddb` `^6.2.6`, cobertura v8 (`@vitest/coverage-v8` `^5.0.5`) |
| Lint | Oxlint `^1.81.0` (não ESLint; config em `.oxlintrc.json`) |
| Tipos de teste | `@types/react` `^19.2.18`, `@types/react-dom` `^19.2.7`, `@types/node` `^24.13.3`, `@types/canvas-confetti` `^1.9.0` |

Não há backend, banco de dados servidor, router, gerenciador de estado externo nem dependência de CSS-in-JS. O app é 100% client-side.

### Comandos

```bash
npm install
npm run dev       # Vite dev server (http://localhost:5173)
npm run build     # tsc -b && vite build (o type-check faz parte do build)
npm run lint      # oxlint; alguns warnings antigos são esperados
npm test          # vitest run (jsdom + Testing Library + fake-indexeddb)
npm run coverage  # vitest run --coverage (cobertura só de src/services/**)
npm run preview   # pré-visualiza o build
npx vitest run src/services/noteService.test.ts   # um único arquivo de teste
```

`tsc -b` também checa os arquivos de teste, o que o Vitest não faz — rodar após escrever testes. Arquivos-fonte usam CRLF; manter ao editar com scripts.

---

## 2. Estrutura de diretórios

```text
discovery-app/
├── PRD.md / SPEC.md / BACKLOG.md / README.md / CLAUDE.md   # docs do produto (este arquivo é o SPEC)
├── index.html            # lang="pt-BR", título "Discovery ao Done | Segundo Cérebro para Product Discovery",
│                         # fontes Google: Plus Jakarta Sans + JetBrains Mono
├── vite.config.ts        # plugin React; testes jsdom em src/**/*.test.{ts,tsx}; cobertura só services
├── tsconfig.json         # arquivo de referências (app: tsconfig.app.json; node: tsconfig.node.json)
├── .oxlintrc.json        # config do lint
├── public/               # ativos estáticos
├── src/
│   ├── main.tsx          # entry point
│   ├── App.tsx           # 751 linhas — composição: estado + hooks extraídos + render das telas
│   ├── App.css / index.css
│   ├── assets/           # hero.png, react.svg, vite.svg
│   ├── components/       # 44 arquivos .tsx (+ 28 de teste): telas e painéis
│   ├── data/
│   │   └── agileKnowledgeData.ts   # conteúdo estático do Acervo de Métodos Ágeis
│   ├── services/         # 44 arquivos-fonte .ts (+ 40 de teste)
│   │   └── ai/           # types.ts, normalizers.ts, prompts.ts, heuristics.ts
│   ├── state/            # 10 arquivos .ts (+ testes): hooks e fábricas de ações
│   └── types/
│       └── discovery.ts  # 671 linhas — todo o modelo de dados
└── dist/ / node_modules/ / coverage/ / backup-projetos/   # gitignored
```

### Telas (`src/components/Sidebar.tsx` — `AppView`, 17 telas)

| Etapa | Telas (`AppView`) |
|---|---|
| Gestão | `projects` (lista/criação), `project_hub` (Hub do Projeto) |
| ETAPA 1 — Visão | `project_hub`, `stakeholders`, `notes` |
| ETAPA 2 — Captura | `agenda`, `live_room`, `meetings` |
| ETAPA 3 — Análise | `automation_discovery`, `brain_dashboard`, `product_audit` |
| ETAPA 4 — Backlog | `backlog`, `refine` |
| ETAPA 5 — Entrega | `documentation`, `agent_studio` |
| APOIO — Copiloto & Biblioteca | `interview`, `po_space`, `knowledge_hub` |

Componentes principais: `Sidebar.tsx` (único menu), `Header.tsx` (577 linhas), `LiveRoomView.tsx`, `DiscoveryToDoneView.tsx` (1.123 linhas — Backlog), `BacklogReviewPanel.tsx`, `BacklogHealthPanel.tsx`, `AgentStudioView.tsx` (814 linhas), `AutomationDiscoveryView.tsx`, `ProjectDocumentationView.tsx`, `POSpaceView.tsx`, `InterviewView.tsx`, `MeetingsView.tsx`, `SecondBrainDashboardView.tsx`, `ProductAuditView.tsx`, `AgileKnowledgeHubView.tsx`, `ProjectsHomeView.tsx`, `ProjectsListView.tsx`, `ProjectHubView.tsx`, `StakeholdersView.tsx`, `NotesView.tsx`, `AgendaView.tsx`, `RefineView.tsx`, `ApiKeyModal.tsx` (Configurações, chave, backup JSON), `LiveTranscriptionView.tsx`, `LiveQuestionPrompter.tsx`, `TopicsPanel.tsx`, `MindMapCanvas.tsx`, `UserFlowView.tsx`, `StoryMapView.tsx`, `PrototypeView.tsx`, `MinutesPanel.tsx`, `SessionClosingPanel.tsx`, `SessionFocusBar.tsx`, `SessionAgendaCard.tsx`, `SessionPeopleBar.tsx`, `SessionSourcePicker.tsx`, `AudioCaptureBar.tsx`, `AssistantPanel.tsx`, `AgentPanel.tsx`, `EvidencePanel.tsx`, `StorySliceDialog.tsx`, `ExampleResultNotice.tsx`, `NoticeToast.tsx`, `LiveSessionsManager.tsx`.

---

## 3. Os 5 pilares do produto no código

O norte do produto — melhor ferramenta de atualização, memória, assistência, questionamento e IA para o PO — mapeia para estas áreas do código. Priorizar trabalho nestas áreas antes de reorganização de telas.

| Pilar | Serviços e telas |
|---|---|
| Atualização | `backlogMerge.ts`, `backlogProposals.ts`, `slicingService.ts`, `backlogHistoryService.ts`, `sessionService.closeMeeting`, `exportService.exportToPRD/exportToAISpec` (+ `buildMindMapAndMemorySection`, E14.1), `mindMapService.proposeMindMapNodeToBacklog` (E14.2), `automationDiscoveryService.proposeAutomationOpportunitiesToBacklog` |
| Memória | `knowledgeService.ts` (busca local + semântica), `noteService.ts`, `minutesService.ts`, `mindMapService.ts`, `journeyService.ts`, `storyMapService.ts`, `backlogHistoryService.ts`, Decision Log em `types/discovery.ts` |
| Assistência | `assistantService.ts`, `interviewService.ts`, `meetingCopilotService.ts`, `agentService.ts` (14 agentes), `studioAgentService.ts` (5 agentes) |
| Questionamento | `topicService.ts`, `interviewQuestionService.ts`, `agendaDoubtService.ts`, `sessionService.setSessionFocus/proposeFocusQuestions`, `ai/heuristics.ts` |
| IA para o PO | `aiClient.ts` (`callAI`), `geminiClient.ts`, `openAiClient.ts`, `geminiService.ts` + `ai/` (prompts, normalizers, heuristics, types) |

---

## 4. Modelo de dados (`src/types/discovery.ts`)

### 4.1 Projeto

```typescript
interface DiscoveryProject {
  id: string; name: string; description: string;
  createdAt: string; updatedAt: string;          // ISO-8601
  activeSessionId?: string;
  sessions: MeetingSession[];
  okrs: OKR[];
  epics: Epic[];                                  // Epic → Feature → UserStory → TechnicalTask
  prd: PRDDocument;
  leanCanvas: LeanCanvas;
  decisionLog: DecisionLogEntry[];
  personas?: PersonaItem[];
  bugReports?: BugReportItem[];
  stakeholders?: Stakeholder[];
  notes?: ProjectNote[];
  scheduledMeetings?: ScheduledMeeting[];
  interview?: InterviewState;
  backlogHistory?: BacklogSnapshot[];            // mais recente primeiro; até 5
  automationDiscovery?: AutomationDiscoveryData; // Épico E13
}
```

Arrays opcionais são normalizados para `[]` no carregamento. Não há projeto de exemplo (seed): instalação nova tem zero projetos e `getActiveProject()` pode retornar `null`.

### 4.2 Sessão (`MeetingSession`)

Transcrição (`rawTranscript: TranscriptSegment[]`, com `speaker`, `speakerStakeholderId?`, `timestamp` `"04:12"`, `isFinal`), `liveQuestions`, `painPoints`, `jtbds`, `mindMapNodes`/`mindMapEdges` (+ `mindMapHiddenIds`), `userFlowSteps` (+ `userFlowHiddenIds`), `storyMapCards?` (+ `storyMapHiddenIds`), `prototype?` (`SessionPrototype`: `source: 'offline' | 'ai'`, `screens`, `html`), `participantIds?`, `currentSpeakerId?`, `scheduledMeetingId?`, `objective?`, `agenda?`, `focus?` (E7.3), `minutes?` (`MeetingMinutes`), `type?: MeetingType`, `assistant?: AssistantState`.

- `MeetingType = 'discovery' | 'interview' | 'alignment' | 'refinement'`. Sessões antigas assumem `discovery`.
- Nós do mapa mental formam árvore (`parentId`, tipo `topic`); nós derivados têm ids com prefixo `mm-`, os escritos pelo usuário têm `manual: true`; derivados apagados vão para `mindMapHiddenIds`. Jornada (`jf-`) e story map (`sm-`) seguem o mesmo padrão.
- `LiveQuestionSuggestion.category`: `mom_test | five_whys | jtbd | quantification | premature_solution | risk_validation | decision | owner | deadline | blocker | acceptance | scope | dependency | estimate`.

### 4.3 Backlog

```typescript
interface BacklogMeta {
  origin?: { author: 'ai' | 'user'; sessionId?: string; quote?: string; timestamp?: string; createdAt: string };
  validation?: { status: ValidationStatus; evidences: ValidationEvidence[] };
  verifiedAt?: string;        // última verificação de qualidade, ISO-8601
  sliceOf?: string;           // id do item de origem quando nasceu de um fatiamento
  changes?: ItemChange[];     // { at: string; summary: string; sessionId?: string }
}
type ValidationStatus = 'hypothesis' | 'validated' | 'contested' | 'invalidated';
```

`Epic` (`status: 'discovery' | 'ready_for_dev' | 'in_progress' | 'done'`, `targetDate?`) → `Feature` (`effort: 'XS' | 'S' | 'M' | 'L' | 'XL'`, `riceScore?`, `domain?`) → `UserStory` (`asA`, `iWantTo`, `soThat`, `acceptanceCriteria: AcceptanceCriteria[]` com `given/when/then`, `tasks`, `storyPoints?`, `evidenceQuote?`, `dorChecklist?`, `dodChecklist?`, `isBug?`) → `TechnicalTask` (`type: 'frontend' | 'backend' | 'database' | 'analytics' | 'qa' | 'infra'`, `status: 'todo' | 'in_progress' | 'done'`, `estimatedHours?`). Todos os 4 níveis estendem `BacklogMeta` (todos os campos opcionais — dados antigos abrem como estão, assumindo `hypothesis` sem origem).

`OKR`: `objective` + `keyResults[]` (`description`, `baseline`, `target`, `current`). `PRDDocument`: `title`, `version`, `lastUpdated`, `problemStatement`, `targetAudience`, `valueProposition`, `northStarMetric?` (só existe se o usuário informou), `inScope[]`, `outOfScope[]`, `successMetrics[]`, `assumptions[]`, `risksAndMitigations[]`. `DecisionLogEntry`: `decision`, `context`, `driver`, `consequences`, `status: 'approved' | 'superseded' | 'revisiting'`.

### 4.4 Pessoas, notas e agenda

- `Stakeholder`: `role: 'decisor' | 'patrocinador' | 'usuario' | 'especialista' | 'impactado' | 'outro'`; `interest`/`influence: 'baixo' | 'medio' | 'alto'`; `organization?`, `jobTitle?`, `contact?`, `notes?`, `createdAt`.
- `ProjectNote`: `text`, `tags[]`, `stakeholderId?`, `sessionId?`, `storyId?`, `decisionId?`, `createdAt`, `updatedAt`.
- `ScheduledMeeting`: `type: MeetingType`, `startsAt` (ISO-8601), `objective`, `agenda[]`, `participantIds[]`, `status: 'scheduled' | 'started' | 'cancelled'`, `sessionId?`.
- `InterviewState`: `answers: Record<string, string>`, `skipped: string[]`, `completedAt?`.
- `AssistantState`: `enabled`, `lastSegmentId?`, `outputs: AssistantOutput[]` (`mode: MeetingType`, `source: 'ai' | 'offline'`, `basedOnSegmentIds[]`, `answers?` | `topics?` | `probes?` com `target: 'prd' | 'spec'`).

### 4.5 Discovery de IA e Automação (`AutomationDiscoveryData`, E13)

`premises: DiscoveryPremises` (`clientName`, `discoveryPeriod`, `consultant`, `loadedHourlyCost` em R$ — padrão 45, `hourlyCostSource`, pesos `weightImpact` 0.40 / `weightDataReadiness` 0.20 / `weightEffort` 0.25 / `weightRisk` 0.15, cortes `highImpactCutoff` 4 / `lowEffortCutoff` 2), `checklist: DiscoveryChecklistItem[]` (17 itens, fases `Antes`/`Durante`/`Depois`, status `Pendente`/`Em andamento`/`Feito`/`N/A`), `areas: DiscoveryArea[]` (maturidade digital 1–5, `status: 'A agendar' | 'Agendada' | 'Realizada' | 'Consolidada'`), `scriptAnswersByArea: Record<areaId, Record<questionNumber, string>>`, `processes: ProcessSheet[]` (`id` ex. `P-01`, 22 perguntas, `frequency: 'Diária' | 'Semanal' | 'Quinzenal' | 'Mensal' | 'Por evento'`, `candidateSolution: 'Automação n8n' | 'Agente de IA' | 'Assistente Claude' | 'Analytics / BI' | 'Redesenho de processo' | 'Não se aplica'`), `systems: DiscoverySystem[]` (categoria ERP/WMS/PDV/CRM/BI/Planilha/Portal externo/Comunicação/RH/Outro; `hasApi: 'Sim' | 'Não' | 'Não sei'`; qualidade 1–5; LGPD Sim/Não), `opportunities: AutomationOpportunity[]` (`id` ex. `O-01`, `processId`, `automatizableFraction` 0..1, notas 1–5 de impacto/esforço/risco/prontidão de dados, `roadmapWave: '0–30 dias' | '31–60 dias' | '61–90 dias' | 'Backlog'`, `status: 'Mapeada' | 'Validada com a área' | 'Aprovada' | 'Descartada'`, quadrante `Quick win | Projeto estratégico | Melhoria incremental | Rever / backlog`), `updatedAt`.

---

## 5. Serviços (`src/services/`)

Regra: serviços são puros ou recebem `projectId` e usam `updateProject`; nunca mutar objetos no lugar. Cada serviço tem um `.test.ts` correspondente.

| Serviço | Responsabilidade |
|---|---|
| `storageService.ts` | Fonte de persistência (seção 6); `updateProject(projectId, fn)` imutável; backup JSON |
| `ids.ts` | `newId(prefix)` — `crypto.randomUUID()` com fallback |
| `aiClient.ts` | `callAI` — único ponto de entrada de IA (OpenAI padrão, Gemini alternativo) |
| `geminiClient.ts` | Cliente Gemini; `parseJsonLoose` (JSON tolerante) |
| `openAiClient.ts` | Cliente OpenAI; transcrição Whisper, Realtime WebRTC, `inferSpeakerTurnsFromWhisper` |
| `geminiService.ts` | Fachada de análise (127–139 linhas): `analyzeLiveConversation`, geração de backlog; cai na heurística offline sem chave |
| `ai/types.ts`, `ai/normalizers.ts`, `ai/prompts.ts`, `ai/heuristics.ts` | Tipos, normalização de respostas da IA, prompts, heurística offline (496 linhas — acima do teto de 400, ver seção 11) |
| `sessionService.ts` | Ciclo da sessão: `appendSegment(s)`, `recordIncomingSegment`, `shouldAutoUpdateLiveRoom`, `syncLivePanels`, `closeMeeting` (saídas por tipo), `setSessionType`, `setSessionFocus`, `proposeFocusQuestions`, `editMindMap`, `getActiveSessionContext` |
| `audioService.ts` | `startChunkedRecorder` — grava trechos de 64 kbps Opus reiniciando o `MediaRecorder` a cada ciclo (cada trecho com cabeçalho WebM válido) |
| `whisperFilter.ts` | `isWhisperHallucination`, `cleanWhisperText`, `isAudioBlobValid` (rejeita blob < 1024 bytes), `buildWhisperPrompt` (vocabulário do projeto) |
| `topicService.ts` | Tópicos das falas do entrevistado + perguntas que faltam por tópico; `suggestTopicQuestions`, `focusQuestions` |
| `interviewQuestionService.ts` | `reviewQuestion` (acusa hipotética, indutiva, de opinião, fechada, composta), `followUpsFor`, `suggestFollowUps`, `filterQuestions`; `INTERVIEW_QUESTION_RULES` nos prompts de IA |
| `agendaDoubtService.ts` | `evaluateLiveAgenda` (status `pending`/`in_progress`/`covered`/`decided`), `extractConversationDoubts` |
| `mindMapService.ts` | `buildMindMap`, `syncMindMap`, layout, renomear/adicionar/apagar preservando edições; `proposeMindMapNodeToBacklog` (E14.2) |
| `journeyService.ts` | Etapas a partir de "primeiro/depois/por fim", fricção, editar/mover/remover; `generateJourneyWithAI` |
| `storyMapService.ts` | `buildStoryMap`, `syncStoryMap`, `moveStoryCard`, `addManualStoryCard`, `updateStoryCard`, `removeStoryCard`, `proposeStoryMapToBacklog` |
| `prototypeService.ts` | `buildOfflinePrototype`, `generateSessionPrototype`, `saveSessionPrototype` (render em `<iframe sandbox="allow-scripts">`) |
| `minutesService.ts` | Ata: `generateMinutesWithAI`, `updateMinutes`, `minutesToObsidianMarkdown`, `minutesToPrintableHtml`, `exportHtmlToPdf` |
| `speakerService.ts` | Sugestão de quem falou por pistas de texto (o navegador não separa vozes pelo som) |
| `assistantService.ts` | Assistente da conversa por tipo (`SYSTEM_PROMPTS`, `assist`, `runAssistant`, `assistOffline`) |
| `interviewService.ts` | Entrevista do PO: `INTERVIEW_STEPS` (10 perguntas), `applyAnswer` (puro; escreve campos do PRD/stakeholders) |
| `meetingService.ts` | Reuniões agendadas; `startMeeting` cria a sala com tipo, participantes, objetivo e pauta |
| `meetingCopilotService.ts` | `buildAgenda` (pauta a partir de lacunas) e nota de fechamento (`#fechamento`) |
| `stakeholderService.ts` | Stakeholders, matriz interesse × influência, participantes e falante atual |
| `noteService.ts` | Notas com tags e busca; promover nota a decisão ou a história |
| `knowledgeService.ts` | `searchProjectKnowledge` (busca local com citação da fonte), `searchProjectKnowledgeSemantic` (expansão por conceitos offline + embeddings OpenAI `text-embedding-3-small` + `cosineSimilarity`; timeout de 5 s, configurável via `embeddingTimeoutMs`) |
| `agentService.ts` | `PROJECT_AGENTS` (14 agentes), `buildProjectContext`, `chatWithProject` (sem chave, responde pela busca local) |
| `studioAgentService.ts` | `runStudioAgent` — 5 agentes (`synthesizer`, `slicer`, `spec_architect`, `coach`, `jira_sync`); devolve `source: 'ai' | 'template'` |
| `studioTemplates.ts` | Textos de exemplo dos agentes do Studio |
| `githubCrawlerService.ts` | Crawler de GitHub (Agent Studio) |
| `backlogItemService.ts` | Estado de validação, evidências, origem, histórico por item |
| `backlogMerge.ts` | `planBacklogMerge` (incremento direto, alteração com confirmação) |
| `backlogProposals.ts` | `planBacklogProposals`/`applyProposals` (aceite item a item), `findDuplicateStories`/`mergeStories`, `sanitizeBacklogEpics` (E14.3), `proposalsForMeetingType` |
| `slicingService.ts` | `sliceEpicIntoFeatures`, `sliceFeatureIntoStories`, `sliceStory`, `sliceStoryIntoTasks` |
| `verificationService.ts` | `verifyStory`, `evaluateStoryTenPointChecklist` (GO com ≥ 7) |
| `evidenceService.ts` | `suggestEvidence`/`applyEvidence` (detecção por palavras-chave, sem IA) |
| `backlogHistoryService.ts` | `changeWithSnapshot`/`undoLast` (até 5 instantâneos) |
| `insightService.ts` | Insights da síntese multi-reuniões (dores agrupadas por assunto) |
| `exportService.ts` | `exportToJiraCsv`, `exportToJiraJson`, `exportToGitHubIssues`, `exportToLinear`, `exportToMarkdown`, `exportToJson`, `exportToPRD`, `exportToAISpec`, `downloadFile`, `buildMindMapAndMemorySection` (E14.1) |
| `exportTrace.ts` | `traceLines` (rastreabilidade por item), `validationLabel`, `withoutInvalidated` (invalidados fora por padrão) |
| `generationInput.ts` | Entrada da geração de backlog a partir de N sessões (dores/JTBDs repetidos entram uma vez só) |
| `automationDiscoveryService.ts` | E13: premissas, checklist, áreas, roteiro de 40 perguntas, fichas de processo, inventário, sistemas, oportunidades, score/quadrante, extração (`extractAutomationDiscoveryWithAI`/`extractAutomationDiscoveryOffline`), readout, CSV |
| `jevDecisionService.ts` | `jevNoul`/`jevChoice`/`jevScore`, `evaluateOpportunityWithJev` (+ versão offline) |
| `projectBlueprints.ts` | `PROJECT_BLUEPRINTS` (6), `applyBlueprintToNewProject` |
| `mockDataService.ts` | Dados de exemplo legados (não semeados em projetos novos) |

---

## 6. Persistência (`services/storageService.ts`)

- **Chaves `localStorage`** (prefixo `discovery_done_*_v1`): `discovery_done_projects_v1`, `discovery_done_active_project_id_v1`, `discovery_done_ai_provider_v1`, `discovery_done_openai_api_key_v1`, `discovery_done_openai_model_v1`, `discovery_done_gemini_api_key_v1`, `discovery_done_gemini_model_v1`. A chave de API fica em texto no `localStorage` — o app avisa o usuário em Configurações (`ApiKeyModal.tsx`).
- **Espelho IndexedDB** (`discovery_done_indexed_db`): `saveAllProjects` espelha via fila serial; `restoreFromIndexedDb` recupera se o `localStorage` estiver vazio; em estouro de cota, a leitura usa a cópia em memória.
- **Escrita:** serviços escrevem via `storageService.updateProject(projectId, fn)` (atualização imutável); a tela chama `refresh()` depois. Ids via `services/ids.ts`.
- **Backup:** exportar/importar JSON em Configurações; só `id`, `name` e `updatedAt` mudam na importação.
- **Sem seed:** não há projeto de exemplo; `getActiveProject()` pode retornar `null` e o `App.tsx` renderiza um shell de estado vazio.

---

## 7. Estado e roteamento

### 7.1 Fonte única de estado

`state/useProjects.ts` guarda `projects` e deriva `activeProject`. `App.tsx` consome `select`/`create`/`importFromJson`/`remove`/`saveProject`/`update`/`refresh`. Não há duplicação de estado de projetos no `App`.

### 7.2 Roteamento por hash (sem biblioteca)

`state/useHashView.ts`: a tela ativa vive em `location.hash` (`#/backlog`). `VIEW_REGISTRY: Record<AppView, true>` é exaustivo — o TypeScript acusa se uma tela nova entrar em `AppView` e faltar no registro. Hash vazio ou `#/` é a tela inicial (`projects`); hash desconhecido cai na tela inicial. Voltar/avançar do navegador troca de tela; recarregar mantém a tela. Não há rota por projeto: o projeto ativo vem do armazenamento.

### 7.3 Composição do `App.tsx` (751 linhas)

`App.tsx` é composição: estado via `useProjects`/`useHashView` + hooks extraídos + render das telas. Hooks extraídos (E4.3): `state/useNotices.ts` (avisos com timeout de 8 s), `state/useShortcuts.ts` (Alt+F, Espaço, Ctrl/Alt+M), `state/useRecording.ts` (gravação, timer, transcrição ao vivo, análise, importação e Whisper), `state/sessionActions.ts` (fábrica pura com ~28 handlers de sessão). Fábricas puras com dependências explícitas (não hooks, porque o `App` retorna cedo quando não há projeto): `state/projectActions.ts` (telas do PO) e `state/backlogActions.ts` (backlog). `state/useDictation.ts` é o hook de ditado por voz (Web Speech API) usado por Notas. `state/pendingReviewStore.ts` persiste o pacote de revisão pendente em `localStorage`.

### 7.4 Sala ao Vivo (`components/LiveRoomView.tsx`)

Barra fixa (gravar, modo foco, "Encerrar reunião"), bloco de preparação recolhível, transcrição à esquerda (`LiveTranscriptionView`, com "Quem falou" por segmento) e seis abas à direita: Tópicos & Perguntas (`TopicsPanel` + `LiveQuestionPrompter`), Mapa mental (`MindMapCanvas`), Jornada (`UserFlowView`), Story Map (`StoryMapView`), Protótipo (`PrototypeView`) e Ata (`MinutesPanel`). Edições de sessão passam por `sessionService.editMindMap(projectId, sessionId, fn)` (edição imutável genérica, apesar do nome) e depois `refresh()`.

---

## 8. Camada de IA

- **Ponto único de entrada:** `aiClient.callAI` (OpenAI padrão, Gemini alternativo; provedor, chave e modelo vêm do `storageService`).
- **Fachada:** `geminiService.ts` sobre `services/ai/{prompts, normalizers, heuristics, types}`.
- **Regras obrigatórias:**
  1. Toda funcionalidade de IA funciona sem chave: cai para regras locais e marca o resultado como gerado sem IA (`source: 'offline'` ou `'template'`).
  2. Uma falha com chave configurada nunca sobrescreve os dados existentes do usuário.
  3. Exports e telas geradas derivam só dos dados do projeto — sem conteúdo fixo de exemplo (E6.5). Campos sem dado mostram "Não informado".
  4. Toda pergunta fixa do app passa por `reviewQuestion` (`interviewQuestionService.ts`) — há teste. Perguntas sobre fatos recentes (última vez, quantos, quem); nunca "você usaria/pagaria".
  5. Os painéis da sala (mapa, jornada, tópicos, story map, protótipo, heurísticas offline) são agnósticos a domínio: não adicionar listas de palavras-chave de um único segmento de negócio.
  6. Prompts de IA carregam `INTERVIEW_QUESTION_RULES`.
- **Chat com contexto:** `agentService.chatWithProject` responde por `searchProjectKnowledge` quando não há chave; com chave, os trechos encontrados vão para o prompt com instrução de citar a fonte e dizer quando não há registro.
- **Exceção conhecida:** `AutomationDiscoveryView.tsx` importa `callAI` direto (4 usos) — ver seção 11, item E5.2.

---

## 9. Áudio e transcrição

- **Web Speech API** (microfone/aba) para transcrição ao vivo sem chave — funciona melhor em Chrome/Edge.
- **Whisper (OpenAI):** upload de áudio em trechos; `audioService.startChunkedRecorder` grava 64 kbps Opus reiniciando o `MediaRecorder` a cada ciclo (nunca fatiar o WebM por tempo); `whisperFilter` rejeita alucinações ("Obrigado por assistir", "Legendas pela comunidade", repetição, < 4 caracteres) e blobs < 1024 bytes; `openAiClient` tenta fallback sem restrição de idioma se a primeira transcrição vier vazia ou alucinada; `buildWhisperPrompt` monta vocabulário do projeto (nomes de stakeholders e assuntos), nunca texto fixo.
- **Realtime (E12.5):** `createRealtimeTranscriptionSession` — sessão WebRTC com token efêmero, modelo `gpt-4o-transcribe` e `server_vad`; `inferSpeakerTurnsFromWhisper` separa turnos Entrevistador/Usuário por rótulo de diarização, estrutura de pergunta e pausas. Não existe modelo confirmado de transcrição com separação de falantes por voz.
- **Ditados:** `state/useDictation.ts` (Web Speech API) em Anotações.

---

## 10. Exports (`exportService.ts` + `exportTrace.ts`)

| Export | Formato / destino |
|---|---|
| `exportToJiraCsv` / `exportToJiraJson` | Jira (CSV e JSON) |
| `exportToGitHubIssues` | Lista de issues `{ title, body, labels }` |
| `exportToLinear` | Linear |
| `exportToMarkdown` | Markdown do projeto/sessão |
| `exportToJson` | Backup JSON do projeto |
| `exportToPRD` | PRD do projeto (rascunho; status "Rascunho", sem aprovações inventadas) |
| `exportToAISpec` | SPEC do projeto (problema, escopo, métricas, premissas e riscos do projeto) |
| `minutesToObsidianMarkdown` | Ata como nota Obsidian (frontmatter YAML + wikilinks) |
| `minutesToPrintableHtml` / `exportHtmlToPdf` | Ata e protótipo em PDF client-side via iframe isolado, sem servidor |
| `generateExecutiveReadoutMarkdown` / `exportProcessesInventoryToCsv` | Readout executivo (E13) e inventário de processos em CSV |

Todos os exports de backlog incluem, por item, `Rastreabilidade:` (validação, evidência com reunião/minuto, origem, `sliceOf`) quando os metadados existem; itens `invalidado` ficam de fora por padrão (`withoutInvalidated`; `includeInvalidated: true` para incluí-los, inclusive no nível do épico). Decisão do PO (E6.2): cada exportação existe em uma única tela — hoje há duas exceções conhecidas (SPIDR em 3 telas; exportação Jira em 2), ver seção 11.

---

## 11. Testes

- **Runner:** Vitest (`npm test`), ambiente jsdom, Testing Library, `fake-indexeddb`. Cobertura v8 só de `src/services/**` (`npm run coverage`).
- **Convenção:** escrever o teste primeiro, depois o código. Testes de componente usam Testing Library e consultam por role/texto de rótulo.
- **Contagem:** 959 testes passando, verificados em 09/12/2026 e registrados no `BACKLOG.md` (não remedidos nesta revisão).
- **Regras de teste:** cada serviço tem `.test.ts`; `tsc -b` checa também os testes. O teste `it.fails` de `addBugReport` (em `storageService.test.ts`) documenta o bug de E3.2 e deve virar teste normal quando E3.2 for corrigido — E3.2 já está feito, então o `it.fails` é resíduo a revisar.

---

## 12. Convenções de código

- Serviços puros ou com `projectId` + `updateProject`; nunca mutar objetos no lugar.
- Para adicionar uma tela: estender `AppView`, registrar em `VIEW_REGISTRY` (exaustivo), adicionar item no `Sidebar` (único menu) e um ramo de render em `App.tsx`.
- Telas são presentacionais: recebem o projeto e callbacks; o `App.tsx` chama os serviços e depois `refresh()`.
- `window.confirm` é evitado em UI nova (trava automação de navegador); usar confirmação inline em dois passos.
- Um hook de repositório ("GateGuard") bloqueia a primeira escrita/edição de cada arquivo até que se declarem os chamadores, a forma dos dados e a instrução do usuário; declarar em texto e repetir a mesma chamada.
- Interface e prompts em português do Brasil.
- Nunca commitar segredos: o repositório é público. Uma chave real já esteve no código (removida antes do primeiro commit) e ainda precisa ser revogada pelo dono do projeto (E1.1).

---

## 13. Dívidas técnicas e itens pendentes

Fonte: `BACKLOG.md` (auditoria de 09/12/2026). Contagens de linhas conferidas neste repositório.

| Item | Estado |
|---|---|
| E1.1 Revogar a chave OpenAI antiga | Código limpo (nenhuma chave real em `src/` nem em `dist/`); revogação no painel da OpenAI pendente — ação do dono do projeto, não verificável aqui |
| E4.3 `App.tsx` com 751 linhas (meta: 300) | Resto: JSX de roteamento das telas (~370 linhas), handlers de projeto (~55 linhas), `handleReportBug` / `handleToggleStoryChecklist` / `handleUpdateTaskStatus`, efeito de migração de mapa legado, shell de estado vazio |
| E5.1 `ai/heuristics.ts` com 496 linhas (teto: 400) | Divisão feita, mas o arquivo cresceu com E7.2/E11.10 |
| E5.2 `callAI` direto em componentes | `AutomationDiscoveryView.tsx` importa `callAI` direto (4 usos); `AgentStudioView` continua limpo |
| E5.3 Dividir telas grandes | Não feito: `DiscoveryToDoneView.tsx` 1.123, `AgentStudioView.tsx` 814, `Header.tsx` 577 linhas |
| E6.2 Remover sobreposições | Não feito: SPIDR em 3 telas (`AgentStudioView`, `DiscoveryToDoneView`, `RefineView`); exportação Jira em 2 (`DiscoveryToDoneView`, `Header`) |
| E6.3 Fundir `po_space` e `product_audit`; tirar duplicações do `agent_studio` | Não feito |
| E8.4 micro-gap | Pacote de propostas nasce por botão no painel de fechamento, não automaticamente no `closeMeeting` |
| E9.2 ressalva | Lembrete automático de pauta ainda não existe |
| E8.5 ressalva | Detecção de evidências por palavras-chave, sem IA |
| E14.3 ressalva | Textos de preenchimento da higienização são padrões genéricos, não evidência da reunião |
| Fase 4 (depois) | Acessibilidade (roles/foco em modais e abas, labels), trocar `key={i}` por ids estáveis, trocar `any` por tipos, `key={project.id}` em `ProjectHubView` e `POSpaceView` |

---

## 14. O que ficou como "Não informado" e por quê

| Dado | Por quê |
|---|---|
| Ambientes de deploy, URLs de produção, CI/CD | O repositório não define deploy nem pipeline; `dist/` é gerado localmente e gitignored |
| SLA, disponibilidade, limites de taxa dos provedores de IA | Não definidos no repositório; dependem da conta do usuário em OpenAI/Google |
| Número de usuários, volume de dados suportado, benchmarks de performance | Não medidos nem registrados no repositório |
| Responsáveis por áreas do código | O repositório não registra responsáveis |
| Versão dos modelos de IA usados por padrão | Os modelos vêm do `localStorage` do usuário (`discovery_done_openai_model_v1`, `discovery_done_gemini_model_v1`); não há padrão fixo no código |

---

## 15. Referências

- `PRD.md` — requisitos do produto (visão, pilares, estado por épico).
- `BACKLOG.md` — backlog e auditoria de 09/12/2026 (fonte do estado atual e das dívidas, seção 13).
- `CLAUDE.md` — guia de arquitetura e convenções (fonte das seções 7 e 12).
- `README.md` — como usar o app.
- `src/types/discovery.ts` — modelo de dados (seção 4).
- `src/services/storageService.ts` — persistência (seção 6).
- `src/services/exportService.ts` — exports (seção 10).
