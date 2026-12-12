import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

const REQUIRED_SOURCE_KEYS = [
  'anio',
  'salarioDiario',
  'salarioMensual',
  'aumentoAbs',
  'aumentoNomPct',
  'inflacionDic',
  'aumentoRealPct',
  'salarioReal',
  'tipoCambio',
  'salarioUSD',
  'canasta',
  'canastasCompradas',
  'gobierno',
  'decada'
];

test('RAW_DATA cubre ancla 1987 y años contiguos 1988..2026 con tipos válidos', () => {
  const { RAW_DATA } = loadApp();
  assert.equal(RAW_DATA.length, 40);
  const years = RAW_DATA.map((r) => r.anio);
  for (let i = 0; i < 40; i += 1) {
    assert.equal(years[i], 1987 + i, `falta o desordenado el año ${1987 + i}`);
  }

  for (const row of RAW_DATA) {
    for (const numKey of ['salario', 'inflacionDic', 'tipoCambio', 'canasta']) {
      const val = row[numKey];
      assert.ok(val === null || (typeof val === 'number' && Number.isFinite(val)),
        `campo ${numKey} inválido en ${row.anio}: ${val}`);
    }
    assert.equal(row.moneda, row.anio <= 1992 ? 'MXP' : 'MXN');
    assert.equal(typeof row.gobierno, 'string');
    assert.ok(row.gobierno.trim().length > 0, `falta gobierno en ${row.anio}`);
    assert.equal(typeof row.nota, 'string');
  }

  const row2026 = RAW_DATA.find((r) => r.anio === 2026);
  assert.equal(row2026.inflacionDic, null);
  assert.equal(row2026.tipoCambio, null);
  assert.equal(row2026.canasta, null);

  // Cobertura de canasta: null en 1987..1991 y 2026; numérico > 0 en 1992..2025 (34 años)
  for (const row of RAW_DATA) {
    if (row.anio <= 1991 || row.anio === 2026) {
      assert.equal(row.canasta, null, `se esperaba canasta null en ${row.anio}`);
    } else {
      assert.ok(typeof row.canasta === 'number' && row.canasta > 0, `falta canasta en ${row.anio}`);
    }
  }
  assert.equal(RAW_DATA.find((r) => r.anio === 1992).canasta, 182.80);
  assert.equal(RAW_DATA.find((r) => r.anio === 2017).canasta, 1513.63);
  assert.equal(RAW_DATA.find((r) => r.anio === 2018).canasta, 1586.96);
  assert.equal(RAW_DATA.find((r) => r.anio === 2025).canasta, 2467.15);
});

test('RECONVERSIONES documenta la reforma monetaria de 1993 (1 MXN = 1,000 MXP)', () => {
  const { RECONVERSIONES } = loadApp();
  assert.equal(RECONVERSIONES.length, 1);
  assert.equal(RECONVERSIONES[0].anio, 1993);
  assert.equal(RECONVERSIONES[0].de, 'MXP');
  assert.equal(RECONVERSIONES[0].a, 'MXN');
  assert.equal(RECONVERSIONES[0].factor, 1000);
});

test('FUENTES documenta las 14 columnas con institución, serie y URL', () => {
  const { FUENTES } = loadApp();
  for (const key of REQUIRED_SOURCE_KEYS) {
    const src = FUENTES[key];
    assert.ok(src, `falta fuente para columna ${key}`);
    assert.ok(typeof src.institucion === 'string' && src.institucion.trim().length > 0, `sin institución en ${key}`);
    assert.ok(typeof src.serie === 'string' && src.serie.trim().length > 0, `sin serie en ${key}`);
    assert.ok(typeof src.url === 'string' && /^https?:\/\//.test(src.url), `sin URL válida en ${key}`);
  }
});

test('etiquetas de década tienen paréntesis balanceados y sin truncamiento en toda la serie', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData } = loadApp();
  const data = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  for (const row of data) {
    const dec = row.decada;
    const opens = (dec.match(/\(/g) || []).length;
    const closes = (dec.match(/\)/g) || []).length;
    assert.equal(opens, closes, `paréntesis desbalanceados en década de ${row.anio}: ${dec}`);
    assert.match(dec, /^\d{4}-\d{4}(?: \(parcial\))?$/, `formato de década inválido en ${row.anio}: ${dec}`);
  }
  const r2026 = data.find((r) => r.anio === 2026);
  assert.equal(r2026.decada, '2020-2029 (parcial)');
});

test('gobierno incluye nombre completo y periodo presidencial (YYYY-YYYY) en toda la serie', () => {
  const { RAW_DATA } = loadApp();
  const expectedByYear = (anio) => {
    if (anio === 1987) return 'Miguel de la Madrid Hurtado (1982-1988)';
    if (anio <= 1993) return 'Carlos Salinas de Gortari (1988-1994)';
    if (anio <= 1999) return 'Ernesto Zedillo Ponce de León (1994-2000)';
    if (anio <= 2005) return 'Vicente Fox Quesada (2000-2006)';
    if (anio <= 2011) return 'Felipe Calderón Hinojosa (2006-2012)';
    if (anio <= 2017) return 'Enrique Peña Nieto (2012-2018)';
    if (anio <= 2023) return 'Andrés Manuel López Obrador (2018-2024)';
    return 'Claudia Sheinbaum Pardo (2024-2030)';
  };

  for (const row of RAW_DATA) {
    assert.match(
      row.gobierno,
      /^[^\s()].+\s\(\d{4}-\d{4}\)$/,
      `formato presidente+periodo inválido en ${row.anio}: ${row.gobierno}`
    );
    assert.equal(row.gobierno, expectedByYear(row.anio), `presidente inesperado en ${row.anio}`);
  }
});
