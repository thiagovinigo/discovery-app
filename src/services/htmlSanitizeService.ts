import DOMPurify from 'dompurify';

/**
 * Sanitização do HTML de protótipo não confiável (correção nº 2 do Top 5 da auditoria).
 *
 * O HTML do protótipo vem da IA (sem validação além de conter `<html`) ou de JSON importado,
 * e era executado na origem do app no iframe do PDF e no arquivo baixado. Aqui ele passa por
 * DOMPurify antes de ser persistido ou consumido nesses pontos.
 *
 * Remove: `script`, `iframe`, `object`, `embed`, `form`, `base`, `link` e `meta` (estes dois
 * últimos já caem no padrão do DOMPurify, mas ficam explícitos), handlers de evento (`on*`) e
 * URIs `javascript:` — tudo isso já é o padrão do DOMPurify; as listas abaixo são defesa em
 * profundidade. Preserva o HTML de apresentação: estrutura, `<style>`, estilos inline, links
 * seguros, `<title>` e o idioma do documento.
 *
 * O wireframe offline NÃO passa por aqui na geração: ele é montado localmente a partir de dados
 * já escapados e a navegação dele depende de `<script>`/`onclick` dentro do iframe sandboxed
 * da pré-visualização. Ele só é saneado nos pontos de consumo fora do sandbox (PDF e download).
 */

const FORBID_TAGS = ['script', 'iframe', 'object', 'embed', 'form', 'base', 'link', 'meta'];

let purifier: ReturnType<typeof DOMPurify> | null = null;

function getPurifier(): ReturnType<typeof DOMPurify> | null {
  if (purifier) return purifier;
  if (typeof window === 'undefined') return null;
  purifier = DOMPurify(window);
  return purifier;
}

/**
 * Saneia o HTML de um protótipo. Documento completo (`<html…>`) volta como documento completo
 * (com `<!DOCTYPE html>` e `<meta charset="utf-8">` — o DOMPurify descarta o `meta` original);
 * fragmento volta como fragmento. Entrada vazia devolve string vazia. Sem DOM disponível
 * (nunca acontece neste app client-only), falha fechada: devolve string vazia em vez de HTML cru.
 */
export function sanitizePrototypeHtml(html: string): string {
  if (!html) return '';
  const purify = getPurifier();
  if (!purify || !purify.isSupported) return '';

  const isDocument = /<html[\s>]/i.test(html);
  const clean = purify.sanitize(html, {
    WHOLE_DOCUMENT: isDocument,
    FORBID_TAGS
  });
  if (!isDocument) return clean;

  const withDoctype = clean.startsWith('<!DOCTYPE html>') ? clean : `<!DOCTYPE html>\n${clean}`;
  // O DOMPurify remove o <meta charset> original; sem ele o arquivo baixado pode ser lido com
  // a codificação errada (acentos). É uma string fixa, sem dado do usuário — seguro reinserir.
  if (/<meta\s+charset/i.test(withDoctype)) return withDoctype;
  return withDoctype.replace(/<head(\s[^>]*)?>/i, match => `${match}\n  <meta charset="utf-8" />`);
}
