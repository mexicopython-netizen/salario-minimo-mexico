import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

test('computeConclusions devuelve "No hay suficientes datos" cuando hay < 2 años válidos', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, computeConclusions } = loadApp();
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);

  const one = computeConclusions(mx.filter((r) => r.anio === 2025), mx, CONFIG);
  assert.equal(one.insufficientData, true);
  assert.equal(one.message, 'No hay suficientes datos');
  assert.equal(one.isFiltered, true);

  const empty = computeConclusions([], mx, CONFIG);
  assert.equal(empty.insufficientData, true);
  assert.equal(empty.message, 'No hay suficientes datos');
});

test('computeConclusions calcula extremos, acumulado encadenado y canastas en serie completa', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, computeConclusions } = loadApp();
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  const c = computeConclusions(mx, mx, CONFIG);

  assert.equal(c.insufficientData, false);
  assert.equal(c.isFiltered, false);
  assert.equal(c.anioMin, 1988);
  assert.equal(c.anioMax, 2026);
  assert.equal(c.totalYears, 39);
  assert.equal(c.validRealYears, 38);
  assert.deepEqual(c.missingRealYears, [2026]);
  assert.equal(c.hasGaps, false);
  assert.equal(c.maxReal.anio, 2020);
  assert.equal(c.minReal.anio, 1988);

  // Invariante: acumulado 1989..2025 === (salarioReal_2025 / salarioReal_1988 - 1) * 100
  const sub89_25 = mx.filter((r) => r.anio >= 1989 && r.anio <= 2025);
  const cSub = computeConclusions(sub89_25, mx, CONFIG);
  const r1988 = mx.find((r) => r.anio === 1988);
  const r2025 = mx.find((r) => r.anio === 2025);
  const expectedCum = (r2025.salarioReal / r1988.salarioReal - 1) * 100;
  assert.ok(Math.abs(cSub.acumuladoRealPct - expectedCum) < 1e-9);

  // Canastas 2018..2025
  assert.equal(c.minCanastas.anio, 2018);
  assert.equal(c.maxCanastas.anio, 2025);
  assert.ok(c.maxCanastas.valor > c.minCanastas.valor);
});

test('computeConclusions advierte años no contiguos tras filtrar', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, computeConclusions } = loadApp();
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  const nonContiguous = mx.filter((r) => r.aumentoRealPct !== null && r.aumentoRealPct > 10);
  const c = computeConclusions(nonContiguous, mx, CONFIG);

  assert.equal(c.isFiltered, true);
  assert.equal(c.hasGaps, true);
  assert.ok(c.warnings.some((w) => w.includes('no contiguos')));
});
