# PRD: Discovery ao Done

> **Documento:** Product Requirements Document (PRD) — do próprio produto Discovery ao Done
> **Versão do app:** 0.0.0 (`package.json`)
> **Data desta revisão:** 09/12/2026
> **Status:** Documento vivo — descreve o produto como está no branch `main`, commit `cf9e9a0`
> **Autores:** Não informado
> **Repositório:** https://github.com/thiagovinigo/discovery-app (público)

> **Nota de escopo:** este arquivo descreve o produto Discovery ao Done em si. O app também gera um PRD e um SPEC **por projeto do usuário** (via `exportToPRD` e `exportToAISpec`, em `src/services/exportService.ts`); esses documentos gerados derivam só dos dados do projeto e mostram "Não informado" quando falta informação — não são este arquivo.

---

## 1. Visão e norte do produto

O Discovery ao Done é o **segundo cérebro de Product Management**: captura entrevistas de discovery (voz, texto ou transcrição importada), faz perguntas táticas em tempo real e transforma as dores validadas em OKRs, épicos, histórias com Gherkin, tasks e PRD — sem sair do navegador e sem perder dados.

**Norte definido pelo dono do produto:** ser a melhor ferramenta de **atualização, memória, assistência, questionamento e IA para o PO**. Esses cinco pilares guiam as prioridades do produto, acima de reorganização de telas. O que o produto faz hoje, organizado por pilar:

| Pilar | O que serve a ele (confirmado no código) |
|---|---|
| **1. Atualização** | Backlog, PRD e SPEC atualizados a partir das reuniões: geração de backlog a partir de várias sessões (E6.4), merge com confirmação (E3.5), revisão do backlog por reunião com propostas item a item (E8.4), fatiamento SPIDR nos 4 níveis (E8.3), higienização do backlog (E14.3), memória viva no PRD/SPEC (E14.1). Ressalva: o pacote de propostas do E8.4 hoje nasce por botão no painel de fechamento, não automaticamente ao encerrar a sala. |
| **2. Memória** | Memória viva no PRD/SPEC (E14.1), busca no projeto com citação da fonte (`knowledgeService`), busca semântica com embeddings (E12.7), Decision Log, anotações do projeto (E9.3), atas das reuniões (E11.5), mapa mental, jornada e story map que preservam edições manuais, e desfazer com instantâneos do backlog (E8.7, até 5). |
| **3. Assistência** | Assistente da conversa por tipo (E10), copiloto que entrevista o PO (E9.4, 10 perguntas), copiloto que prepara e fecha reuniões (E9.5), copiloto com contexto do projeto (E9.6), 14 agentes de projeto (`PROJECT_AGENTS`, em `agentService.ts`) e 5 agentes do Studio (`studioAgentService.ts`). |
| **4. Questionamento** | Perguntas ao vivo por tipo de conversa (E7.2), Mom Test, JTBD e 5 Porquês, avaliador de perguntas objetivas (E11.10), perguntas de aprofundamento ancoradas na fala do entrevistado, foco da sessão (E7.3), tópicos e perguntas por assunto (E11.2), pauta viva e dúvidas (E12.1). |
| **5. IA para o PO** | IA com a chave do próprio usuário (OpenAI ou Gemini) e heurística offline sem chave; toda funcionalidade de IA funciona sem chave, com regras locais, e marca a origem do resultado (`ai`, `offline` ou `template`). Uma falha de IA nunca sobrescreve o backlog existente. |

---

## 2. Problema

O trabalho de discovery de um PO gera muito material — falas de entrevistas, dores, decisões, perguntas sem resposta — que se perde entre reuniões, anotações soltas e documentos desatualizados. Transformar esse material em backlog, PRD e SPEC exige retrabalho manual, e o backlog desatualiza na primeira reunião seguinte: itens nascem sem evidência, sem validação e sem rastreabilidade até a fala que os originou. O Discovery ao Done existe para fechar esse ciclo dentro de uma só ferramenta: capturar, questionar, lembrar, atualizar e entregar — com a IA ajudando, mas sem inventar conteúdo que o usuário não registrou.

---

## 3. Público-alvo

- **Usuário principal:** Product Owner / Product Manager que conduz entrevistas de discovery e precisa transformar o que ouviu em backlog e documentação.
- **Personas fixas do produto:** Não informado — o repositório não define personas fixas para o Discovery ao Done. O app permite cadastrar personas por projeto (`PersonaItem`, em `src/types/discovery.ts`), preenchidas pelo próprio usuário.
- **Não-audiência:** Não informado.

