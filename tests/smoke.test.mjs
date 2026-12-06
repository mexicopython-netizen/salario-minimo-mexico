import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readIndex, loadApp } from './load-app.mjs';

test('index.html es un documento completo en español', () => {
  const html = readIndex();
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html.trimEnd(), /<\/html>$/);
  assert.match(html, /<html lang="es"/);
  assert.match(html, /<meta charset="UTF-8">/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<title>[^<]{20,}<\/title>/);
});

test('incluye los cuatro marcadores de sección obligatorios', () => {
  const html = readIndex();
  for (const marker of ['<!-- ===== ESTILOS ===== -->', '// ===== CONFIGURACIÓN =====', '// ===== DATOS =====', '// ===== LÓGICA =====']) {
    assert.ok(html.includes(marker), `falta el marcador ${marker}`);
  }
});

test('carga Chart.js 4.6.2 desde CDN con SRI y crossorigin', () => {
  const html = readIndex();
  const tag = html.match(/<script[^>]+chart\.js@4\.6\.2[^>]*>/);
  assert.ok(tag, 'no se encontró el script de Chart.js 4.6.2');
  assert.match(tag[0], /crossorigin="anonymous"/);
  assert.match(tag[0], /integrity="sha384-[A-Za-z0-9+/=]+"/);
});

test('declara CSP y enlace para saltar al contenido', () => {
  const html = readIndex();
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /class="skip-link" href="#contenido"/);
  assert.match(html, /<main id="contenido"/);
});

test('el script de la app se evalúa sin DOM y expone CONFIG de México', () => {
  const app = loadApp();
  assert.equal(app.CONFIG.pais, 'México');
  assert.equal(app.CONFIG.locale, 'es-MX');
  assert.equal(app.CONFIG.monedaISO, 'MXN');
  assert.ok(Object.isFrozen(app.CONFIG));
});

test('expone las 8 funciones nombradas obligatorias del contrato', () => {
  const app = loadApp();
  const required = [
    'enrichData',
    'filterData',
    'renderTable',
    'renderTotals',
    'renderCharts',
    'renderConclusions',
    'exportCSV',
    'renderAll'
  ];
  for (const fnName of required) {
    assert.equal(typeof app[fnName], 'function', `falta la función ${fnName}`);
  }
});
