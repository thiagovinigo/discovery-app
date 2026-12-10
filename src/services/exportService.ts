import { DiscoveryProject, Epic, MeetingSession } from '../types/discovery';
import { isFilled } from './interviewService';
import { ROLE_LABELS } from './stakeholderService';
import { validationOf } from './backlogItemService';
import { storageService } from './storageService';
import { traceLines, withoutInvalidated } from './exportTrace';
import type { ExportOptions } from './exportTrace';

const NOT_INFORMED = 'Não informado.';

/** O texto que o usuário escreveu; se faltar (ou for o texto de preenchimento antigo), diz que não foi informado em vez de inventar. */
const informed = (value?: string): string => (isFilled(value) ? value!.trim() : NOT_INFORMED);

/** Uma linha de lista por item; lista vazia vira "Não informado." */
const bulletList = <T,>(items: T[], line: (item: T) => string, empty: string = NOT_INFORMED): string =>
  items.length ? items.map(line).join('') : `- ${empty}\n`;

const NOT_PROVIDED = 'Not provided.';

/** Igual a `informed`, para o SPEC, que é escrito em inglês. */
const provided = (value?: string): string => (isFilled(value) ? value!.trim() : NOT_PROVIDED);

const EPIC_STATUS_LABELS: Record<Epic['status'], string> = {
  discovery: 'Em discovery',
  ready_for_dev: 'Pronto para desenvolvimento',
  in_progress: 'Em andamento',
  done: 'Concluído'
};

/** Itens de DoR/DoD das histórias, sem repetir, com quantas histórias já o marcaram. Sem itens: "Ainda não definidos." */
const checklistSummary = (items: { label: string; checked: boolean }[]): string => {
  if (items.length === 0) return `Ainda não definidos.\n`;
  const byLabel = new Map<string, { checked: number; total: number }>();
  for (const item of items) {
    const entry = byLabel.get(item.label) ?? { checked: 0, total: 0 };
    entry.total++;
    if (item.checked) entry.checked++;
    byLabel.set(item.label, entry);
  }
  return [...byLabel.entries()].map(([label, { checked, total }]) => `- [${checked === total ? 'x' : ' '}] ${label} (${checked}/${total} histórias)\n`).join('');
};

/** Linhas de rastreabilidade (validação, evidência, fatiamento, origem) de um item, como texto de uma linha só. */
const traceInline = (item: Parameters<typeof traceLines>[0]): string => {
  const lines = traceLines(item);
  return lines.length ? ` | ${lines.join(' | ')}` : '';
};

/** Rastreabilidade de um item numa linha só ("Validação: validado | Evidência: ... | Origem: IA"); vazio sem dados. */
const traceText = (item: Parameters<typeof traceLines>[0]): string => traceLines(item).join(' | ');

/** Linha de rastreabilidade de um item no PRD/SPEC, ou nada quando o item não tem metadados (E8.8). */
const traceLine = (item: Parameters<typeof traceLines>[0], label: string): string => {
  const text = traceText(item);
  return text ? `${label}${text}\n` : '';
};

/** Sintetiza o Mapa Mental das reuniões e a Memória Viva do Projeto (Notas do PO) para enriquecer PRD.md e SPEC.md. */
function buildMindMapAndMemorySection(project: DiscoveryProject, lang: 'pt' | 'en'): string {
  const sessionsWithMap = project.sessions.filter(s => s.mindMapNodes && s.mindMapNodes.some(n => n.type !== 'root'));
  const notes = project.notes ?? [];
  if (sessionsWithMap.length === 0 && notes.length === 0) return '';

  let out =
    lang === 'pt'
      ? `### Mapa Mental Consolidado & Memória Viva do Projeto\n\n`
      : `\n### Consolidated Meeting Mind Map & Project Memory\n\n`;

  for (const session of sessionsWithMap) {
    const topics = session.mindMapNodes.filter(n => n.type === 'topic');
    const loose = session.mindMapNodes.filter(
      n => n.type !== 'root' && n.type !== 'topic' && !topics.some(t => t.id === n.parentId)
    );
    out += `- **${session.title}** (${session.date}):\n`;
    for (const topic of topics) {
      out += `  - **Assunto:** ${topic.label}\n`;
      const children = session.mindMapNodes.filter(n => n.parentId === topic.id);
      for (const child of children) {
        out += `    - [${child.type.toUpperCase()}] ${child.label}${child.quote ? ` (*"${child.quote}"*)` : ''}\n`;
      }
    }
    for (const item of loose) {
      out += `  - [${item.type.toUpperCase()}] ${item.label}${item.quote ? ` (*"${item.quote}"*)` : ''}\n`;
    }
  }

  if (notes.length > 0) {
    out += lang === 'pt' ? `\n#### Memória Viva do PO (Notas & Fechamentos)\n` : `\n#### PO Project Memory Notes\n`;
    for (const note of notes.slice(0, 8)) {
      const tags = note.tags.length > 0 ? ` [${note.tags.map(t => `#${t}`).join(' ')}]` : '';
      out += `- **Nota**${tags}: ${note.text.replace(/\s+/g, ' ').trim()}\n`;
    }
  }

  return out + `\n`;
}