---

## 4. O que o produto faz hoje

### 4.1 Captura

- **Sala ao Vivo** (`live_room`): gravação por microfone (Web Speech API) ou aba do navegador, notas digitadas, ditado por voz, importação de transcrição e transcrição por Whisper (OpenAI) em trechos de áudio. Filtro de alucinações do Whisper e rejeição de áudio minúsculo (E12.0). Transcrição em fluxo via sessão Realtime WebRTC com token efêmero (E12.5).
- **Agenda de reuniões** (E9.2): marcar reunião futura com título, tipo, data/hora, objetivo, pauta e participantes; iniciar a sala a partir da reunião agendada; reabrir sem duplicar; cancelar com confirmação. Lembrete automático de pauta: ainda não existe.
- **Anotações do projeto** (E9.3): notas livres com etiquetas, busca sem diferenciar acento/maiúscula, filtro por etiqueta e por stakeholder; uma nota pode virar decisão (Decision Log) ou história (épico "Anotações do projeto"), sem duplicar ao repetir. Ditado por voz em anotações (E11.1).
- **Stakeholders** (E9.1): cadastro com nome, papel, organização, interesse, influência, contato preferido e observações; matriz interesse × influência; participantes da reunião e atribuição de "quem falou" por fala.

### 4.2 Análise durante a conversa (Sala ao Vivo)

- **Tipos de conversa** (E7): `discovery`, `interview` (o PO é entrevistado), `alignment` e `refinement`. O tipo muda perguntas, heurísticas e saídas do encerramento. Sessões antigas assumem `discovery`.
- **Tópicos & Perguntas** (E11.2): assuntos extraídos só das falas do entrevistado, com o que falta saber por assunto (caso real, impacto, frequência, alternativa atual). Perguntas de aprofundamento ancoradas na fala (E11.10), no máximo 4 pendentes por vez.
- **Perguntas ao vivo por tipo** (E7.2, E7.3): Mom Test, JTBD e 5 Porquês em discovery; decisões, responsáveis, prazos e bloqueios em alinhamento; critérios de aceite, escopo, dependências e estimativa em refinamento. Campo de foco da sessão ("o que queremos resolver agora") entra no prompt e alimenta o botão "Propor novas perguntas".
- **Avaliador de perguntas** (E11.10): acusa pergunta hipotética ("você usaria"), indutiva, de opinião, fechada (sim/não) e composta; toda pergunta fixa do app passa no avaliador (coberto por teste).
- **Assistente da conversa** (E10): acompanha cada fala e age conforme o tipo — entrevista responde às perguntas feitas ao PO e dá exemplo; alinhamento organiza tópicos com ideias; discovery faz perguntas profundas pensando em PRD e SPEC. Funciona sem IA (regras locais, sinalizado) e com IA.
- **Pauta viva e dúvidas** (E12.1): status ao vivo de cada item da pauta (`pending` / `in_progress` / `covered` / `decided`) e lista de dúvidas (lacunas, contradições, perguntas do entrevistado) marcadas como resolvidas quando uma fala posterior responde.
- **Mapa mental** (E11.3), **jornada do usuário** (E11.4) e **story map** (E12.2): derivados da conversa por regras locais, editáveis (renomear, mover, apagar), com edições e exclusões do usuário preservadas nas reanálises. A jornada só existe quando a conversa traz marcadores de sequência ("primeiro… depois… por fim…") — sem marcador, fica vazia; nada é inventado.
- **Quem falou** (E11.6): atribuição manual por fala mais sugestões pelo texto ("aqui é a Ana"); o navegador não separa vozes pelo som.
- **Ata** (E11.5): participantes, assuntos com falas e autor, decisões, ações com responsável e prazo, perguntas em aberto, dores e jobs; editável, com enriquecimento por IA (E11.8), cópia e download em Markdown, exportação para Obsidian (frontmatter + wikilinks) e PDF client-side (E12.6).
- **Protótipo** (E12.3): wireframe navegável offline (uma tela por etapa da jornada/story map) e HTML de maior fidelidade com IA, sempre em `<iframe sandbox="allow-scripts">`, com rótulo da origem e download `.html`.
- **Atualização automática ao vivo** (E12.4): a cada N falas (1, 2, 3 ou 5, configurável) atualiza tópicos, dúvidas, mapa, jornada e story map; no modo pausado ("Bate-Papo"), grava sem chamar IA nem assistente.

