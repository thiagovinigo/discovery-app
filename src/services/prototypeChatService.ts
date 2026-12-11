import { callAI } from './aiClient';
import { sanitizePrototypeHtml } from './htmlSanitizeService';
import { newId } from './ids';
import { diffPrototypeVersions, summarizeScreenDiff, type PrototypeDiff } from './prototypeDiffService';
import { renderWireframeHtml, stripCodeFences } from './prototypeService';
import { storageService } from './storageService';
import type { DiscoveryProject, MeetingSession, PrototypeScreen, PrototypeVersion } from '../types/discovery';

// =============================================================================================
// Chat para alterar o protótipo (Fase 3 — protótipo vivo)
// =============================================================================================
//
// Duas vias:
// - Com chave de IA: a IA regenera o HTML com o HTML atual e as telas estruturadas como
//   contexto. Quando o pedido é reconhecido pela edição estruturada offline, as telas mudam
//   primeiro por regras locais e a IA só redesenha o HTML — telas e HTML nunca divergem.
// - Sem chave (ou com falha da IA): edição estruturada offline por regras locais, com o
//   wireframe remontado por `renderWireframeHtml`. Nada é inventado: comandos fora do alcance
//   devolvem a ajuda, nunca um sucesso falso.
// Nada aqui persiste: o resultado é sempre uma PROPOSTA, e só vira versão quando o PO clica
// em "Aplicar alteração" (origin 'chat', via `appendPrototypeVersion`).

/** O que o chat offline consegue fazer — devolvido quando o comando não é reconhecido. */
export const OFFLINE_CHAT_HELP =
  'Não consegui aplicar esse pedido sem IA. O chat offline consegue: renomear uma tela ("renomeie a tela Cadastro para Cadastro de fornecedor"); adicionar um campo ("adiciona o campo CPF na tela Cadastro"); remover um campo ("remova o campo CNPJ da tela Cadastro"); trocar um campo por outro ("troca o campo de CPF por CNPJ"); trocar a ação principal ("a ação principal da tela Cadastro passa a ser Enviar para aprovação"); mover uma tela ("move a tela Revisão para antes da tela Pagamento"); e adicionar uma tela nova ("adiciona uma tela de revisão antes de finalizar" — a tela nasce sem campos, e você adiciona os campos depois pelo chat).';

export type ChatEditIntent =
  | { kind: 'renameScreen'; screenId: string; screenTitle: string; newTitle: string }
  | { kind: 'addField'; screenId: string; screenTitle: string; field: string }
  | { kind: 'removeField'; screenId: string; screenTitle: string; field: string }
  | { kind: 'renameField'; screenId: string; screenTitle: string; oldField: string; newField: string }
  | { kind: 'changePrimaryAction'; screenId: string; screenTitle: string; action: string }
  | { kind: 'moveScreen'; screenId: string; screenTitle: string; targetId: string; targetTitle: string; position: 'before' | 'after' }
  | { kind: 'addScreen'; title: string; position: 'end' | 'beforeLast' | 'before' | 'after'; targetId?: string; targetTitle?: string };

export type ChatEditParseResult = { ok: true; intent: ChatEditIntent } | { ok: false; message: string };

/** Proposta gerada pelo chat: nada é aplicado até o PO confirmar. */
export interface ChatEditProposal {
  screens: PrototypeScreen[];
  html: string;
  source: 'ai' | 'offline';
  /** Diff estruturado entre a versão atual e a proposta. */
  diff: PrototypeDiff;
  /** Linhas legíveis do que mudou (do diff; ou a linha de "só o HTML mudou"). */
  summary: string[];
  /** Aviso quando houve fallback (IA falhou, HTML só mudou por fora das telas, etc.). */
  notice?: string;
}

export type ChatEditOutcome = { ok: true; proposal: ChatEditProposal } | { ok: false; message: string };

