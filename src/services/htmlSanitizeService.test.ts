import { describe, expect, it } from 'vitest';
import { sanitizePrototypeHtml } from './htmlSanitizeService';

const MALICIOUS_DOC = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Protótipo</title>
  <style>body { margin: 0; } .card { color: #f8fafc; }</style>
  <script src="https://evil.example/x.js"></script>
</head>
<body onload="alert(1)">
  <h1>Protótipo IA</h1>
  <button onclick="alert(2)">Avançar</button>
  <script>alert(3)</script>
  <iframe src="https://evil.example"></iframe>
  <object data="https://evil.example/x.swf"></object>
  <embed src="https://evil.example/x.swf" />
  <form action="https://evil.example/rouba"><input name="chave" /></form>
  <a href="javascript:alert(4)">clique</a>
  <img src="x" onerror="alert(5)" />
  <svg onload="alert(6)"><circle r="10" /></svg>
  <p style="color: blue;">texto legítimo</p>
  <a href="https://loja.example/produto">link legítimo</a>
</body>
</html>`;

describe('sanitizePrototypeHtml (correção nº 2 da auditoria)', () => {
  it('remove <script> (inline e com src)', () => {
    const clean = sanitizePrototypeHtml(MALICIOUS_DOC);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('alert(3)');
    expect(clean).not.toContain('evil.example/x.js');
  });

  it('remove <iframe>, <object> e <embed>', () => {
    const clean = sanitizePrototypeHtml(MALICIOUS_DOC);
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('<object');
    expect(clean).not.toContain('<embed');
    expect(clean).not.toContain('evil.example');
  });

  it('remove <form> (o formulário some, sem o action externo)', () => {
    const clean = sanitizePrototypeHtml(MALICIOUS_DOC);
    expect(clean).not.toContain('<form');
    expect(clean).not.toContain('evil.example/rouba');
  });

  it('remove handlers de evento (on*)', () => {
    const clean = sanitizePrototypeHtml(MALICIOUS_DOC);
    expect(clean).not.toMatch(/on\w+\s*=/i);
    expect(clean).not.toContain('alert(1)');
    expect(clean).not.toContain('alert(2)');
    expect(clean).not.toContain('alert(5)');
    expect(clean).not.toContain('alert(6)');
  });

  it('remove href javascript:', () => {
    const clean = sanitizePrototypeHtml(MALICIOUS_DOC);
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('alert(4)');
  });

  it('preserva o HTML legítimo de apresentação do protótipo', () => {
    const clean = sanitizePrototypeHtml(MALICIOUS_DOC);
    expect(clean).toContain('<h1>Protótipo IA</h1>');
    expect(clean).toContain('<button>Avançar</button>');
    expect(clean).toContain('<style>body { margin: 0; } .card { color: #f8fafc; }</style>');
    expect(clean).toContain('<p style="color: blue;">texto legítimo</p>');
    expect(clean).toContain('<a href="https://loja.example/produto">link legítimo</a>');
    expect(clean).toContain('<svg><circle r="10"></circle></svg>');
    expect(clean).toContain('<title>Protótipo</title>');
  });

  it('documento completo mantém doctype e ganha meta charset utf-8', () => {
    const clean = sanitizePrototypeHtml(MALICIOUS_DOC);
    expect(clean.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(clean).toContain('<meta charset="utf-8"');
    expect(clean).toContain('<html lang="pt-BR">');
  });

  it('remove <link> externo e <meta http-equiv="refresh">', () => {
    const clean = sanitizePrototypeHtml(
      '<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0;url=https://evil.example" />' +
        '<link rel="stylesheet" href="https://evil.example/x.css" /></head><body><p>ok</p></body></html>'
    );
    expect(clean).not.toContain('evil.example');
    expect(clean).not.toContain('<link');
    expect(clean).not.toContain('http-equiv');
    expect(clean).toContain('<p>ok</p>');
  });

  it('fragmento sem <html> continua fragmento (sem doctype inventado)', () => {
    const clean = sanitizePrototypeHtml('<h1>Oi</h1><script>alert(1)</script><p>texto</p>');
    expect(clean).toContain('<h1>Oi</h1>');
    expect(clean).toContain('<p>texto</p>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<!DOCTYPE html>');
  });

  it('entrada vazia devolve string vazia', () => {
    expect(sanitizePrototypeHtml('')).toBe('');
  });
});
