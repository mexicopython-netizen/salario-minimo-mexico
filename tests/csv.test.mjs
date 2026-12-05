import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

test('csvEscape neutraliza inyección de fórmulas en texto pero preserva números negativos', () => {
  const { CONFIG, csvEscape } = loadApp();
  assert.equal(csvEscape(null, 'num', 2, CONFIG), 'N/D');
  assert.equal(csvEscape(NaN, 'num', 2, CONFIG), 'N/D');

  const expectedNeg = new Intl.NumberFormat(CONFIG.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    useGrouping: false
  }).format(-18.5);
  assert.equal(csvEscape(-18.5, 'num', 1, CONFIG), expectedNeg);
  assert.ok(!csvEscape(-18.5, 'num', 1, CONFIG).startsWith("'"));

  assert.equal(csvEscape('=CMD|" /C calc"!A0', 'str', 0, CONFIG), '"\'=CMD|"" /C calc""!A0"');
  assert.equal(csvEscape('+SUM(A1:A2)', 'str', 0, CONFIG), '"\'+SUM(A1:A2)"');
  assert.equal(csvEscape('-2+3', 'str', 0, CONFIG), '"\'-2+3"');
  assert.equal(csvEscape('@SUM(1,1)', 'str', 0, CONFIG), '"\'@SUM(1,1)"');
  assert.equal(csvEscape('  =1+1', 'str', 0, CONFIG), '"\'  =1+1"');
  assert.equal(csvEscape('\t=1+1', 'str', 0, CONFIG), '"\'\t=1+1"');
  assert.equal(csvEscape('＝1+1', 'str', 0, CONFIG), '"\'＝1+1"');
  assert.equal(csvEscape('Texto; con "comillas"', 'str', 0, CONFIG), '"Texto; con ""comillas"""');
});

test('buildCSV incluye BOM UTF-8, CRLF, separador ; y las 14 columnas', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, buildCSV } = loadApp();
  const mx = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  const subset = mx.filter((r) => r.anio === 1988 || r.anio === 2026);
  const csv = buildCSV(subset, CONFIG);

  assert.ok(csv.startsWith('\uFEFF'), 'falta BOM UTF-8');
  assert.ok(!/[^\r]\n/.test(csv.slice(1)), 'debe usar CRLF exclusivamente');
  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0].split(CONFIG.csvSeparador).length, 14);
  assert.match(lines[1], /^1988;/);
  assert.match(lines[1], /;N\/D;/);
  assert.match(lines[2], /^2026;/);
});

test('buildCSVFilename genera nombre dinámico según filtro y fecha', () => {
  const { CONFIG, buildCSVFilename } = loadApp();
  const full = buildCSVFilename([{ anio: 1988 }, { anio: 2026 }], false, CONFIG, '20261205');
  assert.equal(full, 'salario-minimo-mexico-1988-2026-20261205.csv');

  const filt = buildCSVFilename([{ anio: 2018 }, { anio: 2025 }], true, CONFIG, '20261205');
  assert.equal(filt, 'salario-minimo-mexico-2018-2025-filtrado-20261205.csv');
});