### 4.3 Backlog vivo (E8)

- **Modelo comum nos 4 níveis** (E8.1): épico, feature, história e task carregam `BacklogMeta` — origem (sessão, citação, autor IA ou usuário), validação (`hipótese`, `validado`, `contestado`, `invalidado`), verificação, `sliceOf` e histórico de mudanças. Item sem validação conta como hipótese.
- **Merge em 4 níveis** (E8.2, E3.5): incremento entra direto; alteração de item existente pede confirmação; aceite item a item (não tudo-ou-nada); mescla de histórias duplicadas por título semelhante.
- **Fatiamento** (E8.3): épico em features, feature em histórias, história em histórias menores (SPIDR) e história em tasks, com `sliceOf`, critérios e evidência redistribuídos; o fatiamento de história confere a soma dos pontos.
- **Revisão por reunião** (E8.4): pacote de propostas tipadas (incremento, atualização com diff por campo, fatiamento, merge, validação, verificação), filtrado pelo tipo da conversa; o pacote persiste em `localStorage` e sobrevive a recarregar a página; nada muda no backlog sem aceite.
- **Validação por reunião** (E8.5): sugestões de evidência ligam falas a itens (confirma ou contesta), com citação, reunião e minuto. Ressalva: detecção por palavras-chave, sem IA — a tela avisa que pode errar.
- **Verificação por reunião** (E8.6): checagens determinísticas (INVEST, Gherkin completo, DoR/DoD, tasks vs. critérios) e checklist de 10 pontos (GO com 7 ou mais); "pronto para dev?" por item.
- **Histórico e desfazer** (E8.7): cada mudança grande guarda um instantâneo do backlog antes (até 5); o botão "Desfazer" devolve o estado anterior.
- **Saúde do backlog**: contagem de validação, histórias prontas, lacunas e itens contestados com a citação.

### 4.4 Copiloto do PO (E9.4–E9.6)

- **Copiloto me entrevista**: 10 perguntas, uma por vez, com dica; pula o que o projeto já tem; resposta curta gera pergunta de aprofundamento (regra local sem chave, IA com chave); mostra "Entendi assim" e onde vai salvar, e só grava após confirmação; pode pular e retomar. Preenche problema, público, valor, North Star, métricas, stakeholders, escopo, fora do escopo, premissas e riscos.
- **Prepara e fecha reuniões**: botão "Sugerir pauta" monta a pauta a partir do que falta saber (pontos da entrevista sem resposta, perguntas sem resposta de reuniões anteriores, itens por tipo de conversa); painel de encerramento com o copiloto grava anotação `#fechamento` ligada à sala.
- **Chat com contexto**: responde pela busca no projeto (falas, anotações, stakeholders, dores, decisões, backlog, PRD) citando a fonte, ou diz "Não encontrei nada registrado"; sem chave, a resposta é marcada "Resposta da busca no projeto, sem IA". Busca semântica com embeddings OpenAI quando há chave (E12.7), com a busca por palavras como alternativa.

### 4.5 Discovery de IA e Automação (E13)

Metodologia de consultoria de 3 semanas em 10 abas, incorporada ao app sem semear dados fictícios em projetos novos:

