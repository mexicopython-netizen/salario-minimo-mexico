import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

test('symlog y symlogInv son simétricas, monótonas y reversibles', () => {
  const { symlog, symlogInv } = loadApp();
  assert.equal(symlog(0), 0);
  assert.equal(symlogInv(0), 0);
  assert.equal(symlog(null), null);
  assert.equal(symlogInv(undefined), null);

  for (const v of [1, 10, 51.66, 5000]) {
    assert.ok(Math.abs(symlog(-v) + symlog(v)) < 1e-12);
  }

  const ordered = [-100, -10, 0, 10, 100, 5000].map((v) => symlog(v));
  for (let i = 1; i < ordered.length; i += 1) {
    assert.ok(ordered[i] > ordered[i - 1]);
  }

  for (const v of [-99.9, -18.5, 0, 50, 5000]) {
    const roundTrip = symlogInv(symlog(v));
    assert.ok(Math.abs(roundTrip - v) < 1e-9, `falló roundTrip para ${v}`);
  }
});

test('groupRealIncrease agrupa en orden cronológico excluyendo N/D', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, groupRealIncrease } = loadApp();
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);

  const byDec = groupRealIncrease(mx, 'decada');
  assert.equal(byDec.length, 5);
  assert.equal(byDec[0].label, '1988-1989 (parcial)');
  assert.equal(byDec[0].n, 2);
  assert.equal(byDec[4].label, '2020-2029 (parcial)');
  // 2020..2025 son 6 años válidos (2026 es N/D)
  assert.equal(byDec[4].n, 6);

  const only2026 = groupRealIncrease(mx.filter((r) => r.anio === 2026), 'gobierno');
  assert.equal(only2026.length, 1);
  assert.equal(only2026[0].n, 0);
  assert.equal(only2026[0].mean, null);
});
