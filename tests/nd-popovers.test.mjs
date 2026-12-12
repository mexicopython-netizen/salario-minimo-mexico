import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadApp, readIndex, extractAppScript } from './load-app.mjs';

function createNdDomHarness({ chartAvailable = true } = {}) {
  const idMap = new Map();
  const docListeners = new Map();

  class FakeClassList {
    constructor() { this.set = new Set(); }
    add(...cls) { cls.forEach((c) => this.set.add(c)); }
    remove(...cls) { cls.forEach((c) => this.set.delete(c)); }
    contains(c) { return this.set.has(c); }
    toggle(c, force) {
      const next = force === undefined ? !this.set.has(c) : Boolean(force);
      if (next) this.set.add(c);
      else this.set.delete(c);
      return next;
    }
  }

  class FakeNode {
    constructor(tagName) {
      this.tagName = String(tagName || '').toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attributes = new Map();
      this.listeners = new Map();
      this.classList = new FakeClassList();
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
    removeAttribute(k) {
      this.attributes.delete(k);
      if (k === 'id' && this._id) {
        idMap.delete(this._id);
        this._id = '';
      }
    }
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
      let stopped = false;
      const ev = {
        type,
        target: extra.target || this,
        currentTarget: this,
        defaultPrevented: false,
        stopPropagation() { stopped = true; },
        preventDefault() { this.defaultPrevented = true; },
        ...extra
      };
      ev.target = extra.target || this;
      let cur = this;
      while (cur) {
        ev.currentTarget = cur;
        for (const fn of cur.listeners.get(type) || []) fn(ev);
        if (stopped) break;
        cur = cur.parentNode;
      }
      if (!stopped && docListeners.has(type)) {
        for (const fn of docListeners.get(type) || []) fn(ev);
      }
      return !ev.defaultPrevented;
    }
    click() { this.dispatchEvent('click'); }
    focus() { this.focused = true; }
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
    'btn-export-csv', 'tabla-nd-leyenda', 'fuente-popover', 'fuente-popover-titulo',
    'btn-cerrar-popover', 'fuente-popover-body', 'tabla-vacia',
    'btn-limpiar-vacio', 'tabla-wrap', 'tabla-datos', 'tabla-head', 'tabla-body', 'tabla-foot',
    'paginacion-info', 'btn-pag-primera', 'btn-pag-anterior',
    'paginacion-pagina', 'btn-pag-siguiente', 'btn-pag-ultima'
  ];
  const elById = new Map();
  for (const id of staticIds) {
    const el = new FakeNode(id.startsWith('chart-') ? 'canvas' : 'div');
    el.id = id;
    if (id === 'nota-metodologica' || id === 'fuente-popover' || id === 'tabla-vacia' || id.startsWith('overlay-')) {
      el.hidden = true;
    }
    if (id === 'select-page-size') el.value = '25';
    if (id === 'g5-agrupacion') el.value = 'gobierno';
    elById.set(id, el);
  }
  // Anidar tabla realista dentro de #tabla-wrap para probar delegación de eventos real
  for (const [id, el] of elById.entries()) {
    if (id === 'tabla-datos') {
      elById.get('tabla-wrap').appendChild(el);
    } else if (id === 'tabla-head' || id === 'tabla-body' || id === 'tabla-foot') {
      elById.get('tabla-datos').appendChild(el);
    } else if (id === 'fuente-popover-titulo' || id === 'btn-cerrar-popover' || id === 'fuente-popover-body') {
      elById.get('fuente-popover').appendChild(el);
    } else {
      body.appendChild(el);
    }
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

  class FakeChart {
    constructor(ctx, config) {
      this.ctx = ctx;
      this.config = config;
      this.destroyed = false;
    }
    update() {}
    destroy() { this.destroyed = true; }
  }

  let lastBlobParts = null;
  const sandbox = {
    document,
    window: {
      __chartLoadFailed: !chartAvailable,
      localStorage: { getItem: () => null, setItem() {} },
      matchMedia: () => ({ matches: false, addEventListener() {} })
    },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    Intl, Math, Number, String, Array, Object, Map, Set, Date, RegExp, JSON,
    setTimeout, clearTimeout,
    Blob: class FakeBlob {
      constructor(parts) { this.parts = parts; lastBlobParts = parts; }
    },
    URL: {
      createObjectURL: () => 'blob:nd-test',
      revokeObjectURL() {}
    }
  };
  if (chartAvailable) sandbox.Chart = FakeChart;

  vm.runInNewContext(extractAppScript(readIndex()), sandbox);

  return {
    document,
    sandbox,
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

test('ND_INFO y resolveNdCellInfo generan textos genéricos por año para 2026, canasta 1990 y años futuros', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, ND_INFO, enrichData, resolveNdCellInfo } = loadApp();
  assert.ok(ND_INFO && Object.isFrozen(ND_INFO), 'ND_INFO debe existir y estar congelado');

  const ndSerialized = JSON.stringify(ND_INFO);
  assert.ok(!ndSerialized.includes('2026'), 'ND_INFO no debe tener el año 2026 hardcodeado');

  const data = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);
  const r2026 = data.find((r) => r.anio === 2026);
  const r1990 = data.find((r) => r.anio === 1990);

  const inf2026 = resolveNdCellInfo('inflacionDic', r2026, CONFIG);
  assert.equal(inf2026.motivo, 'Año en curso: INEGI publica el INPC dic-dic de 2026 a inicios de ene 2027 (~8-9).');
  assert.equal(inf2026.permanent, false);
  assert.match(inf2026.institucion, /INEGI/);

  const tc2026 = resolveNdCellInfo('tipoCambio', r2026, CONFIG);
  assert.equal(tc2026.motivo, 'Banxico publica el promedio anual oficial de 2026 al cerrar el año (~ene 2027).');
  assert.equal(tc2026.permanent, false);
  assert.match(tc2026.institucion, /Banxico/);

  const ar2026 = resolveNdCellInfo('aumentoRealPct', r2026, CONFIG);
  assert.equal(ar2026.motivo, 'Derivado: depende de Inflación dic-dic (%) de 2026; ver globo de esa columna.');
  assert.equal(ar2026.permanent, false);

  const sr2026 = resolveNdCellInfo('salarioReal', r2026, CONFIG);
  assert.equal(sr2026.motivo, 'Derivado: depende de Inflación dic-dic (%) de 2026; ver globo de esa columna.');

  const usd2026 = resolveNdCellInfo('salarioUSD', r2026, CONFIG);
  assert.equal(usd2026.motivo, 'Derivado: depende de Tipo de cambio (MXN/USD) de 2026; ver globo de esa columna.');

  const can2026 = resolveNdCellInfo('canasta', r2026, CONFIG);
  assert.equal(can2026.motivo, 'Año en curso: INEGI publica la LPEI de dic 2026 ~11 ene 2027.');
  assert.equal(can2026.permanent, false);
  assert.match(can2026.institucion, /INEGI/);

  const cc2026 = resolveNdCellInfo('canastasCompradas', r2026, CONFIG);
  assert.equal(cc2026.motivo, 'Derivado: depende de Canasta alimentaria urbana de 2026; ver globo de esa columna.');

  const can1990 = resolveNdCellInfo('canasta', r1990, CONFIG);
  assert.equal(
    can1990.motivo,
    'No existirá nunca: la serie homologada inicia en ene-1992; las líneas previas del Comité Técnico no son comparables.'
  );
  assert.equal(can1990.permanent, true);
  assert.match(can1990.institucion, /CONEVAL/);

  const cc1990 = resolveNdCellInfo('canastasCompradas', r1990, CONFIG);
  assert.equal(cc1990.motivo, 'Derivado: depende de Canasta alimentaria urbana de 1990; ver globo de esa columna.');
  assert.equal(cc1990.permanent, true);

  const cfg2028 = { ...CONFIG, anioFin: 2028 };
  const r2028 = { anio: 2028, inflacionDic: null, tipoCambio: null, canasta: null };
  assert.equal(
    resolveNdCellInfo('inflacionDic', r2028, cfg2028).motivo,
    'Año en curso: INEGI publica el INPC dic-dic de 2028 a inicios de ene 2029 (~8-9).'
  );
  assert.equal(
    resolveNdCellInfo('canasta', r2028, cfg2028).motivo,
    'Año en curso: INEGI publica la LPEI de dic 2028 ~11 ene 2029.'
  );
});

