import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readIndex, extractAppScript } from './load-app.mjs';

function createFakeDomEnvironment({ chartAvailable = true } = {}) {
  const idMap = new Map();
  const docListeners = new Map();

  class FakeClassList {
    constructor(el) {
      this.el = el;
      this.set = new Set();
    }
    add(...cls) { cls.forEach((c) => this.set.add(c)); }
    remove(...cls) { cls.forEach((c) => this.set.delete(c)); }
    contains(c) { return this.set.has(c); }
  }

  class FakeNode {
    constructor(tagName) {
      this.tagName = String(tagName || '').toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this.listeners = new Map();
      this.classList = new FakeClassList(this);
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.value = '';
      this.title = '';
      this.href = '';
      this.download = '';
      this.focused = false;
      this._textContent = '';
    }
    set id(val) {
      if (this._id) idMap.delete(this._id);
      this._id = String(val);
      idMap.set(this._id, this);
    }
    get id() { return this._id || ''; }
    set className(val) {
      this.classList.set = new Set(String(val).split(/\s+/).filter(Boolean));
    }
    get className() { return Array.from(this.classList.set).join(' '); }
    set textContent(val) {
      this._textContent = val === null || val === undefined ? '' : String(val);
      this.children = [];
    }
    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return this._textContent + this.children.map((c) => c.textContent).join('');
    }
    setAttribute(k, v) {
      const val = String(v);
      this.attributes.set(k, val);
      if (k === 'id') this.id = val;
    }
    getAttribute(k) { return this.attributes.has(k) ? this.attributes.get(k) : null; }
    hasAttribute(k) { return this.attributes.has(k); }
    appendChild(child) {
      if (!child) return child;
      if (child.tagName === '#FRAGMENT') {
        const items = child.children.slice();
        child.children = [];
        for (const item of items) this.appendChild(item);
        return child;
      }
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    replaceChildren(...nodes) {
      this.children = [];
      this._textContent = '';
      for (const n of nodes) this.appendChild(n);
    }
    contains(target) {
      if (target === this) return true;
      return this.children.some((c) => c.contains(target));
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    dispatchEvent(type, extra = {}) {
      const ev = { type, target: this, stopPropagation() {}, preventDefault() {}, ...extra };
      for (const fn of this.listeners.get(type) || []) fn(ev);
    }
    click() {
      this.dispatchEvent('click');
    }
    focus() {
      this.focused = true;
    }
    getContext() {
      if (!this._ctx) this._ctx = { canvasId: this.id };
      return this._ctx;
    }
  }

  const documentElement = new FakeNode('html');
  const body = new FakeNode('body');
  const staticIds = [
    'header-title', 'header-meta', 'btn-nota', 'btn-tema', 'nota-metodologica',
    'btn-cerrar-nota', 'badge-filtros', 'btn-reset-filtros', 'filtros-controles',
    'conclusiones-alcance', 'conclusiones-grid', 'conclusiones-avisos',
    'chart-g1', 'overlay-g1', 'chart-g2', 'overlay-g2', 'badge-hiper', 'btn-symlog',
    'chart-g3', 'overlay-g3', 'chart-g4', 'overlay-g4', 'chart-g5', 'overlay-g5',
    'g5-agrupacion', 'tabla-estado', 'input-buscar', 'select-page-size',
    'btn-export-csv', 'fuente-popover', 'fuente-popover-titulo',
    'btn-cerrar-popover', 'fuente-popover-body', 'tabla-vacia',
    'btn-limpiar-vacio', 'tabla-wrap', 'tabla-head', 'tabla-body', 'tabla-foot',
    'paginacion-info', 'btn-pag-primera', 'btn-pag-anterior',
    'paginacion-pagina', 'btn-pag-siguiente', 'btn-pag-ultima'
  ];
  for (const id of staticIds) {
    const el = new FakeNode(id.startsWith('chart-') ? 'canvas' : 'div');
    el.id = id;
    if (id === 'nota-metodologica' || id === 'fuente-popover' || id === 'tabla-vacia' || id.startsWith('overlay-')) {
      el.hidden = true;
    }
    if (id === 'select-page-size') el.value = '25';
    if (id === 'g5-agrupacion') el.value = 'gobierno';
    body.appendChild(el);
  }

  const document = {
    documentElement,
    body,
    createElement: (tag) => new FakeNode(tag),
    createDocumentFragment: () => new FakeNode('#FRAGMENT'),
    getElementById: (id) => idMap.get(id) || null,
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchKeydown(key) {
      const ev = { key, target: body, preventDefault() {}, stopPropagation() {} };
      for (const fn of docListeners.get('keydown') || []) fn(ev);
    }
  };

  const createdCharts = [];
  let destroyedCount = 0;

  class FakeChart {
    constructor(ctx, config) {
      this.ctx = ctx;
      this.config = config;
      this.destroyed = false;
      this.updates = [];
      createdCharts.push(this);
    }
    update(mode) { this.updates.push(mode); }
    destroy() {
      if (!this.destroyed) {
        this.destroyed = true;
        destroyedCount += 1;
      }
    }
  }

  const storageMap = new Map();
  const createdUrls = [];
  const revokedUrls = [];
  let lastBlobParts = null;

  const windowObj = {
    __chartLoadFailed: !chartAvailable,
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v))
    },
    matchMedia: () => ({ matches: false, addEventListener() {} })
  };

  const sandbox = {
    document,
    window: windowObj,
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    Intl,
    Math,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    Date,
    RegExp,
    JSON,
    setTimeout,
    clearTimeout,
    Blob: class FakeBlob {
      constructor(parts, opts) {
        this.parts = parts;
        this.opts = opts;
        lastBlobParts = parts;
      }
    },
    URL: {
      createObjectURL: (blob) => {
        const u = `blob:test-${createdUrls.length + 1}`;
        createdUrls.push({ url: u, blob });
        return u;
      },
      revokeObjectURL: (u) => { revokedUrls.push(u); }
    }
  };

  if (chartAvailable) {
    sandbox.Chart = FakeChart;
  }

  const scriptCode = extractAppScript(readIndex());
  vm.runInNewContext(scriptCode, sandbox);

  return {
    document,
    sandbox,
    createdCharts,
    getDestroyedCount: () => destroyedCount,
    createdUrls,
    revokedUrls,
    getLastBlobParts: () => lastBlobParts,
    findAll: function findAll(root, pred) {
      const out = [];
      for (const ch of root.children) {
        if (pred(ch)) out.push(ch);
        out.push(...findAll(ch, pred));
      }
      return out;
    }
  };
}

