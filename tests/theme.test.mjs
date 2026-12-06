import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp } from './load-app.mjs';

test('resolveTheme respeta valores en lista blanca light/dark', () => {
  const { resolveTheme } = loadApp();
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

test('resolveTheme ignora valores manipulados o desconocidos y usa prefersDark', () => {
  const { resolveTheme } = loadApp();
  assert.equal(resolveTheme('<script>alert(1)</script>', true), 'dark');
  assert.equal(resolveTheme('auto', false), 'light');
  assert.equal(resolveTheme('', true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme(undefined, true), 'dark');
});

test('safeGetTheme y safeSetTheme resisten excepciones o storage manipulado', () => {
  const { safeGetTheme, safeSetTheme } = loadApp();
  const brokenStorage = {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceededError'); }
  };
  assert.equal(safeGetTheme(brokenStorage, 'smd-tema'), null);
  assert.equal(safeSetTheme(brokenStorage, 'smd-tema', 'dark'), false);
  assert.equal(safeGetTheme(null, 'smd-tema'), null);

  const mem = new Map([['smd-tema', 'evil']]);
  const fakeStorage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v)
  };
  assert.equal(safeGetTheme(fakeStorage, 'smd-tema'), null);
  assert.equal(safeSetTheme(fakeStorage, 'smd-tema', 'evil'), false);
  assert.equal(safeSetTheme(fakeStorage, 'smd-tema', 'dark'), true);
  assert.equal(safeGetTheme(fakeStorage, 'smd-tema'), 'dark');
});
