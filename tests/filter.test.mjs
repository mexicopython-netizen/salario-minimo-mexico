import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

test('filterData aplica filtros AND combinables', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, filterData } = loadApp();
  const data = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);

  const dec90 = filterData(data, {
    anioMin: 1988, anioMax: 2026, decada: '1990-1999',
    gobierno: 'todos', aumentoRealMin: '', soloPerdidaNominal: false, searchQuery: ''
  }, CONFIG);
  assert.equal(dec90.length, 10);
  assert.equal(dec90[0].anio, 1990);
  assert.equal(dec90[9].anio, 1999);

  const highReal = filterData(data, {
    anioMin: 2018, anioMax: 2026, decada: 'todas',
    gobierno: 'Andrés Manuel López Obrador', aumentoRealMin: '10',
    soloPerdidaNominal: false, searchQuery: ''
  }, CONFIG);
  assert.ok(highReal.length >= 4);
  assert.ok(highReal.every((r) => r.anio >= 2018 && r.aumentoRealPct > 10 && r.gobierno.includes('López Obrador')));

  const lossNominal = filterData(data, {
    anioMin: 1988, anioMax: 2026, decada: 'todas',
    gobierno: 'todos', aumentoRealMin: '', soloPerdidaNominal: true, searchQuery: ''
  }, CONFIG);
  assert.ok(lossNominal.length > 0);
  assert.ok(lossNominal.every((r) => r.aumentoNomPct !== null && r.inflacionDic !== null && r.aumentoNomPct < r.inflacionDic));

  const inverted = filterData(data, {
    anioMin: 2020, anioMax: 2010, decada: 'todas',
    gobierno: 'todos', aumentoRealMin: '', soloPerdidaNominal: false, searchQuery: ''
  }, CONFIG);
  assert.equal(inverted.length, 0);
});

test('countActiveFilters cuenta exactamente los criterios activos', () => {
  const { CONFIG, countActiveFilters } = loadApp();
  const base = {
    anioMin: CONFIG.anioInicio, anioMax: CONFIG.anioFin, decada: 'todas',
    gobierno: 'todos', aumentoRealMin: '', soloPerdidaNominal: false, searchQuery: ''
  };
  assert.equal(countActiveFilters(base, CONFIG), 0);
  assert.equal(countActiveFilters({
    ...base,
    anioMin: 2000,
    decada: '2000-2009',
    aumentoRealMin: '0',
    soloPerdidaNominal: true,
    searchQuery: 'fox'
  }, CONFIG), 5);
});
