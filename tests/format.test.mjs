import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

test('formateadores devuelven N/D ante null, undefined, NaN o Infinity', () => {
  const { CONFIG, fmtMoneda, fmtUSD, fmtPct, fmtNum } = loadApp();
  for (const bad of [null, undefined, NaN, Infinity, -Infinity, '123']) {
    assert.equal(fmtMoneda(bad, CONFIG), 'N/D');
    assert.equal(fmtUSD(bad, CONFIG), 'N/D');
    assert.equal(fmtPct(bad, CONFIG), 'N/D');
    assert.equal(fmtNum(bad, CONFIG), 'N/D');
  }
});

test('fmtMoneda formatea con Intl en locale y moneda de CONFIG a 2 decimales', () => {
  const { CONFIG, fmtMoneda } = loadApp();
  const expected = new Intl.NumberFormat(CONFIG.locale, {
    style: 'currency',
    currency: CONFIG.monedaISO,
    minimumFractionDigits: CONFIG.decimalesMoneda,
    maximumFractionDigits: CONFIG.decimalesMoneda
  });
  assert.equal(fmtMoneda(9577.216, CONFIG), expected.format(9577.216));
  assert.equal(fmtMoneda(0, CONFIG), expected.format(0));
  assert.equal(fmtMoneda(-125.4, CONFIG), expected.format(-125.4));
});

test('fmtUSD distingue dólares estadounidenses con US$ y 2 decimales', () => {
  const { CONFIG, fmtUSD } = loadApp();
  const nf = new Intl.NumberFormat(CONFIG.locale, {
    minimumFractionDigits: CONFIG.decimalesMoneda,
    maximumFractionDigits: CONFIG.decimalesMoneda
  });
  assert.equal(fmtUSD(498.814, CONFIG), `US$${nf.format(498.814)}`);
  assert.equal(fmtUSD(-10.5, CONFIG), `-US$${nf.format(10.5)}`);
});

test('fmtPct formatea porcentaje a 1 decimal con opción signed', () => {
  const { CONFIG, fmtPct } = loadApp();
  const plain = new Intl.NumberFormat(CONFIG.locale, {
    minimumFractionDigits: CONFIG.decimalesPct,
    maximumFractionDigits: CONFIG.decimalesPct
  });
  const signed = new Intl.NumberFormat(CONFIG.locale, {
    minimumFractionDigits: CONFIG.decimalesPct,
    maximumFractionDigits: CONFIG.decimalesPct,
    signDisplay: 'exceptZero'
  });
  assert.equal(fmtPct(51.66, CONFIG), `${plain.format(51.66)}%`);
  assert.equal(fmtPct(12.34, CONFIG, { signed: true }), `${signed.format(12.34)}%`);
  assert.equal(fmtPct(-4.56, CONFIG, { signed: true }), `${signed.format(-4.56)}%`);
  assert.equal(fmtPct(0, CONFIG, { signed: true }), `${signed.format(0)}%`);
});

test('fmtNum permite configurar decimales y separador de miles', () => {
  const { CONFIG, fmtNum } = loadApp();
  const nf2 = new Intl.NumberFormat(CONFIG.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  assert.equal(fmtNum(1234.567, CONFIG, 2), nf2.format(1234.567));
  assert.equal(fmtNum(1988, CONFIG, 0, false), '1988');
});