test('resolveNdBadgeInfo enumera conteos exactos y distingue motivos permanentes de ventanas de publicación', () => {
  const { CONFIG, RAW_DATA, RECONVERSIONES, enrichData, resolveNdBadgeInfo } = loadApp();
  const data = enrichData(RAW_DATA, CONFIG, RECONVERSIONES);

  const pre92 = data.filter((r) => r.anio <= 1991);
  const single = resolveNdBadgeInfo('canasta', pre92, CONFIG);
  assert.equal(single.cobertura, '4 de 4 filas filtradas sin dato');
  assert.equal(single.permanentCount, 4);
  assert.equal(single.scheduledCount, 0);
  assert.match(single.desglose, /4 filas pre-1992 \(no existirá nunca\)/);

  const mixed = data.filter((r) => r.anio <= 1991 || r.anio === 2026);
  const badgeCanasta = resolveNdBadgeInfo('canasta', mixed, CONFIG);
  assert.equal(badgeCanasta.cobertura, '5 de 5 filas filtradas sin dato');
  assert.equal(badgeCanasta.permanentCount, 4);
  assert.equal(badgeCanasta.scheduledCount, 1);
  assert.match(badgeCanasta.desglose, /4 filas pre-1992 \(no existirá nunca\)/);
  assert.match(badgeCanasta.desglose, /\+\s*1 año en curso \(ventana .*ene 2027\)/);

  const badgeCompradas = resolveNdBadgeInfo('canastasCompradas', mixed, CONFIG);
  assert.equal(badgeCompradas.cobertura, '5 de 5 filas filtradas sin dato');
  assert.equal(badgeCompradas.permanentCount, 4);
  assert.equal(badgeCompradas.scheduledCount, 1);
});

