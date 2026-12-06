import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readIndex } from './load-app.mjs';

function parseHex(hex) {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Color hex inválido: ${hex}`);
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = parseHex(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function extractVars(css, selectorPattern) {
  const match = css.match(selectorPattern);
  if (!match) return {};
  const vars = {};
  for (const line of match[1].matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})/g)) {
    vars[line[1]] = line[2];
  }
  return vars;
}

test('cumple contraste WCAG 2.1 AA en tema claro y oscuro', () => {
  const html = readIndex();
  const styleMatch = html.match(/<style id="app-styles">([\s\S]*?)<\/style>/);
  assert.ok(styleMatch, 'falta <style id="app-styles">');
  const css = styleMatch[1];

  const light = extractVars(css, /:root\s*\{([\s\S]*?)\}/);
  const dark = extractVars(css, /\[data-theme="dark"\]\s*\{([\s\S]*?)\}/);

  for (const [name, theme] of [['claro', light], ['oscuro', dark]]) {
    assert.ok(theme['--bg-page'], `falta --bg-page en ${name}`);
    assert.ok(theme['--bg-surface'], `falta --bg-surface en ${name}`);
    assert.ok(contrastRatio(theme['--text-primary'], theme['--bg-page']) >= 4.5, `text-primary/bg-page < 4.5 en ${name}`);
    assert.ok(contrastRatio(theme['--text-primary'], theme['--bg-surface']) >= 4.5, `text-primary/bg-surface < 4.5 en ${name}`);
    assert.ok(contrastRatio(theme['--text-secondary'], theme['--bg-page']) >= 4.5, `text-secondary/bg-page < 4.5 en ${name}`);
    assert.ok(contrastRatio(theme['--text-secondary'], theme['--bg-surface']) >= 4.5, `text-secondary/bg-surface < 4.5 en ${name}`);
    assert.ok(contrastRatio(theme['--accent-contrast'], theme['--accent']) >= 4.5, `accent-contrast/accent < 4.5 en ${name}`);
    assert.ok(contrastRatio(theme['--border-strong'], theme['--bg-surface']) >= 3.0, `border-strong/bg-surface < 3.0 en ${name}`);
    assert.ok(contrastRatio(theme['--series-pos'], theme['--bg-surface']) >= 3.0, `series-pos/bg-surface < 3.0 en ${name}`);
    assert.ok(contrastRatio(theme['--series-neg'], theme['--bg-surface']) >= 3.0, `series-neg/bg-surface < 3.0 en ${name}`);
    assert.ok(contrastRatio(theme['--focus-ring'], theme['--bg-page']) >= 3.0, `focus-ring/bg-page < 3.0 en ${name}`);
    assert.ok(contrastRatio(theme['--focus-ring'], theme['--bg-surface']) >= 3.0, `focus-ring/bg-surface < 3.0 en ${name}`);
  }
});

test('incluye reglas responsive, tabla sticky, tabular-nums, focus-visible y reduced-motion', () => {
  const html = readIndex();
  assert.match(html, /@media\s*\(min-width:\s*768px\)/);
  assert.match(html, /@media\s*\(min-width:\s*1024px\)/);
  assert.match(html, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /position:\s*sticky/);
  assert.match(html, /font-variant-numeric:\s*tabular-nums/);
  assert.match(html, /\.chart-box\s*\{[^}]*height:\s*320px/);
});
