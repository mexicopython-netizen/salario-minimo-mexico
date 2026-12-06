import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

test('normalizeText elimina acentos, normaliza mayúsculas y recorta espacios', () => {
  const { normalizeText } = loadApp();
  assert.equal(normalizeText('  Andrés Manuel López Obrador  '), 'andres manuel lopez obrador');
  assert.equal(normalizeText('MÉXICO 1988–2026'), 'mexico 1988–2026');
  assert.equal(normalizeText(null), '');
});

test('matchesSearch busca sin acentos en año, gobierno, década y nota', () => {
  const { matchesSearch } = loadApp();
  const row = {
    anio: 2019,
    gobierno: 'Andrés Manuel López Obrador',
    decada: '2010-2019',
    nota: 'Zona General (se crea ZLFN en $176.72).'
  };
  assert.equal(matchesSearch(row, ''), true);
  assert.equal(matchesSearch(row, '   '), true);
  assert.equal(matchesSearch(row, 'lopez'), true);
  assert.equal(matchesSearch(row, 'ANDRÉS'), true);
  assert.equal(matchesSearch(row, '2019'), true);
  assert.equal(matchesSearch(row, 'zlfn'), true);
  assert.equal(matchesSearch(row, 'salinas'), false);
});

test('paginateRows calcula rangos y ajusta página fuera de límites', () => {
  const { paginateRows } = loadApp();
  const items = Array.from({ length: 39 }, (_, i) => ({ anio: 1988 + i }));
  const p1 = paginateRows(items, 1, 25);
  assert.equal(p1.pageRows.length, 25);
  assert.equal(p1.start, 1);
  assert.equal(p1.end, 25);
  assert.equal(p1.totalPages, 2);

  const p2 = paginateRows(items, 9, 25);
  assert.equal(p2.page, 2);
  assert.equal(p2.pageRows.length, 14);
  assert.equal(p2.start, 26);
  assert.equal(p2.end, 39);

  const empty = paginateRows([], 2, 10);
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.start, 0);
  assert.equal(empty.end, 0);
  assert.equal(empty.pageRows.length, 0);
});