test('UI globos N/D: leyenda visible, sin title, un-solo-popover y prioridad extendida de Escape', () => {
  const html = readIndex();
  assert.match(
    html,
    /Los N\/D tienen globo: cursor, tap o Tab\+flechas\+Enter para ver por qué falta el dato y cuándo se publicará\./
  );

  const env = createNdDomHarness({ chartAvailable: true });
  const { document, findAll } = env;
  const pop = document.getElementById('fuente-popover');

  const page1NdCells = findAll(document.getElementById('tabla-body'), (el) => el.classList.contains('cell-nd'));
  assert.equal(page1NdCells.length, 8);
  for (const td of page1NdCells) {
    assert.equal(td.title, '');
    assert.equal(td.hasAttribute('title'), false);
  }

  const infoBtns = findAll(document.getElementById('tabla-head'), (el) => el.classList.contains('info-btn'));
  infoBtns[0].click();
  assert.equal(pop.hidden, false);
  assert.equal(infoBtns[0].getAttribute('aria-expanded'), 'true');

  const canasta1990Cell = page1NdCells.find(
    (el) => el.getAttribute('data-nd-anio') === '1990' && el.getAttribute('data-nd-col') === 'canasta'
  );
  assert.ok(canasta1990Cell, 'no se encontró celda N/D de canasta 1990');
  canasta1990Cell.click();
  assert.equal(pop.hidden, false);
  assert.equal(infoBtns[0].getAttribute('aria-expanded'), 'false');
  assert.equal(canasta1990Cell.getAttribute('aria-expanded'), 'true');
  assert.equal(canasta1990Cell.getAttribute('aria-describedby'), 'fuente-popover');
  assert.match(
    pop.textContent,
    /No existirá nunca: la serie homologada inicia en ene-1992; las líneas previas del Comité Técnico no son comparables\./
  );

  document.getElementById('btn-pag-ultima').click();
  assert.equal(pop.hidden, true);

  document.getElementById('btn-nota').click();
  assert.equal(document.getElementById('nota-metodologica').hidden, false);

  const page2NdCells = findAll(document.getElementById('tabla-body'), (el) => el.classList.contains('cell-nd'));
  const inf2026Cell = page2NdCells.find(
    (el) => el.getAttribute('data-nd-anio') === '2026' && el.getAttribute('data-nd-col') === 'inflacionDic'
  );
  assert.ok(inf2026Cell, 'no se encontró celda N/D de inflación 2026');
  inf2026Cell.click();
  assert.equal(pop.hidden, false);
  assert.match(
    pop.textContent,
    /Año en curso: INEGI publica el INPC dic-dic de 2026 a inicios de ene 2027 \(~8-9\)\./
  );

  // 1er Escape: cierra globo N/D (capa superior), restaura foco en la celda y mantiene abierta la nota metodológica
  inf2026Cell.focused = false;
  document.dispatchKeydown('Escape');
  assert.equal(pop.hidden, true);
  assert.equal(inf2026Cell.getAttribute('aria-expanded'), 'false');
  assert.equal(inf2026Cell.hasAttribute('aria-describedby'), false);
  assert.equal(inf2026Cell.focused, true);
  assert.equal(document.getElementById('nota-metodologica').hidden, false);

  // Abrir fuente 'i' con nota metodológica abierta -> Escape cierra primero 'i', luego nota metodológica
  const infoBtnsP2 = findAll(document.getElementById('tabla-head'), (el) => el.classList.contains('info-btn'));
  infoBtnsP2[0].click();
  assert.equal(pop.hidden, false);
  document.dispatchKeydown('Escape');
  assert.equal(pop.hidden, true);
  assert.equal(document.getElementById('nota-metodologica').hidden, false);

  document.getElementById('btn-nota').focused = false;
  document.dispatchKeydown('Escape');
  assert.equal(document.getElementById('nota-metodologica').hidden, true);
  assert.equal(document.getElementById('btn-nota').focused, true);
});