- **Capa & Premissas + Checklist de 17 itens** (E13.1): cliente, período, consultor, custo-hora carregado com fonte anotada, pesos do score ponderado (Impacto 40%, Dados 20%, Esforço invertido 25%, Risco invertido 15%, com validação de soma = 100%) e cortes da matriz (Impacto ≥ 4, Esforço ≤ 2). Checklist em `Antes` (1–7), `Durante` (8–12) e `Depois` (13–17).
- **Ficha da Área + Roteiro de 2h por área** (E13.2): áreas com status, KPIs, tamanho do time, maturidade digital (1–5) e 3 hipóteses; roteiro de 40 perguntas em 8 blocos (120 min) com anotações por área.
- **Fichas de Processo** (E13.3): fichas `P-01`.. com 22 perguntas e a "regra dos 4 números" (volume/mês, minutos por execução, pessoas, % de exceção); cálculo conservador de horas/mês e custo mensal; alerta de sanidade quando horas/mês por pessoa passa de 176h.
- **Mapa de Sistemas & Dados (LGPD) + Oportunidades** (E13.4): sistemas com API (Sim/Não/Não sei), qualidade dos dados (1–5) e dados pessoais LGPD; oportunidades `O-01`.. vinculadas a processos, com % automatizável, 4 notas de 1 a 5, score ponderado, quadrante (Quick win, Projeto estratégico, Melhoria incremental, Rever/backlog), ranking e ondas do roadmap (0–30, 31–60, 61–90 dias, Backlog).
- **Extração e Readout** (E13.5): extração da transcrição para a planilha (com IA ou regras locais, sem inventar números não ditos), checklist de qualidade pré-readout de 12 itens, Relatório Executivo em Markdown, inventário em CSV e envio do roadmap para revisão no backlog.
- **Motor de decisão Jev** (E13.6): primitivas `jevNoul`, `jevChoice` e `jevScore` com grau de confiança, para decidir notas e onda de cada oportunidade (individual e em lote).
- **Blueprints de projeto** (E13.7): 6 blueprints (`ai_automation_discovery`, `saas_mvp_zero_to_one`, `operations_erp`, `fintech_b2b`, `healthtech_clinical`, `blank`) que pré-estruturam áreas, sistemas, stakeholders e a primeira sessão, sem inventar números.

### 4.6 Entrega e exports

- **PRD Vivo & SPEC** por projeto (tela `documentation`): PRD e SPEC gerados só a partir dos dados do projeto, com "Não informado" onde falta informação, roadmap a partir dos épicos, DoR/DoD a partir dos checklists reais das histórias e rastreabilidade por item (validação, evidência, origem, `sliceOf`); itens invalidados ficam de fora por padrão (E6.5, E8.8).
- **Exports** (`exportService`): Jira CSV e JSON, GitHub Issues, Linear, Markdown, JSON de backup e PRD/SPEC. Todos incluem estado de validação, origem e `sliceOf` quando existem.
- **Agentes & Git** (`agent_studio`): 5 agentes especialistas (síntese, fatiador SPIDR, arquiteto de SPEC, coach e sincronização Jira) e crawler de GitHub. Sem chave de IA, os agentes mostram texto de exemplo com aviso visível ("Exemplo ilustrativo, configure uma chave de IA para gerar o seu").
- **Segundo Cérebro (C.O.D.E.)** (`brain_dashboard`): painel de análise do projeto — sugestões de método e índice de clareza derivados das dores e dos domínios das histórias, partindo de zero (sem piso fixo).
- **Banca Validadora PM/UX** (`product_audit`): auditoria do produto do usuário.
- **Acervo de Métodos Ágeis** (`knowledge_hub`): biblioteca de referência estática.
- **Síntese Multi-Reuniões** (`meetings`): temas, contagens e citações derivados das dores mapeadas, agrupadas por assunto (`insightService`).

---

## 5. Fluxos principais

**Fluxo do produto (BACKLOG.md):** Captura → Análise → Backlog → Entrega (PRD, Jira, SPEC.md).

**Fluxo focado do PO (E14):** o PO abre o projeto, vê o que falta saber, conduz ou agenda a reunião, captura a conversa na Sala ao Vivo, encerra com ata e propostas para o backlog, revisa item a item e sai com backlog, PRD e SPEC atualizados — com a memória do projeto (mapa mental, notas, decisões) sintetizada nos documentos.

**Fluxo da Sala ao Vivo:** preparar (pessoas, pauta, objetivo, foco) → gravar/anotar/importar → acompanhar tópicos, perguntas, mapa, jornada, story map e protótipo ao vivo → encerrar (ata + propostas para o backlog, com saídas por tipo de conversa: alinhamento grava decisões no Decision Log; discovery mantém dores, JTBDs e mapa; refinamento alimenta histórias e critérios pela revisão).

**Fluxo do Discovery de IA e Automação:** premissas e checklist → fichas das áreas e roteiro de entrevistas → fichas de processo → sistemas e oportunidades → readout executivo e roadmap no backlog.

**Navegação:** menu lateral único em 5 etapas — Visão (Hub, Stakeholders, Anotações), Captura (Agenda, Sala ao Vivo, Histórico), Análise (Discovery IA & Automação, Segundo Cérebro, Banca Validadora), Backlog (Backlog, Fatiar & Refinar), Entrega (PRD & SPEC, Agentes & Git) — e Apoio (Copiloto me entrevista, Espaço do PO, Acervo). Total: 17 telas, roteadas por hash (`#/backlog` etc.), sem biblioteca de rotas.

