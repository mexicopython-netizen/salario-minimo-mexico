import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp, readIndex } from './load-app.mjs';

test('sortRows ordena numéricos dejando N/D (null) siempre al final', () => {
  const { sortRows } = loadApp();
  const sample = [
    { anio: 2020, canasta: 1713.89, gobierno: 'López Obrador' },
    { anio: 2026, canasta: null, gobierno: 'Sheinbaum' },
    { anio: 2018, canasta: 1586.96, gobierno: 'López Obrador' },
    { anio: 1990, canasta: null, gobierno: 'Salinas' }
  ];
  const snapshot = JSON.stringify(sample);

  const asc = sortRows(sample, 'canasta', 'asc', 'es-MX');
  assert.equal(JSON.stringify(sample), snapshot);
  assert.deepEqual(asc.map((r) => r.anio), [2018, 2020, 1990, 2026]);

  const desc = sortRows(sample, 'canasta', 'desc', 'es-MX');
  assert.deepEqual(desc.map((r) => r.anio), [2020, 2018, 1990, 2026]);
});

test('sortRows ordena texto en español con desempate estable por año', () => {
  const { sortRows } = loadApp();
  const sample = [
    { anio: 2021, gobierno: 'Álvaro' },
    { anio: 2019, gobierno: 'Andrés' },
    { anio: 2020, gobierno: 'Álvaro' },
    { anio: 2022, gobierno: '' }
  ];
  const asc = sortRows(sample, 'gobierno', 'asc', 'es-MX');
  assert.deepEqual(asc.map((r) => r.anio), [2020, 2021, 2019, 2022]);

  const desc = sortRows(sample, 'gobierno', 'desc', 'es-MX');
  assert.deepEqual(desc.map((r) => r.anio), [2019, 2020, 2021, 2022]);
});

test('index.html no utiliza innerHTML, outerHTML ni insertAdjacentHTML', () => {
  const html = readIndex();
  assert.doesNotMatch(html, /\.(innerHTML|outerHTML|insertAdjacentHTML)\b/);
});