test('roving tabindex en celdas N/D, tap-fuera, limpieza al re-render y globo en sello 100% N/D', () => {
  const env = createNdDomHarness({ chartAvailable: true });
  const { document, sandbox, findAll } = env;
  const pop = document.getElementById('fuente-popover');

  const ndCells = findAll(document.getElementById('tabla-body'), (el) => el.classList.contains('cell-nd'));
  assert.equal(ndCells.length, 8);
  const zeroStops = ndCells.filter((el) => el.getAttribute('tabindex') === '0');
  const minusStops = ndCells.filter((el) => el.getAttribute('tabindex') === '-1');
  assert.equal(zeroStops.length, 1, 'debe existir exactamente un tab-stop (tabindex=0) en el grupo N/D');
  assert.equal(minusStops.length, 7);

  ndCells[0].dispatchEvent('keydown', { key: 'ArrowRight' });
  assert.equal(ndCells[0].getAttribute('tabindex'), '-1');
  assert.equal(ndCells[1].getAttribute('tabindex'), '0');
  assert.equal(ndCells[1].focused, true);

  ndCells[1].dispatchEvent('keydown', { key: 'ArrowDown' });
  assert.equal(ndCells[1].getAttribute('tabindex'), '-1');
  assert.equal(ndCells[3].getAttribute('tabindex'), '0');
  assert.equal(ndCells[3].focused, true);

  ndCells[3].dispatchEvent('keydown', { key: 'Enter' });
  assert.equal(pop.hidden, false);
  assert.equal(ndCells[3].getAttribute('aria-describedby'), 'fuente-popover');

  document.body.click();
  assert.equal(pop.hidden, true);
  assert.equal(ndCells[3].hasAttribute('aria-describedby'), false);

  ndCells[3].dispatchEvent('keydown', { key: ' ' });
  assert.equal(pop.hidden, false);
  const sortBtns = findAll(document.getElementById('tabla-head'), (el) => el.classList.contains('sort-btn'));
  sortBtns[0].click();
  assert.equal(pop.hidden, true);

  const pureApp = loadApp();
  const mixedRows = pureApp.enrichData(pureApp.RAW_DATA, pureApp.CONFIG, pureApp.RECONVERSIONES)
    .filter((r) => r.anio <= 1991 || r.anio === 2026);
  sandbox.renderTable(mixedRows);
  const badges = findAll(document.getElementById('tabla-head'), (el) => el.classList.contains('col-nd-badge'));
  assert.equal(badges.length, 2);
  assert.equal(badges[0].title, '');
  assert.equal(badges[0].hasAttribute('title'), false);
  badges[0].click();
  assert.equal(pop.hidden, false);
  assert.match(pop.textContent, /5 de 5 filas filtradas sin dato/);
  assert.match(pop.textContent, /4 filas pre-1992 \(no existirá nunca\)/);
  assert.match(pop.textContent, /1 año en curso \(ventana .*ene 2027\)/);
});

test('invariantes: CSP sin estilos inline, sin innerHTML/eval, y CSV + tfoot intactos', () => {
  const html = readIndex();
  const script = extractAppScript(html);

  assert.doesNotMatch(html, /\sstyle\s*=/i, 'no debe haber atributos style inline en HTML');
  assert.doesNotMatch(script, /\.style\b/, 'no debe mutarse element.style en JS (cumplimiento CSP por clases CSS)');
  assert.doesNotMatch(script, /\b(innerHTML|outerHTML|insertAdjacentHTML|eval)\b/);

  const env = createNdDomHarness({ chartAvailable: true });
  const { document, findAll } = env;

  const footNd = findAll(document.getElementById('tabla-foot'), (el) => el.hasAttribute('data-nd-cell'));
  assert.equal(footNd.length, 0);

  document.getElementById('btn-export-csv').click();
  const csvText = env.getLastBlobParts()[0];
  const line2026 = csvText.slice(1).split('\r\n').find((l) => l.startsWith('2026;'));
  assert.match(line2026, /;N\/D;N\/D;N\/D;N\/D;N\/D;N\/D;N\/D;/);
  assert.ok(!csvText.includes('INEGI publica'));
});
