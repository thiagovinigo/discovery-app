# Discovery ao Done

> Segundo cérebro de Product Management: da entrevista de discovery ao backlog pronto para o time, com IA e validação humana.

![CI](https://github.com/thiagovinigo/discovery-app/actions/workflows/ci.yml/badge.svg)

## O problema

Discovery costuma morrer entre a conversa com o cliente e o backlog: notas soltas, dores sem evidência, histórias escritas de memória dias depois e PRD desconectado do que foi realmente dito. O PO vira gargalo de tradução entre cliente, produto e engenharia.

## A solução

Capture entrevistas de discovery (voz, texto ou transcrição importada), receba perguntas táticas em tempo real (Mom Test, JTBD, 5 Porquês) e transforme as dores validadas em **OKRs, épicos, user stories com Gherkin, tasks e PRD** — com rastreabilidade do que veio da conversa.

Roda 100% no navegador. Os dados ficam no `localStorage`; a IA é o Google Gemini com a **sua** chave. Sem chave, o app usa análise heurística offline e backlog de exemplo, para nunca travar a sessão.

## Como foi feito

Produto construído com agentes de IA sob direção de produto: PRD/SPEC versionados no repositório, iteração em ciclos curtos de descoberta → protótipo → validação, e suíte de testes como rede de segurança para evoluir rápido sem regredir.

- **Stack:** React 19 + TypeScript + Vite, client-only (sem backend próprio)
- **IA:** Google Gemini com chave do usuário; fallback heurístico offline por palavras-chave
- **Qualidade:** Vitest + Testing Library + Playwright; lint com Oxlint; CI no GitHub Actions (lint, testes e build)
- **Privacidade por desenho:** dados e chave ficam no navegador do usuário; exportação em Markdown, CSV para Jira e backup JSON

## Resultado

- **1.516 testes passando** em 111 arquivos de teste (verificado em dez/2026)
- Lint com **0 erros**; build de produção com type-check
- Fluxo completo utilizável: Sala ao Vivo → Backlog gerado → exportação para Jira/Markdown

## Demo

```bash
npm install
npm run dev
```

1. Abra o app e clique em **Configurações** (ícone de engrenagem).
2. Cole sua chave do [Google AI Studio](https://aistudio.google.com/app/apikey), clique em **Testar Conexão** e salve.
3. Na **Sala ao Vivo**, grave (microfone/aba), digite notas ou importe uma transcrição.
4. Em **Backlog**, clique em gerar para criar OKRs, épicos, histórias e PRD.
5. Exporte pelo cabeçalho (Markdown / CSV para Jira) ou faça backup em JSON nas Configurações.

> Screenshot/demo pública: a adicionar. Rode localmente com os comandos acima.

## Comportamento sem chave ou com erro

- Sem chave, o app usa uma análise heurística offline (perguntas e dores por palavras-chave) e backlog de exemplo.
- Se a IA falhar (chave inválida, cota, rede), um aviso aparece na tela. Com chave configurada, uma falha **não** sobrescreve seu backlog existente.

## Limitações

- Captura de voz usa a Web Speech API: funciona melhor em Chrome/Edge.
- Dados ficam só neste navegador. Use **Exportar JSON** para backup.
- A chave de API fica no `localStorage` do seu navegador e é enviada apenas ao Google.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Type-check e build de produção |
| `npm run lint` | Lint com Oxlint |
| `npm test` | Testes unitários (Vitest) |
| `npm run test:e2e` | Testes E2E (Playwright) |
| `npm run preview` | Pré-visualiza o build |

## Licença

MIT — veja [LICENSE](LICENSE).
