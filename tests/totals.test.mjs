import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';
import { SYNTHETIC_CONFIG, CHAINED_RECONVERSIONES, SYNTHETIC_RAW } from './fixtures.mjs';

test('computeTotals calcula promedios excluyendo N/D con validCount y allNull', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, computeTotals } = loadApp();
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  const subset88_91 = mx.filter((r) => r.anio <= 1991);

  const totals = computeTotals(subset88_91);
  assert.equal(totals.totalCount, 4);
  assert.equal(totals.hasHyperinflation, false);
  assert.equal(totals.byColumn.canasta.mean, null);
  assert.equal(totals.byColumn.canasta.validCount, 0);
  assert.equal(totals.byColumn.canasta.allNull, true);

  assert.equal(totals.byColumn.salarioDiario.validCount, 4);
  assert.equal(totals.byColumn.salarioDiario.allNull, false);
  const expectedMean = (8 + 10.08 + 11.9 + 13.33) / 4;
  assert.ok(Math.abs(totals.byColumn.salarioDiario.mean - expectedMean) < 1e-9);
});

test('computeTotals detecta hiperinflación y maneja arreglo vacío', () => {
  const { enrichData, computeTotals } = loadApp();
  const syn = enrichData(SYNTHETIC_RAW, SYNTHETIC_CONFIG, CHAINED_RECONVERSIONES);
  const tSyn = computeTotals(syn);
  assert.equal(tSyn.hasHyperinflation, true);

  const tEmpty = computeTotals([]);
  assert.equal(tEmpty.totalCount, 0);
  assert.equal(tEmpty.hasHyperinflation, false);
  assert.equal(tEmpty.byColumn.salarioDiario.mean, null);
  assert.equal(tEmpty.byColumn.salarioDiario.validCount, 0);
});