---

## 6. Arquitetura (resumo)

App 100% client-side, sem backend: React 19 + Vite + TypeScript. Dados em `localStorage` com espelho em IndexedDB (recuperação se o `localStorage` esvaziar). IA com a chave do próprio usuário (OpenAI ou Gemini), com fallback heurístico offline. Sem contas de usuário e sem colaboração em tempo real. Detalhes técnicos no `SPEC.md`.

---

## 7. Estado atual por épico

Fonte: `BACKLOG.md` (auditoria de 09/12/2026 e registros de entrega). "Feito" significa implementado e coberto por testes; ressalvas estão indicadas.

| Épico | Estado |
|---|---|
| E1 Segurança (remover chave do código, app sem chave, aviso do `localStorage`) | Parcial — código limpo, sem chave em `src/` nem em `dist/`; **falta revogar a chave antiga no painel da OpenAI — ação do dono do projeto** |
| E2 Rede de proteção (git, Vitest, testes de caracterização, backup JSON) | Feito |
| E3 Bugs de integridade (gravação, storage por projeto, IndexedDB, atalhos, ids únicos, merge) | Feito |
| E4 Arquitetura (fonte única de estado, router por hash, quebrar `App.tsx`) | Parcial — E4.1 e E4.2 feitos; E4.3: 3 de 3 partes feitas, mas `App.tsx` tem 751 linhas e a meta de 300 não foi alcançada |
| E5 Divisão de serviços (dividir `geminiService`, Studio sem `callAI` direto, heurística, aviso de exemplo) | Parcial — E5.4 e E5.5 feitos; E5.1: `ai/heuristics.ts` tem 496 linhas, acima do teto de 400; E5.2: `AutomationDiscoveryView.tsx` (E13) importa `callAI` direto; E5.3 não feito (`DiscoveryToDoneView.tsx` 1.123, `AgentStudioView.tsx` 814, `Header.tsx` 577 linhas) |
| E6 Produto e UX (navegação em 5 áreas, sem sobreposições, fusão de telas, multi-sessão, sem conteúdo fixo) | Parcial — E6.1, E6.4 e E6.5 feitos; E6.2 não feito (SPIDR em 3 telas; exportação Jira em 2); E6.3 não feito (`po_space` e `product_audit` continuam telas separadas; `agent_studio` mantém funções duplicadas) |
| E7 Tipo de conversa e foco da sessão | Feito (E7.1–E7.4) |
| E8 Backlog vivo (modelo, merge, fatiamento, revisão, validação, verificação, desfazer, exports) | Feito (E8.1–E8.8), com ressalvas: detecção de evidências por palavras-chave, sem IA; pacote de propostas por botão, não automático ao encerrar |
| E9 Começar do zero e conduzir o projeto (stakeholders, agenda, anotações, copiloto) | Feito (E9.0–E9.6, E10) |
| E11 Sala ao vivo que ajuda a entrevistar | Feito (E11.1–E11.10) |
| E12 Do áudio ao protótipo | Feito (E12.0–E12.7) |
| E13 Discovery de IA e Automação | Feito (E13.1–E13.7) |
| E14 Fluxo focado do PO (memória viva, refinamento por mapa, higienização) | Feito (E14.1–E14.3). Ressalva: os textos de preenchimento da higienização ("garantir eficiência operacional e rastreabilidade", 3 pontos, 4h/2h) são padrões genéricos, não evidência da reunião — revisar antes de apresentar como validado |

**Falta de verdade, em ordem sugerida (BACKLOG.md):** (1) E1.1 — revogar a chave antiga (dono do projeto); (2) E6.2 — remover as sobreposições; (3) E4.3 resto — extrair o roteamento JSX para chegar à meta de 300 linhas do `App.tsx`; (4) E5.3 — dividir `DiscoveryToDoneView`, `AgentStudioView` e `Header`; (5) E5.2 — rotear as chamadas `callAI` do `AutomationDiscoveryView.tsx` por um service; (6) E5.1 — cortar `ai/heuristics.ts` para o teto de 400; (7) E6.3 — fundir `po_space` e `product_audit` e tirar as duplicações do `agent_studio`; (8) E8.4, micro-gap — gerar o pacote de propostas automaticamente no `closeMeeting`.

---

## 8. Escopo e não-objetivos

**Em escopo:** tudo da seção 4.