// ---------------------------------------------------------------------------------------------
// Normalização (preserva o tamanho: minúsculas + troca de acento 1:1, sem colapsar espaços),
// para os grupos capturados no texto normalizado poderem ser recortados da mensagem original
// com os mesmos índices — e a grafia digitada (ex.: CPF) ser preservada.
// ---------------------------------------------------------------------------------------------

const ACCENT_MAP: Record<string, string> = {
  á: 'a', à: 'a', â: 'a', ã: 'a',
  é: 'e', è: 'e', ê: 'e',
  í: 'i', ì: 'i', î: 'i',
  ó: 'o', ò: 'o', ô: 'o', õ: 'o',
  ú: 'u', ù: 'u', û: 'u',
  ç: 'c', ñ: 'n'
};

export function normalizeChatText(raw: string): string {
  return raw
    .toLowerCase()
    .split('')
    .map(ch => ACCENT_MAP[ch] ?? ch)
    .join('');
}

/** Limpa um valor extraído da mensagem: tira aspas, pontuação final e espaços extras. */
function cleanValue(raw: string): string {
  return raw
    .trim()
    .replace(/^["'“”]+/, '')
    .replace(/["'“”]+$/, '')
    .replace(/[.!?;]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Título de tela segue a convenção do app: primeira letra maiúscula, o resto como digitado. */
function cleanTitle(raw: string): string {
  const cleaned = cleanValue(raw);
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : cleaned;
}

/**
 * Executa o padrão no texto normalizado e devolve os grupos com a grafia original da mensagem
 * (flag `d` para os índices dos grupos; o cast cobre libs sem `RegExpExecArray.indices`).
 */
function matchGroups(pattern: RegExp, norm: string, original: string): string[] | null {
  const flags = pattern.flags.includes('d') ? pattern.flags : `${pattern.flags}d`;
  const flagged = new RegExp(pattern.source, flags);
  const m = flagged.exec(norm);
  if (!m) return null;
  const indices = (m as unknown as { indices?: Array<[number, number] | undefined> }).indices;
  if (!indices) return [...m.slice(1)];
  return m.slice(1).map((group, i) => {
    const span = indices[i + 1];
    if (group === undefined || !span) return group;
    return original.slice(span[0], span[1]);
  });
}

// ---------------------------------------------------------------------------------------------
// Resolução de telas e campos (por título/rótulo, sem inventar nada)
// ---------------------------------------------------------------------------------------------

interface ScreenMatch {
  screen?: PrototypeScreen;
  /** Candidatos quando o texto casa com mais de uma tela (ambíguo). */
  candidates: PrototypeScreen[];
}

function findScreen(screens: PrototypeScreen[], titleText: string): ScreenMatch {
  const wanted = normalizeChatText(titleText).trim();
  const exact = screens.filter(s => normalizeChatText(s.title).trim() === wanted);
  if (exact.length === 1) return { screen: exact[0], candidates: [] };
  if (exact.length > 1) return { candidates: exact };
  const partial = screens.filter(s => {
    const title = normalizeChatText(s.title).trim();
    return title.includes(wanted) || wanted.includes(title);
  });
  if (partial.length === 1) return { screen: partial[0], candidates: [] };
  return { candidates: partial };
}

const screenNotFound = (titleText: string, screens: PrototypeScreen[]): string =>
  `Não encontrei uma tela chamada "${titleText}". As telas do protótipo são: ${screens.map(s => s.title).join(', ')}.`;

const screenAmbiguous = (titleText: string, candidates: PrototypeScreen[]): string =>
  `Há mais de uma tela parecida com "${titleText}": ${candidates.map(s => s.title).join(', ')}. Diga o título completo da tela.`;

/** Rótulo do campo sem o prefixo "Campo:" — é assim que o PO fala do campo. */
const fieldLabelCore = (field: string): string =>
  normalizeChatText(field)
    .trim()
    .replace(/^campo:\s*/, '')
    .replace(/^campo\s+/, '');

/** Devolve o rótulo guardado do campo, ou `undefined` quando a tela não tem esse campo. */
function findField(screen: PrototypeScreen, fieldText: string): string | undefined {
  const wanted = fieldLabelCore(fieldText);
  const exact = screen.fields.filter(f => fieldLabelCore(f) === wanted);
  if (exact.length === 1) return exact[0];
  const partial = screen.fields.filter(f => {
    const core = fieldLabelCore(f);
    return core.includes(wanted) || wanted.includes(core);
  });
  return partial.length === 1 ? partial[0] : undefined;
}

const fieldNotFound = (screen: PrototypeScreen, fieldText: string): string =>
  `A tela "${screen.title}" não tem um campo "${fieldText}". Os campos dela são: ${screen.fields.join(', ') || 'nenhum — a tela está sem campos definidos'}.`;

/** Rótulo de campo a guardar: "Campo: X", preservando a grafia digitada. */
function fieldLabel(fieldText: string): string {
  const cleaned = cleanValue(fieldText);
  return /^campo:/i.test(cleaned) ? cleaned : `Campo: ${cleaned}`;
}

// ---------------------------------------------------------------------------------------------
// parseChatEdit — interpreta o comando em linguagem natural pt-BR
// ---------------------------------------------------------------------------------------------

const RENAME_SCREEN = [
  /renome(?:ie|ia|ar)\s+(?:a\s+)?tela\s+(.+?)\s+para\s+(.+)$/,
  /(?:troca|troque|muda|mude|altere|alterar)\s+o\s+(?:titulo|nome)\s+da\s+tela\s+(.+?)\s+para\s+(.+)$/
];
const ADD_FIELD = /(?:adiciona|adicione|adicionar|inclui|inclua|incluir|acrescenta|acrescente|acrescentar)\s+o\s+campo\s+(.+?)\s+na\s+tela\s+(.+)$/;
const REMOVE_FIELD = /(?:remova|remove|remover|retire|retirar|exclua|excluir|tira|tire|tirar)\s+o\s+campo\s+(.+?)\s+da\s+tela\s+(.+)$/;
const RENAME_FIELD =
  /(?:troca|troque|trocar)\s+o\s+campo\s+(?:de\s+)?(.+?)\s+(?:por|para)\s+(.+?)(?:\s+na\s+tela\s+(.+))?$/;
const CHANGE_ACTION = [
  /a\s+acao\s+principal\s+da\s+tela\s+(.+?)\s+passa\s+a\s+ser\s+(.+)$/,
  /(?:troca|troque|trocar|muda|mude|mudar|altere|alterar)\s+a\s+acao\s+(?:principal\s+)?da\s+tela\s+(.+?)\s+para\s+(.+)$/,
  /(?:troca|troque|trocar|muda|mude|mudar)\s+o\s+botao\s+principal\s+da\s+tela\s+(.+?)\s+para\s+(.+)$/
];
const MOVE_SCREEN = [
  /(?:mova|move|mover)\s+(?:a\s+)?tela\s+(.+?)\s+para\s+(antes|depois)\s+(?:da\s+tela\s+)?(.+)$/,
  /(?:coloca|coloque|colocar)\s+a\s+tela\s+(.+?)\s+(antes|depois)\s+(?:da\s+tela\s+)?(.+)$/
];
const ADD_SCREEN =
  /(?:adiciona|adicione|adicionar|cria|crie|criar)\s+uma\s+tela\s+(?:de\s+|da\s+|do\s+)?(.+?)(?:\s+antes\s+de\s+finalizar|\s+antes\s+da\s+tela\s+(.+?)|\s+depois\s+da\s+tela\s+(.+?)|\s+no\s+final|\s+no\s+fim)?$/;

/** Resolve a tela citada ou devolve o erro claro (inexistente ou ambígua). */
function resolveScreen(
  screens: PrototypeScreen[],
  titleText: string
): { ok: true; screen: PrototypeScreen } | { ok: false; message: string } {
  const match = findScreen(screens, titleText);
  if (match.screen) return { ok: true, screen: match.screen };
  if (match.candidates.length > 1) return { ok: false, message: screenAmbiguous(titleText, match.candidates) };
  return { ok: false, message: screenNotFound(titleText, screens) };
}

export function parseChatEdit(message: string, screens: PrototypeScreen[]): ChatEditParseResult {
  const original = message.trim();
  if (!original) return { ok: false, message: OFFLINE_CHAT_HELP };
  const norm = normalizeChatText(original);

  for (const pattern of RENAME_SCREEN) {
    const groups = matchGroups(pattern, norm, original);
    if (!groups) continue;
    const resolved = resolveScreen(screens, cleanValue(groups[0]));
    if (!resolved.ok) return resolved;
    const newTitle = cleanTitle(groups[1]);
    if (!newTitle) return { ok: false, message: OFFLINE_CHAT_HELP };
    return {
      ok: true,
      intent: { kind: 'renameScreen', screenId: resolved.screen.id, screenTitle: resolved.screen.title, newTitle }
    };
  }

  const addField = matchGroups(ADD_FIELD, norm, original);
  if (addField) {
    const resolved = resolveScreen(screens, cleanValue(addField[1]));
    if (!resolved.ok) return resolved;
    const field = fieldLabel(addField[0]);
    if (findField(resolved.screen, field)) {
      return { ok: false, message: `A tela "${resolved.screen.title}" já tem o campo "${field}".` };
    }
    return { ok: true, intent: { kind: 'addField', screenId: resolved.screen.id, screenTitle: resolved.screen.title, field } };
  }

  const removeField = matchGroups(REMOVE_FIELD, norm, original);
  if (removeField) {
    const resolved = resolveScreen(screens, cleanValue(removeField[1]));
    if (!resolved.ok) return resolved;
    const field = findField(resolved.screen, cleanValue(removeField[0]));
    if (!field) return { ok: false, message: fieldNotFound(resolved.screen, cleanValue(removeField[0])) };
    return { ok: true, intent: { kind: 'removeField', screenId: resolved.screen.id, screenTitle: resolved.screen.title, field } };
  }

  const renameField = matchGroups(RENAME_FIELD, norm, original);
  if (renameField) {
    const oldText = cleanValue(renameField[0]);
    const newField = fieldLabel(renameField[1]);
    const screenText = renameField[2] ? cleanValue(renameField[2]) : undefined;
    if (screenText) {
      const resolved = resolveScreen(screens, screenText);
      if (!resolved.ok) return resolved;
      const oldField = findField(resolved.screen, oldText);
      if (!oldField) return { ok: false, message: fieldNotFound(resolved.screen, oldText) };
      return { ok: true, intent: { kind: 'renameField', screenId: resolved.screen.id, screenTitle: resolved.screen.title, oldField, newField } };
    }
    const holders = screens.filter(s => findField(s, oldText));
    if (holders.length === 0) {
      return { ok: false, message: `Não encontrei o campo "${oldText}" em nenhuma tela do protótipo.` };
    }
    if (holders.length > 1) {
      return {
        ok: false,
        message: `O campo "${oldText}" existe em mais de uma tela (${holders.map(s => s.title).join(', ')}). Diga em qual tela: "troca o campo ${oldText} por ${cleanValue(renameField[1])} na tela ...".`
      };
    }
    const screen = holders[0];
    return {
      ok: true,
      intent: { kind: 'renameField', screenId: screen.id, screenTitle: screen.title, oldField: findField(screen, oldText)!, newField }
    };
  }

  for (const pattern of CHANGE_ACTION) {
    const groups = matchGroups(pattern, norm, original);
    if (!groups) continue;
    const resolved = resolveScreen(screens, cleanValue(groups[0]));
    if (!resolved.ok) return resolved;
    const action = cleanValue(groups[1]);
    if (!action) return { ok: false, message: OFFLINE_CHAT_HELP };
    return {
      ok: true,
      intent: { kind: 'changePrimaryAction', screenId: resolved.screen.id, screenTitle: resolved.screen.title, action }
    };
  }

  for (const pattern of MOVE_SCREEN) {
    const groups = matchGroups(pattern, norm, original);
    if (!groups) continue;
    const resolved = resolveScreen(screens, cleanValue(groups[0]));
    if (!resolved.ok) return resolved;
    const target = resolveScreen(screens, cleanValue(groups[2]));
    if (!target.ok) return target;
    if (resolved.screen.id === target.screen.id) {
      return { ok: false, message: `A tela "${resolved.screen.title}" já está onde você pediu — escolha outra tela como referência.` };
    }
    return {
      ok: true,
      intent: {
        kind: 'moveScreen',
        screenId: resolved.screen.id,
        screenTitle: resolved.screen.title,
        targetId: target.screen.id,
        targetTitle: target.screen.title,
        position: groups[1] === 'antes' ? 'before' : 'after'
      }
    };
  }

  const addScreen = matchGroups(ADD_SCREEN, norm, original);
  if (addScreen) {
    const title = cleanTitle(addScreen[0]);
    if (!title) return { ok: false, message: OFFLINE_CHAT_HELP };
    if (addScreen[1]) {
      const target = resolveScreen(screens, cleanValue(addScreen[1]));
      if (!target.ok) return target;
      return {
        ok: true,
        intent: { kind: 'addScreen', title, position: 'before', targetId: target.screen.id, targetTitle: target.screen.title }
      };
    }
    if (addScreen[2]) {
      const target = resolveScreen(screens, cleanValue(addScreen[2]));
      if (!target.ok) return target;
      return {
        ok: true,
        intent: { kind: 'addScreen', title, position: 'after', targetId: target.screen.id, targetTitle: target.screen.title }
      };
    }
    const position: 'end' | 'beforeLast' = /\s+antes\s+de\s+finalizar$/.test(norm) ? 'beforeLast' : 'end';
    return { ok: true, intent: { kind: 'addScreen', title, position } };
  }

  // "adiciona o campo X" sem dizer a tela: o campo novo não existe em lugar nenhum para localizar.
  if (/^(?:adiciona|adicione|adicionar|inclui|inclua|incluir|acrescenta|acrescente|acrescentar)\s+o\s+campo\s+.+$/.test(norm)) {
    return {
      ok: false,
      message: `Em qual tela devo adicionar esse campo? Diga, por exemplo: "adiciona o campo ${cleanValue(original.replace(/^(?:adiciona|adicione|adicionar|inclui|inclua|incluir|acrescenta|acrescente|acrescentar)\s+o\s+campo\s+/i, ''))} na tela ${screens[0]?.title ?? '...'}" — ${OFFLINE_CHAT_HELP}`
    };
  }

  return { ok: false, message: OFFLINE_CHAT_HELP };
}

// ---------------------------------------------------------------------------------------------
// applyChatEdit — aplica a edição estruturada (pura, sem mutar a entrada)
// ---------------------------------------------------------------------------------------------

const renumber = (list: PrototypeScreen[]): PrototypeScreen[] =>
  list.map((s, i) => ({ ...s, stepNumber: i + 1 }));

export function applyChatEdit(
  screens: PrototypeScreen[],
  intent: ChatEditIntent
): { screens: PrototypeScreen[]; summary: string } {
  switch (intent.kind) {
    case 'renameScreen':
      return {
        screens: screens.map(s => (s.id === intent.screenId ? { ...s, title: intent.newTitle } : s)),
        summary: `Tela "${intent.screenTitle}" renomeada para "${intent.newTitle}".`
      };
    case 'addField':
      return {
        screens: screens.map(s => (s.id === intent.screenId ? { ...s, fields: [...s.fields, intent.field] } : s)),
        summary: `Campo "${intent.field}" adicionado na tela "${intent.screenTitle}".`
      };
    case 'removeField':
      return {
        screens: screens.map(s => (s.id === intent.screenId ? { ...s, fields: s.fields.filter(f => f !== intent.field) } : s)),
        summary: `Campo "${intent.field}" removido da tela "${intent.screenTitle}".`
      };
    case 'renameField':
      return {
        screens: screens.map(s =>
          s.id === intent.screenId ? { ...s, fields: s.fields.map(f => (f === intent.oldField ? intent.newField : f)) } : s
        ),
        summary: `Campo "${intent.oldField}" trocado por "${intent.newField}" na tela "${intent.screenTitle}".`
      };
    case 'changePrimaryAction':
      return {
        screens: screens.map(s => (s.id === intent.screenId ? { ...s, primaryAction: intent.action } : s)),
        summary: `Ação principal da tela "${intent.screenTitle}" passa a ser "${intent.action}".`
      };
    case 'moveScreen': {
      const moving = screens.find(s => s.id === intent.screenId);
      if (!moving) return { screens, summary: '' };
      const rest = screens.filter(s => s.id !== intent.screenId);
      const targetIdx = rest.findIndex(s => s.id === intent.targetId);
      const insertAt = targetIdx === -1 ? rest.length : intent.position === 'before' ? targetIdx : targetIdx + 1;
      const reordered = [...rest.slice(0, insertAt), moving, ...rest.slice(insertAt)];
      return {
        screens: renumber(reordered),
        summary: `Tela "${intent.screenTitle}" movida para ${intent.position === 'before' ? 'antes' : 'depois'} da tela "${intent.targetTitle}".`
      };
    }
    case 'addScreen': {
      const added: PrototypeScreen = {
        id: newId('proto-screen-chat'),
        stepNumber: screens.length + 1,
        title: intent.title,
        actor: 'Usuário',
        goal: 'Definir o objetivo desta tela',
        fields: [],
        primaryAction: 'Avançar',
        secondaryActions: ['Salvar rascunho'],
        storyTitles: []
      };
      if (intent.position === 'beforeLast' && screens.length > 0) {
        const next = renumber([...screens.slice(0, -1), added, screens[screens.length - 1]]);
        return { screens: next, summary: `Tela "${intent.title}" adicionada antes da última tela, sem campos definidos — adicione os campos depois pelo chat.` };
      }
      if ((intent.position === 'before' || intent.position === 'after') && intent.targetId) {
        const targetIdx = screens.findIndex(s => s.id === intent.targetId);
        if (targetIdx !== -1) {
          const insertAt = intent.position === 'before' ? targetIdx : targetIdx + 1;
          const next = renumber([...screens.slice(0, insertAt), added, ...screens.slice(insertAt)]);
          return {
            screens: next,
            summary: `Tela "${intent.title}" adicionada ${intent.position === 'before' ? 'antes' : 'depois'} da tela "${intent.targetTitle}", sem campos definidos — adicione os campos depois pelo chat.`
          };
        }
      }
      return {
        screens: renumber([...screens, added]),
        summary: `Tela "${intent.title}" adicionada no final, sem campos definidos — adicione os campos depois pelo chat.`
      };
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Proposta (diff a partir das telas estruturadas, nunca do HTML)
// ---------------------------------------------------------------------------------------------

export function buildChatProposal(
  currentVersion: PrototypeVersion,
  screens: PrototypeScreen[],
  html: string,
  source: 'ai' | 'offline',
  notice?: string
): ChatEditProposal {
  const nextVersion: PrototypeVersion = {
    ...currentVersion,
    version: currentVersion.version + 1,
    generatedAt: new Date().toISOString(),
    source,
    screens,
    html
  };
  const diff = diffPrototypeVersions(currentVersion, nextVersion);
  const summary = diff.changes.map(summarizeScreenDiff);
  if (summary.length === 0) {
    summary.push('HTML alterado pela IA conforme a sua mensagem (as telas estruturadas não mudaram).');
  }
  return { screens, html, source, diff, summary, notice };
}

// ---------------------------------------------------------------------------------------------
// Via com IA (com fallback offline) — a única entrada que a UI usa
// ---------------------------------------------------------------------------------------------

async function regeneratePrototypeHtmlWithAI(
  currentHtml: string,
  screens: PrototypeScreen[],
  message: string,
  project: DiscoveryProject,
  session: MeetingSession
): Promise<string | null> {
  const systemPrompt = `Você é um Product Designer e Frontend Architect sênior.
Edite o protótipo HTML5 autossuficiente abaixo conforme a instrução do usuário.
Regras:
- Responda APENAS com o código HTML completo (começando em <!DOCTYPE html>).
- Mantenha o design escuro elegante (tokens: fundo #0f172a, cartões #1e293b, destaque #6366f1, texto #f8fafc).
- Mantenha todas as telas, os campos e as ações existentes, alterando só o que a instrução pede.
- Não invente telas, campos ou textos que não estejam na instrução nem nas telas estruturadas.`;

  const userPrompt = `Projeto: ${project.name} (${project.description})
Sessão: ${session.title}
Instrução do usuário: ${message}
Telas estruturadas (após a edição pedida):
${JSON.stringify(screens, null, 2)}
HTML atual do protótipo:
${currentHtml}`;

  try {
    const raw = await callAI({
      systemPrompt,
      userPrompt,
      temperature: 0.3,
      json: false
    });
    const cleaned = stripCodeFences(raw);
    if (!cleaned || !cleaned.toLowerCase().includes('<html')) return null;
    // O HTML da IA é não confiável: saneia antes de virar proposta (sem script/iframe/on*).
    return sanitizePrototypeHtml(cleaned);
  } catch {
    return null;
  }
}

/**
 * Gera a proposta de edição do chat. Com chave de IA, a IA redesenha o HTML (a edição
 * estruturada, quando reconhecida, já foi aplicada por regras locais antes); sem chave, ou
 * quando a IA falha ou devolve HTML inválido, cai para o wireframe offline remontado por
 * regras locais — e avisa. Nunca sobrescreve os dados do usuário em caso de falha: sem
 * proposta reconhecível, devolve a ajuda em vez de um sucesso falso.
 */
export async function applyChatEditWithAI(
  currentVersion: PrototypeVersion,
  message: string,
  project: DiscoveryProject,
  session: MeetingSession
): Promise<ChatEditOutcome> {
  const parsed = parseChatEdit(message, currentVersion.screens);
  const apiKey = storageService.getApiKey();

  if (parsed.ok) {
    const { screens } = applyChatEdit(currentVersion.screens, parsed.intent);
    if (apiKey) {
      const aiHtml = await regeneratePrototypeHtmlWithAI(currentVersion.html, screens, message, project, session);
      if (aiHtml) return { ok: true, proposal: buildChatProposal(currentVersion, screens, aiHtml, 'ai') };
    }
    return {
      ok: true,
      proposal: buildChatProposal(
        currentVersion,
        screens,
        renderWireframeHtml(project.name, session.title, screens),
        'offline',
        apiKey
          ? 'A IA não devolveu um HTML válido, então o wireframe foi remontado por regras locais — a edição estruturada foi preservada.'
          : undefined
      )
    };
  }

  if (!apiKey) return { ok: false, message: parsed.message };

  const aiHtml = await regeneratePrototypeHtmlWithAI(currentVersion.html, currentVersion.screens, message, project, session);
  if (aiHtml) {
    return {
      ok: true,
      proposal: buildChatProposal(
        currentVersion,
        currentVersion.screens,
        aiHtml,
        'ai',
        'A IA alterou o HTML do protótipo; as telas estruturadas não mudaram.'
      )
    };
  }
  return {
    ok: false,
    message: `${parsed.message} A IA também não conseguiu aplicar essa alteração desta vez — tente reformular o pedido.`
  };
}