export const exportService = {
  exportToJiraCsv(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    const headers = ['Issue Type', 'Summary', 'Description', 'Epic Link', 'Story Points', 'Priority', 'Acceptance Criteria'];
    const rows: string[][] = [];

    project.epics.forEach(epic => {
      rows.push([
        'Epic',
        `"${epic.title.replace(/"/g, '""')}"`,
        `"${epic.objective.replace(/"/g, '""')} - Valor de Negócio: ${epic.businessValue.replace(/"/g, '""')}"`,
        '',
        '',
        'High',
        ''
      ]);

      epic.features.forEach(feat => {
        rows.push([
          'Feature',
          `"${feat.title.replace(/"/g, '""')}"`,
          `"${feat.description.replace(/"/g, '""')} | Proposta de Valor: ${feat.valueProposition.replace(/"/g, '""')}"`,
          `"${epic.title.replace(/"/g, '""')}"`,
          '',
          feat.riceScore && feat.riceScore.total > 800 ? 'High' : 'Medium',
          ''
        ]);

        feat.userStories.forEach(us => {
          const acText = us.acceptanceCriteria
            .map(ac => `Cenário: ${ac.scenario}\nDado que: ${ac.given}\nQuando: ${ac.when}\nEntão: ${ac.then}`)
            .join('\n\n');

          rows.push([
            'Story',
            `"${us.title.replace(/"/g, '""')}"`,
            `"Como ${us.asA}, eu quero ${us.iWantTo}, para que ${us.soThat}${traceInline(us).replace(/"/g, '""')}"`,
            `"${epic.title.replace(/"/g, '""')}"`,
            us.storyPoints ? us.storyPoints.toString() : '3',
            'Medium',
            `"${acText.replace(/"/g, '""')}"`
          ]);

          us.tasks.forEach(task => {
            rows.push([
              'Sub-task',
              `"[${task.type.toUpperCase()}] ${task.title.replace(/"/g, '""')}"`,
              `"Task técnica de engenharia vinculada à história ${us.title}"`,
              `"${epic.title.replace(/"/g, '""')}"`,
              '',
              'Medium',
              ''
            ]);
          });
        });
      });
    });

    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  },

  exportToMarkdown(source: DiscoveryProject, activeSession?: MeetingSession, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    let md = `# Discovery ao Done: ${project.name}\n\n`;
    md += `> **Descrição:** ${project.description}\n`;
    md += `> **Data de Atualização:** ${project.updatedAt}\n\n`;

    if (activeSession) {
      md += `## 🎙️ Resumo da Sessão Recente: ${activeSession.title}\n`;
      md += `**Data:** ${activeSession.date} | **Participantes:** ${activeSession.participants.join(', ')}\n\n`;
      md += `### 💡 TL;DR\n${activeSession.summary.tldr}\n\n`;

      if (activeSession.summary.mainTakeaways.length > 0) {
        md += `### 📌 Principais Aprendizados\n`;
        activeSession.summary.mainTakeaways.forEach(t => md += `- ${t}\n`);
        md += `\n`;
      }

      if (activeSession.painPoints.length > 0) {
        md += `### 🔥 Dores Críticas Descobertas\n`;
        activeSession.painPoints.forEach(p => {
          md += `- **[Severidade: ${p.severity.toUpperCase()}]** ${p.description}\n`;
          if (p.quote) md += `  > "${p.quote}"\n`;
        });
        md += `\n`;
      }

      if (activeSession.jtbds.length > 0) {
        md += `### 🎯 Jobs to Be Done (JTBD)\n`;
        activeSession.jtbds.forEach(j => {
          md += `- **Contexto:** Quando ${j.context}\n  **Job:** Eu quero ${j.job}\n  **Resultado:** Para que ${j.outcome}\n\n`;
        });
      }
    }

    md += `## 🎯 OKRs de Negócio\n`;
    project.okrs.forEach(okr => {
      md += `### Objetivo: ${okr.objective}\n`;
      okr.keyResults.forEach(kr => {
        md += `- **KR:** ${kr.description} (Baseline: ${kr.baseline} ➔ Meta: ${kr.target} | Atual: ${kr.current})\n`;
      });
      md += `\n`;
    });

    md += `## 🚀 Épicos, Features e Backlog Técnico\n`;
    project.epics.forEach(epic => {
      md += `### 📦 ${epic.title}\n`;
      md += `*Objetivo:* ${epic.objective}\n\n*Valor de Negócio:* ${epic.businessValue}\n\n`;

      epic.features.forEach(feat => {
        md += `#### 🔹 Feature: ${feat.title} (Esforço: ${feat.effort}${feat.riceScore ? ` | RICE: ${feat.riceScore.total}` : ''})\n`;
        md += `${feat.description}\n\n`;

        feat.userStories.forEach(us => {
          md += `##### 📝 História de Usuário: ${us.title} (${us.storyPoints || 3} pts)\n`;
          md += `**Como** ${us.asA}, **eu quero** ${us.iWantTo}, **para que** ${us.soThat}.\n\n`;

          if (us.acceptanceCriteria.length > 0) {
            md += `**Critérios de Aceite (Gherkin):**\n`;
            us.acceptanceCriteria.forEach(ac => {
              md += `\`\`\`gherkin\nCenário: ${ac.scenario}\nDado que: ${ac.given}\nQuando: ${ac.when}\nEntão: ${ac.then}\n\`\`\`\n`;
            });
          }

          if (us.tasks.length > 0) {
            md += `**Tasks Técnicas:**\n`;
            us.tasks.forEach(t => {
              md += `- [ ] [${t.type.toUpperCase()}] ${t.title} (${t.estimatedHours || 4}h)\n`;
            });
            md += `\n`;
          }
        });
      });
    });

    md += `## 📄 PRD: ${project.prd.title}\n`;
    md += `**Problema:** ${project.prd.problemStatement}\n\n`;
    md += `**Público Alvo:** ${project.prd.targetAudience}\n\n`;
    md += `**Proposta de Valor:** ${project.prd.valueProposition}\n\n`;

    md += `### Escopo (In-Scope)\n`;
    project.prd.inScope.forEach(s => md += `- ${s}\n`);
    md += `\n### Fora de Escopo (Out-of-Scope)\n`;
    project.prd.outOfScope.forEach(s => md += `- ${s}\n`);
    md += `\n### Métricas de Sucesso\n`;
    project.prd.successMetrics.forEach(m => md += `- ${m}\n`);

    return md;
  },

  exportToJson(project: DiscoveryProject): string {
    return JSON.stringify(project, null, 2);
  },

  exportToGitHubIssues(source: DiscoveryProject, options?: ExportOptions): { title: string; body: string; labels: string[] }[] {
    const project = withoutInvalidated(source, options);
    const issues: { title: string; body: string; labels: string[] }[] = [];

    project.epics.forEach(epic => {
      epic.features.forEach(feat => {
        feat.userStories.forEach(us => {
          const acGherkin = us.acceptanceCriteria
            .map(ac => `### Scenario: ${ac.scenario}\n\`\`\`gherkin\nGiven ${ac.given}\nWhen ${ac.when}\nThen ${ac.then}\n\`\`\``)
            .join('\n\n');

          const tasksList = us.tasks
            .map(t => `- [ ] \`[${t.type.toUpperCase()}]\` ${t.title} (${t.estimatedHours || 4}h)`)
            .join('\n');

          const dorList = (us.dorChecklist || [])
            .map(d => `- [${d.checked ? 'x' : ' '}] ${d.label}`)
            .join('\n');

          const dodList = (us.dodChecklist || [])
            .map(d => `- [${d.checked ? 'x' : ' '}] ${d.label}`)
            .join('\n');

          const evidenceSection = us.evidenceQuote
            ? `\n> 💬 **Evidência de Discovery (${us.evidenceQuote.speaker}):**\n> "*${us.evidenceQuote.text}*"\n`
            : '';

          const body = `## 📖 User Story\n**Como** ${us.asA}\n**Eu quero** ${us.iWantTo}\n**Para que** ${us.soThat}\n\n` +
            `* **Épico:** ${epic.title}\n` +
            `* **Feature:** ${feat.title}\n` +
            `* **Story Points:** ${us.storyPoints || 3}\n` +
            `* **Domínio:** ${us.domain || 'core'}\n` +
            evidenceSection +
            (traceLines(us).length ? `\n## 🔎 Rastreabilidade\n${traceLines(us).map(line => `- ${line}`).join('\n')}\n` : '') +
            `\n## ✅ Critérios de Aceite (BDD)\n${acGherkin}\n\n` +
            (dorList ? `## 🚦 Definition of Ready (DoR)\n${dorList}\n\n` : '') +
            (dodList ? `## 🏁 Definition of Done (DoD)\n${dodList}\n\n` : '') +
            `## 🛠️ Tasks de Engenharia\n${tasksList}\n`;

          const labels = ['user-story', us.domain || 'product', `points:${us.storyPoints || 3}`];
          if (us.isBug) labels.push('bug');

          issues.push({
            title: `[Story] ${us.title}`,
            body,
            labels
          });
        });
      });
    });

    return issues;
  },

  exportToLinear(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    let output = `# Linear Backlog Import: ${project.name}\n\n`;

    project.epics.forEach(epic => {
      output += `## Project / Epic: ${epic.title}\n`;
      output += `> Objective: ${epic.objective}\n\n`;

      epic.features.forEach(feat => {
        feat.userStories.forEach(us => {
          output += `### ${us.title}\n`;
          output += `- **Estimate:** ${us.storyPoints || 3} pts\n`;
          output += `- **Priority:** High\n`;
          output += `- **Labels:** ${us.domain || 'core'}, discovery-${validationOf(us)}\n`;
          traceLines(us).forEach(line => {
            output += `- **Rastreio:** ${line}\n`;
          });
          if (us.evidenceQuote) {
            output += `- **Discovery Quote:** "${us.evidenceQuote.text}" - ${us.evidenceQuote.speaker}\n`;
          }
          output += `\n**Description:**\n`;
          output += `As a ${us.asA}, I want to ${us.iWantTo}, so that ${us.soThat}.\n\n`;
          output += `**Acceptance Criteria:**\n`;
          us.acceptanceCriteria.forEach(ac => {
            output += `- Given ${ac.given}, When ${ac.when}, Then ${ac.then}\n`;
          });
          output += `\n---\n\n`;
        });
      });
    });

    return output;
  },

  exportToJiraJson(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    const issues: any[] = [];

    project.epics.forEach(epic => {
      issues.push({
        fields: {
          project: { key: 'DISC' },
          summary: epic.title,
          description: `${epic.objective}\n\nBusiness Value: ${epic.businessValue}`,
          issuetype: { name: 'Epic' }
        }
      });

      epic.features.forEach(feat => {
        feat.userStories.forEach(us => {
          const ac = us.acceptanceCriteria.map(a => `*Scenario: ${a.scenario}*\nGiven ${a.given}\nWhen ${a.when}\nThen ${a.then}`).join('\n\n');
          issues.push({
            fields: {
              project: { key: 'DISC' },
              summary: us.title,
              description: `As a ${us.asA}, I want to ${us.iWantTo}, so that ${us.soThat}.\n\n*Acceptance Criteria:*\n${ac}\n\n${us.evidenceQuote ? `*Discovery Evidence (${us.evidenceQuote.speaker}):* "${us.evidenceQuote.text}"` : ''}${traceLines(us).length ? `\n\n*Rastreabilidade:*\n${traceLines(us).map(line => `- ${line}`).join('\n')}` : ''}`,
              issuetype: { name: 'Story' },
              customfield_10016: us.storyPoints || 3, // Jira Story Points standard ID
              labels: [us.domain || 'core', 'discovery-ai', `discovery-${validationOf(us)}`]
            }
          });
        });
      });
    });

    return JSON.stringify({ issues }, null, 2);
  },

  exportToPRD(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    const prd = project.prd;
    let md = `# PRD: ${prd.title || project.name}\n\n`;
    // O app não registra aprovação do PRD, então ele nunca se declara aprovado: é um rascunho até alguém aprovar fora daqui.
    md += `> **Versão:** ${prd.version || '0.1 (rascunho)'} | **Status:** Rascunho | **Última Atualização:** ${prd.lastUpdated || project.updatedAt}\n\n`;
    md += `---\n\n`;

    // 1. Problema e Oportunidade
    md += `## 1. Problema e Oportunidade\n\n`;
    md += `### Problema Central\n`;
    md += `**${isFilled(prd.problemStatement) ? prd.problemStatement.trim() : informed(project.description)}**\n\n`;
    md += `### Contexto e Evidências de Discovery\n`;
    md += `- **Segmento Afetado:** ${informed(prd.targetAudience)}\n`;
    md += `- **Evidências Coletadas:**\n`;

    // Extract interview quotes from sessions & stories
    const quotes: { speaker: string; text: string; context?: string }[] = [];
    project.sessions.forEach(s => {
      (s.summary.goldenQuotes || []).forEach(g => quotes.push({ speaker: g.speaker, text: g.quote, context: g.context }));
      s.painPoints.forEach(p => {
        if (p.quote) quotes.push({ speaker: 'Entrevista de Discovery', text: p.quote, context: p.description });
      });
    });

    if (quotes.length > 0) {
      quotes.slice(0, 5).forEach(q => {
        md += `  - 💬 *"${q.text}"* — **${q.speaker}**${q.context ? ` (${q.context})` : ''}\n`;
      });
    } else {
      md += `  - Ainda não há citações de entrevistas registradas.\n`;
    }
    md += `\n`;
    md += buildMindMapAndMemorySection(project, 'pt');

    md += `### Oportunidade de Negócio\n`;
    md += `- **Proposta de Valor:** ${informed(prd.valueProposition)}\n`;
    if (project.leanCanvas?.unfairAdvantage) {
      md += `- **Vantagem Competitiva Única:** ${project.leanCanvas.unfairAdvantage}\n`;
    }
    md += `\n---\n\n`;

    // 2. Audiência & Personas Vivas
    md += `## 2. Audiência & Personas Vivas (JTBD)\n\n`;
    if (project.personas && project.personas.length > 0) {
      project.personas.forEach((pers, idx) => {
        md += `### ${idx === 0 ? 'Persona Primária' : 'Persona Secundária'}: ${pers.name} (${pers.role})\n`;
        md += `- **Segmento:** ${pers.segment}\n`;
        md += `- **Objetivos:** ${pers.goals.join('; ')}\n`;
        md += `- **Dores Principais:** ${pers.painPoints.join('; ')}\n`;
        if (pers.jtbds && pers.jtbds.length > 0) {
          md += `- **Jobs To Be Done (JTBD):**\n`;
          pers.jtbds.forEach(j => md += `  - ${j}\n`);
        }
        if (pers.quotes && pers.quotes.length > 0) {
          md += `- **Citação Real:** *"${pers.quotes[0]}"*\n`;
        }
        md += `\n`;
      });
    } else {
      md += `**Público Alvo:** ${informed(prd.targetAudience)}\n\n`;
    }

    md += `### Não-Audiência (Out-of-Scope para Usuários)\n`;
    md += `${NOT_INFORMED}\n\n`;
    md += `---\n\n`;

    // 3. Solução & Escopo de Produto
    md += `## 3. Solução & Escopo de Produto\n\n`;
    md += `### Visão da Solução\n`;
    md += `${informed(prd.valueProposition)}\n\n`;

    md += `### Escopo de Inclusão (In-Scope)\n`;
    md += bulletList(prd.inScope, item => `- [x] ${item}\n`);
    md += `\n`;

    md += `### Escopo de Exclusão (Out-of-Scope)\n`;
    md += bulletList(prd.outOfScope, item => `- [ ] ⛔ ${item}\n`);
    md += `\n`;

    md += `### Épicos e Features Detalhadas\n\n`;
    if (project.epics.length === 0) md += `Nenhum épico no backlog ainda.\n\n`;
    project.epics.forEach((epic, eIdx) => {
      md += `#### Épico ${eIdx + 1}: ${epic.title}\n`;
      md += `*Objetivo:* ${epic.objective}\n\n`;
      md += `*Valor de Negócio:* ${epic.businessValue}\n\n`;
      md += traceLine(epic, '*Rastreabilidade:* ');

      epic.features.forEach(feat => {
        md += `##### Feature: ${feat.title}\n`;
        md += `- **Descrição:** ${feat.description}\n`;
        md += `- **Proposta de Valor:** ${feat.valueProposition}\n`;
        md += `- **Esforço Estimado:** ${feat.effort} | **Domínio:** ${feat.domain || 'core'}\n`;
        if (feat.riceScore) {
          md += `- **RICE Score:** Reach: ${feat.riceScore.reach} | Impact: ${feat.riceScore.impact} | Confidence: ${feat.riceScore.confidence}% | Effort: ${feat.riceScore.effort} ➔ **Total: ${feat.riceScore.total}**\n`;
        }
        md += traceLine(feat, '- **Rastreabilidade:** ');
        md += `\n`;
      });
    });
    md += `---\n\n`;

    // 4. Métricas e Success Criteria
    md += `## 4. Métricas e Critérios de Sucesso (OKRs)\n\n`;
    md += `### Tabela de Key Results (KRs)\n\n`;
    if (project.okrs.length === 0) {
      md += `Nenhum OKR definido.\n`;
    } else {
      md += `| Métrica / KR | Baseline Atual | Meta (Target) | Status |\n`;
      md += `|---|---|---|---|\n`;
      project.okrs.forEach(okr => {
        okr.keyResults.forEach(kr => {
          md += `| ${kr.description} | ${kr.baseline} | **${kr.target}** | ${kr.current || '—'} |\n`;
        });
      });
    }
    md += `\n`;

    md += `### Métricas de Sucesso\n`;
    md += bulletList(prd.successMetrics, metric => `- ${metric}\n`);
    md += `\n---\n\n`;

    // 5. Constraints, Riscos & Registro de Decisões
    md += `## 5. Restrições Técnicas, Riscos & Decisões\n\n`;
    md += `### Matriz de Riscos e Mitigações\n\n`;
    if (prd.risksAndMitigations.length === 0) {
      md += `Nenhum risco mapeado.\n`;
    } else {
      md += `| Risco Mapeado | Mitigação |\n`;
      md += `|---|---|\n`;
      prd.risksAndMitigations.forEach(rm => {
        md += `| ${rm.risk} | ${rm.mitigation.trim() || '—'} |\n`;
      });
    }
    md += `\n`;

    if (project.decisionLog && project.decisionLog.length > 0) {
      md += `### Registro de Decisões de Produto (Decision Log)\n\n`;
      project.decisionLog.forEach(dec => {
        md += `- **${dec.decision}** (${dec.date})\n`;
        md += `  - *Contexto:* ${dec.context}\n`;
        md += `  - *Responsável/Driver:* ${dec.driver} | *Impacto:* ${dec.consequences}\n`;
      });
      md += `\n`;
    }
    md += `---\n\n`;

    // 6. Roadmap
    md += `## 6. Roadmap\n\n`;
    if (project.epics.length === 0) {
      md += `Ainda não definido: o roadmap vem dos épicos do backlog.\n\n`;
    } else {
      md += `| Épico | Status | Data alvo |\n`;
      md += `|---|---|---|\n`;
      project.epics.forEach(epic => {
        md += `| ${epic.title} | ${EPIC_STATUS_LABELS[epic.status]} | ${epic.targetDate || '—'} |\n`;
      });
      md += `\n`;
    }
    md += `---\n\n`;

    // 7. Casos de Uso & Histórias de Usuário BDD
    md += `## 7. Casos de Uso e User Stories (Gherkin BDD)\n\n`;
    project.epics.forEach(epic => {
      epic.features.forEach(feat => {
        feat.userStories.forEach(us => {
          md += `### [${us.domain ? us.domain.toUpperCase() : 'CORE'}] ${us.title} (${us.storyPoints || 3} pts)\n`;
          md += `**Como** ${us.asA}, **eu quero** ${us.iWantTo}, **para que** ${us.soThat}.\n\n`;
          md += traceLine(us, '- **Rastreabilidade:** ');

          if (us.evidenceQuote) {
            md += `> 💬 **Evidência de Discovery (${us.evidenceQuote.speaker}):**\n`;
            md += `> "*${us.evidenceQuote.text}*"\n\n`;
          }

          if (us.acceptanceCriteria.length > 0) {
            md += `**Critérios de Aceite (Gherkin):**\n\n`;
            us.acceptanceCriteria.forEach(ac => {
              md += `\`\`\`gherkin\nCenário: ${ac.scenario}\nDado que ${ac.given}\nQuando ${ac.when}\nEntão ${ac.then}\n\`\`\`\n\n`;
            });
          }

          if (us.tasks.length > 0) {
            md += `**Tasks Técnicas:**\n`;
            us.tasks.forEach(t => {
              const taskTrace = traceText(t);
              md += `- [ ] \`[${t.type.toUpperCase()}]\` ${t.title} (${t.estimatedHours || 4}h)${taskTrace ? ` — Rastreabilidade: ${taskTrace}` : ''}\n`;
            });
            md += `\n`;
          }
        });
      });
    });
    md += `---\n\n`;

    // 8. Governança, DoR, DoD & Aprovações
    const stories = project.epics.flatMap(e => e.features).flatMap(f => f.userStories);
    md += `## 8. Governança, DoR, DoD e Aprovações\n\n`;
    md += `### Definition of Ready (DoR)\n`;
    md += checklistSummary(stories.flatMap(s => s.dorChecklist ?? []));
    md += `\n### Definition of Done (DoD)\n`;
    md += checklistSummary(stories.flatMap(s => s.dodChecklist ?? []));

    md += `\n### Aprovações\n\n`;
    // O app não registra aprovações: quem decide ou patrocina aparece como pendente até aprovar fora daqui.
    const approvers = (project.stakeholders ?? []).filter(s => s.role === 'decisor' || s.role === 'patrocinador');
    if (approvers.length === 0) {
      md += `Nenhuma aprovação registrada. Cadastre decisores e patrocinadores em Stakeholders para listá-los aqui.\n`;
    } else {
      md += `| Papel | Nome | Status | Data |\n`;
      md += `|---|---|---|---|\n`;
      approvers.forEach(a => {
        md += `| ${ROLE_LABELS[a.role]} | ${a.name} | ⏳ Pendente | — |\n`;
      });
    }

    return md;
  },

  exportToAISpec(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    const prd = project.prd;
    let spec = `# SPEC.md — AI Autonomous Implementation Specification\n\n`;
    spec += `> **Project:** ${project.name}\n`;
    spec += `> **Target AI Agents:** Claude Code, Antigravity, Cursor Agent, GitHub Copilot Workspace, OpenAI o3/Codex\n`;
    spec += `> **Specification Version:** ${prd.version || '0.1 (draft)'}\n`;
    spec += `> **Generated At:** ${new Date().toISOString()}\n\n`;
    spec += `---\n\n`;

    // 1. AI EXECUTION DIRECTIVES
    spec += `## 1. System Execution Prompt for AI Coding Agent\n\n`;
    spec += `\`\`\`text\n`;
    spec += `You are an expert autonomous software engineer assigned to implement the product specifications below.\n`;
    spec += `Follow these non-negotiable engineering principles:\n`;
    spec += `1. ZERO CODE PLACEHOLDERS: Implement all methods, parsers, algorithms, and interfaces completely.\n`;
    spec += `2. STRICT CONTRACT ADHERENCE: Follow all provided TypeScript types and schemas without arbitrary renames.\n`;
    spec += `3. DEFENSIVE PROGRAMMING: Handle edge cases, null/undefined payloads, invalid input, and network failures.\n`;
    spec += `4. TEST-DRIVEN: Treat every Gherkin scenario as a mandatory unit/integration test assertion.\n`;
    spec += `5. SECURITY: Validate input at system boundaries and never commit secrets or credentials.\n`;
    spec += `\`\`\`\n\n`;

    // 2. Contexto do produto: só o que o usuário escreveu no PRD
    spec += `## 2. Product Context\n\n`;
    spec += `- **Problem:** ${provided(prd.problemStatement)}\n`;
    spec += `- **Target audience:** ${provided(prd.targetAudience)}\n`;
    spec += `- **Value proposition:** ${provided(prd.valueProposition)}\n`;
    if (isFilled(prd.northStarMetric)) spec += `- **North Star metric:** ${prd.northStarMetric!.trim()}\n`;
    spec += `\n### In scope\n`;
    spec += bulletList(prd.inScope, item => `- ${item}\n`, NOT_PROVIDED);
    spec += `\n### Out of scope\n`;
    spec += bulletList(prd.outOfScope, item => `- ${item}\n`, NOT_PROVIDED);
    spec += `\n### Technology\n`;
    spec += `Not specified by the product team. Follow the conventions and stack of the existing codebase and do not introduce new frameworks without justification.\n\n`;
    spec += buildMindMapAndMemorySection(project, 'en');

    // 3. Critérios de sucesso, premissas e riscos
    spec += `## 3. Success Criteria, Assumptions & Risks\n\n`;
    spec += `### Success metrics\n`;
    spec += bulletList(prd.successMetrics, item => `- ${item}\n`, NOT_PROVIDED);
    spec += `\n### Assumptions\n`;
    spec += bulletList(prd.assumptions, item => `- ${item}\n`, NOT_PROVIDED);
    spec += `\n### Risks and mitigations\n`;
    spec += bulletList(prd.risksAndMitigations, rm => `- ${rm.risk}${rm.mitigation.trim() ? ` → ${rm.mitigation.trim()}` : ''}\n`, NOT_PROVIDED);
    spec += `\n`;

    // 4. STEP-BY-STEP IMPLEMENTATION PLAN FOR AI
    spec += `## 4. Step-by-Step AI Implementation Plan\n\n`;
    let taskCounter = 1;

    project.epics.forEach((epic, eIdx) => {
      spec += `### Phase ${eIdx + 1}: ${epic.title}\n`;
      spec += `> **Objective:** ${epic.objective}\n`;
      spec += `> **Business Value:** ${epic.businessValue}\n`;
      spec += traceLine(epic, '> **Rastreabilidade:** ');
      spec += `\n`;

      epic.features.forEach((feat, fIdx) => {
        spec += `#### Step ${eIdx + 1}.${fIdx + 1}: Implement Feature "${feat.title}"\n`;
        spec += `- **Goal:** ${feat.description}\n`;
        spec += `- **Domain:** \`${feat.domain || 'core'}\` | **Effort Level:** \`${feat.effort}\`\n`;
        spec += traceLine(feat, '- **Rastreabilidade:** ');
        spec += `\n`;

        feat.userStories.forEach(us => {
          spec += `##### Task Unit [US-${us.id}]: ${us.title}\n`;
          spec += `- **User Value Statement:** As a ${us.asA}, I want to ${us.iWantTo}, so that ${us.soThat}.\n`;
          spec += traceLine(us, '- **Rastreabilidade:** ');
          if (us.evidenceQuote) {
            spec += `- **Discovery Evidence:** "${us.evidenceQuote.text}" (Speaker: ${us.evidenceQuote.speaker})\n`;
          }
          spec += `- **Story Points:** ${us.storyPoints || 3}\n`;

          spec += `\n###### Sub-tasks Breakdown for AI Coder:\n`;
          us.tasks.forEach(task => {
            const taskTrace = traceText(task);
            spec += `${taskCounter}. **[${task.type.toUpperCase()}]** \`${task.title}\` (Est: ${task.estimatedHours || 4}h)${taskTrace ? ` — Rastreabilidade: ${taskTrace}` : ''}\n`;
            taskCounter++;
          });

          if (us.acceptanceCriteria.length > 0) {
            spec += `\n###### Mandatory BDD Test Assertions:\n`;
            us.acceptanceCriteria.forEach(ac => {
              spec += `\`\`\`gherkin\nScenario: ${ac.scenario}\nGiven ${ac.given}\nWhen ${ac.when}\nThen ${ac.then}\n\`\`\`\n`;
            });
          }

          if (us.dorChecklist && us.dorChecklist.length > 0) {
            spec += `\n###### Definition of Ready (DoR):\n`;
            us.dorChecklist.forEach(d => spec += `- [${d.checked ? 'x' : ' '}] ${d.label}\n`);
          }

          if (us.dodChecklist && us.dodChecklist.length > 0) {
            spec += `\n###### Definition of Done (DoD):\n`;
            us.dodChecklist.forEach(d => spec += `- [${d.checked ? 'x' : ' '}] ${d.label}\n`);
          }
          spec += `\n---\n\n`;
        });
      });
    });

    // 5. Verificação: genérica, vale para qualquer projeto
    spec += `## 5. Verification & Completion Checklist\n\n`;
    spec += `- [ ] The project compiles and passes lint with no errors.\n`;
    spec += `- [ ] Every Gherkin scenario is covered by an automated test.\n`;
    spec += `- [ ] The production build passes.\n`;
    spec += `- [ ] No secrets or credentials are committed.\n`;

    return spec;
  },

  /**
   * Cenário Gherkin completo quando Dado, Quando e Então estão preenchidos — a mesma regra de
   * `verificationService` (checagem `complete-gherkin`). Cenário incompleto não é completado: é marcado.
   */
  exportToQA(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    const epics = project.epics;
    const features = epics.flatMap(e => e.features);
    const stories = features.flatMap(f => f.userStories);
    const criteria = stories.flatMap(s => s.acceptanceCriteria);
    const complete = criteria.filter(c => isFilled(c.given) && isFilled(c.when) && isFilled(c.then)).length;
    const withoutCriteria = stories.filter(s => s.acceptanceCriteria.length === 0).length;
    const qaTasks = stories.flatMap(s => s.tasks).filter(t => t.type === 'qa').length;

    let md = `# QA.md — Critérios de Aceite e Cenários de Teste\n\n`;
    md += `> **Projeto:** ${project.name} | **Gerado em:** ${new Date().toISOString()}\n`;
    md += `> Fonte: os critérios de aceite (Gherkin) das histórias do backlog. Histórias invalidadas ficam fora por padrão. Nada aqui foi inventado: história sem critério sai como "Não informado".\n\n`;
    md += `## Cobertura\n\n`;
    md += `- Épicos: ${epics.length} | Features: ${features.length} | Histórias: ${stories.length}\n`;
    md += `- Cenários Gherkin: ${criteria.length} (completos: ${complete}, incompletos: ${criteria.length - complete})\n`;
    md += `- Histórias sem critérios de aceite: ${withoutCriteria}\n`;
    md += `- Tasks de QA: ${qaTasks}\n\n`;

    if (stories.length === 0) {
      md += `Nenhuma história no backlog ainda.\n`;
      return md;
    }

    for (const epic of epics) {
      md += `## Épico: ${epic.title} (${EPIC_STATUS_LABELS[epic.status]})\n\n`;
      md += traceLine(epic, '- **Rastreabilidade:** ');
      for (const feat of epic.features) {
        md += `### Feature: ${feat.title}\n\n`;
        md += traceLine(feat, '- **Rastreabilidade:** ');
        for (const us of feat.userStories) {
          md += `#### História: ${us.title} (${us.storyPoints ? `${us.storyPoints} pts` : 'pontos não informados'})\n\n`;
          // 3Ws refinado (Fase 3) tem preferência sobre os campos crus; campo refinado vazio
          // volta ao cru, para um refinamento parcial não apagar dado real.
          const who = us.refinement?.threeWs.who?.trim() ? us.refinement.threeWs.who : us.asA;
          const what = us.refinement?.threeWs.what?.trim() ? us.refinement.threeWs.what : us.iWantTo;
          const why = us.refinement?.threeWs.why?.trim() ? us.refinement.threeWs.why : us.soThat;
          md += `- **3Ws:** Quem: ${informed(who)} | O quê: ${informed(what)} | Por quê: ${informed(why)}${us.refinement ? ' *(refinado)*' : ''}\n`;
          md += traceLine(us, '- **Rastreabilidade:** ');
          if (us.evidenceQuote) {
            md += `> 💬 **Evidência:** "${us.evidenceQuote.text}" — ${us.evidenceQuote.speaker}${us.evidenceQuote.sessionTitle ? ` (${us.evidenceQuote.sessionTitle})` : ''}\n`;
          }
          md += `\n`;

          if (us.acceptanceCriteria.length === 0) {
            md += `**Critérios de aceite: Não informado.**\n\n`;
          } else {
            md += `**Critérios de aceite:**\n\n`;
            for (const ac of us.acceptanceCriteria) {
              md += `\`\`\`gherkin\nCenário: ${ac.scenario}\nDado que ${ac.given}\nQuando ${ac.when}\nEntão ${ac.then}\n\`\`\`\n\n`;
              const missing = [
                isFilled(ac.given) ? null : 'Dado',
                isFilled(ac.when) ? null : 'Quando',
                isFilled(ac.then) ? null : 'Então'
              ].filter((part): part is string => part !== null);
              if (missing.length > 0) {
                md += `> ⚠️ Cenário incompleto: falta ${missing.join(', ')}.\n\n`;
              }
            }
          }

          const storyQaTasks = us.tasks.filter(t => t.type === 'qa');
          if (storyQaTasks.length > 0) {
            md += `**Tasks de teste (QA):**\n`;
            for (const task of storyQaTasks) {
              md += `- [ ] ${task.title} (${task.estimatedHours || 4}h) — ${task.status}\n`;
            }
            md += `\n`;
          } else {
            md += `Nenhuma task de QA registrada.\n\n`;
          }

          const dor = us.dorChecklist ?? [];
          const dod = us.dodChecklist ?? [];
          if (dor.length === 0 && dod.length === 0) {
            md += `**DoR/DoD:** Não informado.\n\n`;
          } else {
            if (dor.length > 0) {
              md += `**DoR:**\n`;
              dor.forEach(d => { md += `- [${d.checked ? 'x' : ' '}] ${d.label}\n`; });
            }
            if (dod.length > 0) {
              md += `**DoD:**\n`;
              dod.forEach(d => { md += `- [${d.checked ? 'x' : ' '}] ${d.label}\n`; });
            }
            md += `\n`;
          }
        }
      }
    }

    return md;
  },

  /**
   * Retrato da arquitetura apurado no código (branch `main`, 10/12/2026): stack do `package.json`,
   * módulos reais (`src/services`, `src/state`, `src/components`, `src/types`) e onde os dados ficam
   * (`storageService`). As contagens por projeto vêm do projeto gerado; o resto é estático e datado —
   * mudanças no código depois dessa data só aparecem aqui quando este texto for revisado.
   */
  exportToArq(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    const features = project.epics.flatMap(e => e.features);
    const stories = features.flatMap(f => f.userStories);
    const tasks = stories.flatMap(s => s.tasks);

    let md = `# ARQ.md — Arquitetura\n\n`;
    md += `> **Projeto:** ${project.name} | **Gerado em:** ${new Date().toISOString()}\n`;
    md += `> Retrato da arquitetura apurado no código em 10/12/2026 (branch \`main\`). O que não foi apurado está como "Não informado".\n\n`;

    md += `## 1. Visão geral\n\n`;
    md += `App 100% client-side, sem backend, sem contas de usuário e sem colaboração em tempo real. React 19 + Vite + TypeScript. Os dados ficam no navegador (localStorage com espelho em IndexedDB). A IA usa a chave do próprio usuário (OpenAI ou Gemini), com fallback heurístico offline.\n\n`;

    md += `## 2. Stack (package.json)\n\n`;
    md += `| Camada | Tecnologia |\n`;
    md += `|---|---|\n`;
    md += `| Linguagem | TypeScript ~6.0.2 (modo estrito) |\n`;
    md += `| UI | React ^19.2.8 + React DOM ^19.2.8 |\n`;
    md += `| Build/dev | Vite ^8.3.0 + @vitejs/plugin-react ^6.1.1 |\n`;
    md += `| Ícones | lucide-react ^1.58.0 |\n`;
    md += `| Efeitos | canvas-confetti ^1.9.4 |\n`;
    md += `| Testes | Vitest ^5.0.5, jsdom ^30.1.3, Testing Library, fake-indexeddb ^6.2.6 |\n`;
    md += `| Lint | Oxlint ^1.81.0 (não ESLint) |\n\n`;
    md += `Não há backend, banco de dados servidor, router, gerenciador de estado externo nem dependência de CSS-in-JS.\n\n`;

    md += `## 3. Módulos\n\n`;
    md += `### 3.1 Entrada e roteamento\n\n`;
    md += `- \`src/main.tsx\` (entry point); \`src/App.tsx\` (244 linhas, composição: estado + hooks extraídos + render das telas); \`src/components/AppRoutes.tsx\` (493 linhas, render das telas por hash); \`src/state/useHashView.ts\` (a tela ativa vive em \`location.hash\`, ex. \`#/backlog\`); \`src/components/Sidebar.tsx\` (único menu). Sem biblioteca de rotas.\n\n`;
    md += `### 3.2 Estado e persistência\n\n`;
    md += `- \`src/state/useProjects.ts\` (fonte única: \`projects\` + \`activeProject\`); serviços escrevem via \`storageService.updateProject(projectId, fn)\` (atualização imutável) e a tela chama \`refresh()\`; \`src/state/projectActions.ts\`, \`backlogActions.ts\` e \`sessionActions.ts\` (fábricas puras de handlers com dependências explícitas); \`src/state/useRecording.ts\`, \`useNotices.ts\`, \`useShortcuts.ts\`, \`useDictation.ts\`, \`useLegacyMapMigration.ts\` e \`pendingReviewStore.ts\`.\n\n`;
    md += `### 3.3 Serviços (48 arquivos .ts em \`src/services/\`, mais 5 em \`src/services/ai/\`)\n\n`;
    md += `- Captura e análise ao vivo: \`sessionService\`, \`audioService\`, \`whisperFilter\`, \`topicService\`, \`agendaDoubtService\`, \`mindMapService\`, \`journeyService\`, \`storyMapService\`, \`prototypeService\`, \`minutesService\`, \`speakerService\`, \`interviewQuestionService\`, \`assistantService\`, \`realtimeTranscriptionService\`.\n`;
    md += `- Backlog vivo: \`backlogItemService\`, \`backlogMerge\`, \`backlogProposals\`, \`slicingService\`, \`verificationService\`, \`evidenceService\`, \`backlogHistoryService\`, \`exportTrace\`, \`exportService\`, \`insightService\`, \`backlogGeneration\`, \`offlineBacklog\`, \`generationInput\`, \`attentionService\`.\n`;
    md += `- PO e copiloto: \`interviewService\`, \`meetingService\`, \`meetingCopilotService\`, \`stakeholderService\`, \`noteService\`, \`knowledgeService\`, \`agentService\`, \`studioAgentService\`, \`studioTemplates\`.\n`;
    md += `- IA: \`aiClient\` (\`callAI\`, único ponto de entrada), \`geminiClient\`, \`openAiClient\`, \`geminiService\`, \`ai/types\`, \`ai/normalizers\`, \`ai/prompts\`, \`ai/heuristics\`, \`ai/questionTemplates\`.\n`;
    md += `- Discovery de IA e Automação (E13): \`automationDiscoveryService\`, \`jevDecisionService\`, \`projectBlueprints\`.\n`;
    md += `- Persistência e apoio: \`storageService\`, \`ids\`, \`githubCrawlerService\`, \`mockDataService\` (dados de exemplo legados, não semeados em projetos novos).\n\n`;
    md += `### 3.4 Componentes (71 arquivos .tsx em \`src/components/\`, com subpastas)\n\n`;
    md += `- Telas por etapa: Gestão (\`ProjectsHomeView\`, \`ProjectsListView\`, \`ProjectHubView\`); Visão (\`StakeholdersView\`, \`NotesView\`); Captura (\`AgendaView\`, \`LiveRoomView\`, \`MeetingsView\`); Análise (\`AutomationDiscoveryView\`, \`SecondBrainDashboardView\`, \`CopilotView\`); Backlog (\`DiscoveryToDoneView\`, \`RefineView\`); Entrega (\`ProjectDocumentationView\`, \`AgentStudioView\`); Apoio (\`InterviewView\`, \`AgileKnowledgeHubView\`).\n`;
    md += `- Painéis da sala ao vivo: \`LiveTranscriptionView\`, \`LiveQuestionPrompter\`, \`TopicsPanel\`, \`MindMapCanvas\`, \`UserFlowView\`, \`StoryMapView\`, \`PrototypeView\`, \`MinutesPanel\`, \`SessionClosingPanel\`, \`SessionFocusBar\`, \`SessionAgendaCard\`, \`SessionPeopleBar\`, \`SessionSourcePicker\`, \`AudioCaptureBar\`, \`AssistantPanel\`, \`AgentPanel\`, \`EvidencePanel\`, \`StorySliceDialog\`, \`BacklogReviewPanel\`, \`BacklogHealthPanel\`, \`AttentionPanel\`.\n`;
    md += `- Outros: \`Header\`, \`ApiKeyModal\` (Configurações, chave e backup JSON), \`ExampleResultNotice\`, \`NoticeToast\`, \`LiveSessionsManager\`, \`AppEmptyState\`.\n\n`;
    md += `### 3.5 Modelo de dados e conteúdo estático\n\n`;
    md += `- \`src/types/discovery.ts\` (673 linhas): todo o modelo — \`DiscoveryProject\`, \`MeetingSession\`, \`Epic\` → \`Feature\` → \`UserStory\` → \`TechnicalTask\`, \`PRDDocument\`, \`DecisionLogEntry\`, \`BacklogMeta\` (origem, validação, \`sliceOf\`, histórico).\n`;
    md += `- \`src/data/agileKnowledgeData.ts\`: conteúdo estático do Acervo de Métodos Ágeis.\n\n`;

    md += `## 4. Dados: o que fica onde\n\n`;
    md += `- **localStorage** (prefixo \`discovery_done_*_v1\`): \`discovery_done_projects_v1\` (projetos), \`discovery_done_active_project_id_v1\` (projeto ativo), \`discovery_done_ai_provider_v1\` (provedor de IA), \`discovery_done_openai_api_key_v1\` e \`discovery_done_gemini_api_key_v1\` (chaves, em texto claro), \`discovery_done_openai_model_v1\` e \`discovery_done_gemini_model_v1\` (modelos).\n`;
    md += `- **IndexedDB** (\`discovery_done_indexed_db\`, store \`projects_store\`): espelho só dos projetos; \`restoreFromIndexedDb\` recupera se o localStorage esvaziar; em estouro de cota, a leitura usa a cópia em memória. As chaves de IA não vão para o IndexedDB.\n`;
    md += `- **Deste projeto:** ${project.sessions.length} sessões, ${project.epics.length} épicos, ${features.length} features, ${stories.length} histórias, ${tasks.length} tasks, ${project.okrs.length} OKRs, ${(project.notes ?? []).length} notas, ${project.decisionLog.length} decisões, ${(project.stakeholders ?? []).length} stakeholders, ${(project.scheduledMeetings ?? []).length} reuniões agendadas, discovery de automação: ${project.automationDiscovery ? 'presente' : 'ausente'}.\n`;
    md += `- Nada sai do navegador exceto as chamadas de IA e as fontes do Google (detalhes em \`security.md\`).\n\n`;

    md += `## 5. Fluxos de dados\n\n`;
    md += `- Serviços puros ou com \`projectId\` + \`updateProject\`; nunca mutam objetos no lugar; ids via \`services/ids.ts\` (\`newId\`).\n`;
    md += `- Sem seed: instalação nova tem zero projetos e \`getActiveProject()\` pode retornar \`null\`; o app renderiza um shell de estado vazio.\n\n`;

    md += `## 6. Não informado\n\n`;
    md += `- Ambientes de deploy, URLs de produção, CI/CD, SLA, disponibilidade, limites de taxa dos provedores de IA, número de usuários, volume de dados suportado e benchmarks de performance: Não informado — o repositório não define deploy nem pipeline, e não há telemetria no app.\n`;

    return md;
  },

  /**
   * O que o app faz e não faz com os dados e com a chave de IA — apurado no código em 10/12/2026
   * (`storageService`, `ApiKeyModal`, `aiClient`, `openAiClient`, `geminiClient`, `knowledgeService`,
   * `realtimeTranscriptionService`, `index.html`; E1.1 no `BACKLOG.md`). A seção 4 reflete o navegador
   * no momento da geração (provedor e se há chave configurada); a chave nunca é exibida.
   */
  exportToSecurity(source: DiscoveryProject, options?: ExportOptions): string {
    const project = withoutInvalidated(source, options);
    const provider = storageService.getAiProvider();
    const providerLabel = provider === 'gemini' ? 'Google Gemini' : 'OpenAI';
    const keyConfigured = storageService.getApiKey().trim() !== '';

    let md = `# SECURITY.md — Segurança e Privacidade\n\n`;
    md += `> **Projeto:** ${project.name} | **Gerado em:** ${new Date().toISOString()}\n`;
    md += `> O que o app faz e não faz com os dados do projeto e com a chave de IA. Tudo abaixo foi apurado no código em 10/12/2026.\n\n`;

    md += `## 1. O que o app faz\n\n`;
    md += `- App 100% client-side, sem backend próprio e sem servidor: nenhum dado do projeto sai do navegador, exceto as chamadas listadas na seção 2.\n`;
    md += `- Sem contas de usuário, sem login e sem colaboração em tempo real: quem abre o navegador vê os projetos que estão nele.\n`;
    md += `- Os dados do projeto ficam no navegador: \`localStorage\` (chave \`discovery_done_projects_v1\`) com espelho em IndexedDB (\`discovery_done_indexed_db\`, store \`projects_store\`) no mesmo navegador.\n`;
    md += `- A chave de IA fica guardada no navegador, em texto claro, no \`localStorage\`: \`discovery_done_openai_api_key_v1\` (OpenAI) e \`discovery_done_gemini_api_key_v1\` (Gemini). Configurações (\`ApiKeyModal.tsx\`) avisa: "A chave fica salva em texto no localStorage deste navegador e é enviada apenas à OpenAI. Não use em computadores compartilhados. Sem chave, o app usa a análise offline." — o campo do Gemini não traz o mesmo aviso.\n`;
    md += `- Backup JSON manual em Configurações (exportar/importar): o backup contém só o projeto — a chave não vai no backup.\n`;
    md += `- Sem telemetria: o código não faz nenhuma chamada de analytics; as únicas saídas de rede são as da seção 2.\n\n`;

    md += `## 2. Para onde os dados saem do navegador\n\n`;
    md += `- Com chave OpenAI: \`api.openai.com\` — \`/v1/chat/completions\` (análise e agentes), \`/v1/audio/transcriptions\` (Whisper), \`/v1/embeddings\` (busca semântica), \`/v1/realtime/transcription_sessions\` e \`/v1/realtime\` (transcrição em tempo real). A chave vai no cabeçalho \`Authorization\` dessas chamadas.\n`;
    md += `- Com chave Gemini: \`generativelanguage.googleapis.com\` — \`/v1beta/models/{modelo}:generateContent\`.\n`;
    md += `- Sem chave, nenhuma chamada de IA é feita: análise offline por regras locais.\n`;
    md += `- Fontes do Google Fonts (\`fonts.googleapis.com\`, \`fonts.gstatic.com\`, em \`index.html\`): carregadas ao abrir o app, sem chave e sem dados do projeto.\n`;
    md += `- Crawler de GitHub (tela Agentes & Git): só quando o usuário pede um repositório; lê repositórios públicos.\n`;
    md += `- Transcrição por voz (Web Speech API): processada pelo navegador (Chrome/Edge); não passa por servidor do app.\n\n`;

    md += `## 3. O que o app não faz\n\n`;
    md += `- Não criptografa a chave nem os dados em repouso.\n`;
    md += `- Não há expiração nem rotação automática da chave, e nada lembra o usuário de trocá-la.\n`;
    md += `- Não há sincronização entre navegadores ou dispositivos.\n`;
    md += `- Não há backup automático: o espelho IndexedDB protege contra o \`localStorage\` esvaziar, não contra perder o navegador.\n`;
    md += `- Não há controle de acesso: não há senha, perfis nem registro de quem acessou o quê.\n\n`;

    md += `## 4. Chave de IA neste navegador (no momento da geração)\n\n`;
    md += `- Provedor: ${providerLabel}\n`;
    md += `- Chave configurada: ${keyConfigured ? 'sim' : 'não configurada'} (a chave nunca é exibida neste documento)\n\n`;

    md += `## 5. Ressalva: chave antiga exposta (E1.1 — pendente)\n\n`;
    md += `- Uma chave real da OpenAI esteve no código e pode ter estado no \`dist/\`. Ela foi removida do código antes do primeiro commit e não há chave real em \`src/\` nem em \`dist/\` — mas **revogar a chave antiga no painel da OpenAI segue pendente e só o dono do projeto pode fazê-la** (\`BACKLOG.md\`, E1.1). Enquanto não for revogada, qualquer pessoa que a tenha visto pode usá-la na conta do dono do projeto.\n\n`;

    md += `## 6. Recomendações\n\n`;
    md += `- Revogar a chave antiga (E1.1) no painel da OpenAI e monitorar o uso.\n`;
    md += `- Não usar o app com chave em computador compartilhado.\n`;
    md += `- Trocar a chave periodicamente.\n`;
    md += `- Exportar o backup JSON com regularidade e guardá-lo fora do navegador.\n`;

    return md;
  },

  downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
};