**Fora de escopo nesta rodada (BACKLOG.md):** backend próprio, contas de usuário, colaboração em tempo real.

**Limites conhecidos:**

- A chave de API fica salva em texto no `localStorage` do navegador do usuário (decisão registrada; o app avisa em Configurações). A chave é enviada apenas ao provedor escolhido (OpenAI ou Google).
- Captura de voz usa a Web Speech API: funciona melhor em Chrome/Edge.
- Dados ficam só neste navegador — o backup é o exportar/importar JSON.
- O navegador não separa vozes pelo som; "quem falou" é atribuição manual ou por pistas de texto.
- A detecção de evidências do E8.5 é por palavras-chave, sem IA, e pode errar.
- A heurística offline analisa só o texto das falas, sem o rótulo do falante.

---

## 9. Métricas de sucesso do produto

**Não informado** — o repositório não define métricas, metas numéricas, SLA ou número de usuários para o Discovery ao Done. Os campos de métricas que existem no código (`successMetrics`, `northStarMetric`, OKRs) são dados do projeto do usuário, não metas deste produto.

---

## 10. Riscos e decisões

### 10.1 Riscos (BACKLOG.md, "Maiores riscos")

1. **Chave já exposta** — uma chave real esteve no código e pode ter estado no `dist/`. Mitigação: revogar agora e monitorar o uso na OpenAI. Status: código limpo; revogação pendente com o dono do projeto.
2. **Refatorar sem testes** com `App.tsx` monolítico. Mitigação: só refatorar depois de E2.3; mudanças pequenas.
3. **Perda de dados na migração do storage.** Mitigação: backup automático antes de migrar e schema versionado.
4. **Regressão de UX ao fundir telas.** Mitigação: manter a navegação antiga por um sprint (feature flag).
5. **Saída da IA não determinística quebra os parsers.** Mitigação: validar com schema, manter fallback heurístico e testar com fixtures reais.

### 10.2 Decisões do PO (BACKLOG.md)

1. **Merge por padrão.** O gerador de backlog nunca sobrescreve sem aviso: incremento entra direto; substituição ou alteração de item existente pede confirmação. (E3.5)
2. **Várias sessões como entrada.** O backlog pode ser gerado a partir de N sessões selecionadas. (E6.4)
3. **Chaves em `localStorage`.** Sem opção de sessão; mantém o aviso ao usuário. (E1.3)
4. **Exportações sem área fixa.** Cada função de exportação existe em uma única tela, na que fizer mais sentido no fluxo (não precisa ser Entrega). (E6.2)
5. **`knowledge_hub` e `agent_studio` ficam**, fora do fluxo principal, no menu Copiloto & Biblioteca. `knowledge_hub` vira a Biblioteca (referência estática). `agent_studio` perde o que duplica outras telas (SPIDR, Jira, SPEC.md) e mantém os agentes especialistas e o crawler de GitHub. Nada é removido nesta rodada. (E6.3)

### 10.3 Decisões em aberto (PO)

- Outros tipos de sessão além de discovery/alinhamento/refinamento (retrospectiva, 1:1, planejamento)?
- O mapa mental e o fluxo do usuário aparecem só em discovery?
- O tipo pode mudar no meio da sala?

---

## 11. O que ficou como "Não informado" e por quê

| Dado | Por quê |
|---|---|
| Autores e responsáveis por este PRD | O repositório não registra responsáveis; `BACKLOG.md` também não nomeia autores |
| Personas fixas do produto | Não existem no código; personas são dados do projeto do usuário |
| Métricas, metas e SLA do produto | Não definidos em nenhum arquivo do repositório |
| Datas de lançamento e prazos | O repositório não registra roadmap com datas para o Discovery ao Done |
| Número de usuários, instalações ou uso | Não há telemetria no app (client-only, sem backend) |
| Aprovações formais deste PRD | O app não registra aprovação de documentos; os exports gerados marcam status "Rascunho" |

---

## 12. Referências

- `BACKLOG.md` — backlog do produto e estado por épico (fonte do estado atual, seção 7).
- `CLAUDE.md` — guia de arquitetura e convenções para agentes de codificação.
- `README.md` — como usar o app.
- `SPEC.md` — especificação técnica deste produto.
- `src/types/discovery.ts` — modelo de dados.
- `src/services/exportService.ts` — exports gerados por projeto (`exportToPRD`, `exportToAISpec`).
