import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';
import { SYNTHETIC_CONFIG, CHAINED_RECONVERSIONES, SYNTHETIC_RAW } from './fixtures.mjs';

test('enrichData no muta la entrada y excluye el año ancla fuera de anioInicio..anioFin', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData } = loadApp();
  const snapshot = JSON.stringify(SYNTHETIC_RAW);
  const res = enrichData(SYNTHETIC_RAW, SYNTHETIC_CONFIG, CHAINED_RECONVERSIONES);
  assert.equal(JSON.stringify(SYNTHETIC_RAW), snapshot);
  assert.equal(res.length, 6);
  assert.equal(res[0].anio, 1988);
  assert.equal(res[res.length - 1].anio, 1993);

  const realData = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  assert.equal(realData.length, 39);
  assert.equal(realData[0].anio, 1988);
  assert.equal(realData[38].anio, 2026);
});

test('getReconversionFactor y reconversión encadenada preservan escalas y variaciones %', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, getReconversionFactor } = loadApp();
  assert.equal(getReconversionFactor(1988, CHAINED_RECONVERSIONES), 100000);
  assert.equal(getReconversionFactor(1990, CHAINED_RECONVERSIONES), 100);
  assert.equal(getReconversionFactor(1992, CHAINED_RECONVERSIONES), 1);

  const res = enrichData(SYNTHETIC_RAW, SYNTHETIC_CONFIG, CHAINED_RECONVERSIONES);
  const r1988 = res.find((r) => r.anio === 1988);
  const r1992 = res.find((r) => r.anio === 1992);
  // 200000 / 100000 = 2.0 diario; mensual = 60; tipoCambio = 2.0 => USD = 30
  assert.ok(Math.abs(r1988.salarioDiario - 2) < 1e-12);
  assert.ok(Math.abs(r1988.salarioMensual - 60) < 1e-12);
  assert.ok(Math.abs(r1988.salarioUSD - 30) < 1e-12);
  assert.equal(r1988.reconvertido, true);
  // 1991: 500/100 = 5; 1992: 6 => +20%
  assert.ok(Math.abs(r1992.aumentoNomPct - 20) < 1e-9);
  assert.equal(r1992.reconvertido, false);

  // México 1988, 1992 (canasta ya en MXN sin reconversión) y continuidad 1992->1993
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  const mx1988 = mx.find((r) => r.anio === 1988);
  const mx1992 = mx.find((r) => r.anio === 1992);
  const mx1993 = mx.find((r) => r.anio === 1993);
  assert.ok(Math.abs(mx1988.salarioUSD - (8 * 30.4 / 2.2871)) < 1e-9);
  assert.ok(Math.abs(mx1988.aumentoNomPct - ((8000 / 6470 - 1) * 100)) < 1e-9);
  assert.equal(mx1992.canasta, 182.80);
  assert.ok(Math.abs(mx1992.canastasCompradas - (13.33 * 30.4 / 182.80)) < 1e-9);
  assert.ok(Math.abs(mx1993.aumentoNomPct - ((14.27 / 13.33 - 1) * 100)) < 1e-9);
});

test('aumentoRealPct usa fórmula exacta en hiperinflación y normaliza división entre cero', () => {
  const { enrichData } = loadApp();
  const res = enrichData(SYNTHETIC_RAW, SYNTHETIC_CONFIG, CHAINED_RECONVERSIONES);
  const r1988 = res.find((r) => r.anio === 1988);
  const r1989 = res.find((r) => r.anio === 1989);
  // nominal 1988 = +100%, inflacion = +150% => (2 / 2.5 - 1)*100 = -20% (sin aprox lineal -50%)
  assert.ok(Math.abs(r1988.aumentoRealPct - (-20)) < 1e-9);
  assert.equal(r1988.hiperinflacion, true);
  assert.equal(r1988.nominalMenorInflacion, true);

  assert.equal(r1989.salarioUSD, null);
  assert.equal(r1989.canastasCompradas, null);
});

test('salarioReal encadena hacia atrás y rompe cadena ante N/D intermedio sin interpolar', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData } = loadApp();
  const res = enrichData(SYNTHETIC_RAW, SYNTHETIC_CONFIG, CHAINED_RECONVERSIONES);
  // En synthetic, último con inflación es 1992; 1991 tiene inflacion 10 -> OK; 1990 tiene null -> rompe para 1989 y 1988!
  // Espera: para llegar de 1990 a 1992 solo hace falta inflacion de 1991 y 1992; para 1989 falta inflacion de 1990 (null)!
  const s1989 = res.find((r) => r.anio === 1989);
  const s1990 = res.find((r) => r.anio === 1990);
  const s1991 = res.find((r) => r.anio === 1991);
  const s1992 = res.find((r) => r.anio === 1992);
  const s1993 = res.find((r) => r.anio === 1993);

  assert.equal(s1989.salarioReal, null);
  assert.equal(s1990.aumentoRealPct, null);
  assert.ok(Math.abs(s1992.salarioReal - s1992.salarioMensual) < 1e-9);
  assert.ok(Math.abs(s1991.salarioReal - s1991.salarioMensual * 1.05) < 1e-9);
  assert.ok(Math.abs(s1990.salarioReal - s1990.salarioMensual * 1.05 * 1.10) < 1e-9);
  assert.equal(s1993.salarioReal, null);

  // Invariante sobre México 1988..2025: (salarioReal_t / salarioReal_{t-1} - 1)*100 === aumentoRealPct_t
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  assert.equal(mx.find((r) => r.anio === 2026).salarioReal, null);
  const r2025 = mx.find((r) => r.anio === 2025);
  assert.ok(Math.abs(r2025.salarioReal - r2025.salarioMensual) < 1e-9);
  for (let i = 1; i < mx.length; i += 1) {
    const prev = mx[i - 1];
    const curr = mx[i];
    if (prev.salarioReal !== null && curr.salarioReal !== null) {
      const ratioPct = (curr.salarioReal / prev.salarioReal - 1) * 100;
      assert.ok(Math.abs(ratioPct - curr.aumentoRealPct) < 1e-9, `desajuste real en ${curr.anio}`);
    }
  }
});

test('clasifica décadas correctamente incluyendo parciales', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData } = loadApp();
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  assert.equal(mx.find((r) => r.anio === 1988).decada, '1988-1989 (parcial)');
  assert.equal(mx.find((r) => r.anio === 1989).decada, '1988-1989 (parcial)');
  assert.equal(mx.find((r) => r.anio === 1995).decada, '1990-1999');
  assert.equal(mx.find((r) => r.anio === 2005).decada, '2000-2009');
  assert.equal(mx.find((r) => r.anio === 2015).decada, '2010-2019');
  assert.equal(mx.find((r) => r.anio === 2025).decada, '2020-2029 (parcial)');
});