test('integración DOM: arranque, aria-sort, symlog, 100% N/D, estado vacío, Escape y CSV', () => {
  const env = createFakeDomEnvironment({ chartAvailable: true });
  const { document, createdCharts, createdUrls, revokedUrls, findAll } = env;

  // Arranque inicial: 5 gráficas, 25 filas en tabla, 1 fila totales, 4 tarjetas de conclusiones
  const activeCharts = createdCharts.filter((c) => !c.destroyed);
  assert.equal(activeCharts.length, 5);
  assert.equal(document.getElementById('tabla-body').children.length, 25);
  assert.equal(document.getElementById('tabla-foot').children.length, 1);
  assert.equal(document.getElementById('conclusiones-grid').children.length, 4);
  assert.equal(document.getElementById('conclusiones-alcance').textContent, 'Serie completa (1988–2026, n=39)');

  // aria-sort únicamente en la primera th
  const ths = document.getElementById('tabla-head').children[0].children;
  assert.equal(ths.length, 14);
  assert.equal(ths[0].getAttribute('aria-sort'), 'ascending');
  for (let i = 1; i < ths.length; i += 1) {
    assert.equal(ths[i].getAttribute('aria-sort'), null);
  }

  // Toggle symlog y ejecución de callbacks de G2
  const btnSymlog = document.getElementById('btn-symlog');
  btnSymlog.click();
  assert.equal(btnSymlog.getAttribute('aria-pressed'), 'true');
  assert.equal(btnSymlog.textContent, 'Escala symlog: Activada');
  const latestG2 = createdCharts.filter((c) => !c.destroyed && c.ctx === document.getElementById('chart-g2').getContext()).at(-1);
  assert.ok(latestG2);
  const tickStr = latestG2.config.options.scales.y.ticks.callback(1);
  assert.match(tickStr, /%/);
  const tipStr = latestG2.config.options.plugins.tooltip.callbacks.label({
    datasetIndex: 0, dataIndex: 0, dataset: latestG2.config.data.datasets[0]
  });
  assert.match(tipStr, /Aumento nominal/);

  // Filtro 1988-1991: columnas de canasta con badge 100% N/D y overlays sin datos en gráficas vacías
  const minSel = document.getElementById('filtro-anio-min');
  const maxSel = document.getElementById('filtro-anio-max');
  minSel.value = '1988';
  minSel.dispatchEvent('change');
  maxSel.value = '1991';
  maxSel.dispatchEvent('change');
  const ndBadges = findAll(document.getElementById('tabla-head'), (el) => el.classList.contains('col-nd-badge'));
  assert.equal(ndBadges.length, 2);
  assert.equal(ndBadges[0].textContent, '100% N/D');

  // Filtro vacío -> estado vacío + botón export deshabilitado -> Limpiar filtros restaura
  minSel.value = '2020';
  minSel.dispatchEvent('change');
  maxSel.value = '2010';
  maxSel.dispatchEvent('change');
  assert.equal(document.getElementById('tabla-vacia').hidden, false);
  assert.equal(document.getElementById('btn-export-csv').disabled, true);
  document.getElementById('btn-limpiar-vacio').click();
  assert.equal(document.getElementById('tabla-vacia').hidden, true);
  assert.equal(document.getElementById('btn-export-csv').disabled, false);
  assert.equal(document.getElementById('conclusiones-alcance').textContent, 'Serie completa (1988–2026, n=39)');

  // Prioridad Escape: nota + popover abiertos -> 1er Escape cierra popover, 2do Escape cierra nota
  document.getElementById('btn-nota').click();
  assert.equal(document.getElementById('nota-metodologica').hidden, false);
  const infoBtns = findAll(document.getElementById('tabla-head'), (el) => el.classList.contains('info-btn'));
  infoBtns[0].click();
  assert.equal(document.getElementById('fuente-popover').hidden, false);
  document.dispatchKeydown('Escape');
  assert.equal(document.getElementById('fuente-popover').hidden, true);
  assert.equal(document.getElementById('nota-metodologica').hidden, false);
  document.dispatchKeydown('Escape');
  assert.equal(document.getElementById('nota-metodologica').hidden, true);

  // Exportación CSV
  document.getElementById('btn-export-csv').click();
  assert.equal(createdUrls.length, 1);
  assert.equal(revokedUrls.length, 1);
  assert.ok(env.getLastBlobParts()[0].startsWith('\uFEFF'));
});

test('integración DOM: degradación elegante cuando Chart.js CDN falla', () => {
  const env = createFakeDomEnvironment({ chartAvailable: false });
  const { document, createdUrls } = env;

  for (let i = 1; i <= 5; i += 1) {
    const overlay = document.getElementById(`overlay-g${i}`);
    assert.equal(overlay.hidden, false);
    assert.match(overlay.textContent, /No se pudo cargar Chart\.js/);
  }
  assert.equal(document.getElementById('tabla-body').children.length, 25);
  assert.equal(document.getElementById('conclusiones-grid').children.length, 4);
  document.getElementById('btn-export-csv').click();
  assert.equal(createdUrls.length, 1);
});
