import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readIndex, extractAppScript } from './load-app.mjs';

function rectsOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function createPositioningHarness({ supportAdoptedSheets = true, viewport = { width: 1280, height: 800 } } = {}) {
  const idMap = new Map();
  const docCaptureListeners = new Map();
  const docBubbleListeners = new Map();
  const winListeners = new Map();
  const focusCalls = [];
  const consoleMessages = [];
  const rafQueue = [];
  let nextRafId = 1;

  class FakeCSSStyleSheet {
    constructor() {
      this.cssText = '';
    }
    replaceSync(text) {
      this.cssText = String(text);
    }
  }

  function readAdoptedCoords(sheets) {
    let x = 0;
    let y = 0;
    for (const sh of sheets || []) {
      const mx = String(sh.cssText || '').match(/--pop-x:\s*(-?\d+(?:\.\d+)?)px/);
      const my = String(sh.cssText || '').match(/--pop-y:\s*(-?\d+(?:\.\d+)?)px/);
      if (mx) x = Number(mx[1]);
      if (my) y = Number(my[1]);
    }
    return { x, y };
  }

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
      this.captureListeners = new Map();
      this.classList = new FakeClassList();
      this.hidden = false;
      this.disabled = false;
      this.checked = false;
      this.value = '';
      this.title = '';
      this.focused = false;
      this.scrollTop = 0;
      this.scrollLeft = 0;
      this.scrollHeight = 920;
      this.scrollWidth = 1860;
      this._rect = { left: 0, top: 0, right: 100, bottom: 32, width: 100, height: 32 };
      this._rectFn = null;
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
      if (child.parentNode) {
        child.parentNode.removeChild(child);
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
    addEventListener(type, fn, opts) {
      const capture = typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
      const map = capture ? this.captureListeners : this.listeners;
      if (!map.has(type)) map.set(type, []);
      map.get(type).push(fn);
    }
    dispatchEvent(type, extra = {}) {
      let stopped = false;
      const bubbles = type !== 'scroll' && type !== 'mouseleave';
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

      const chain = [];
      let p = this.parentNode;
      while (p) {
        chain.unshift(p);
        p = p.parentNode;
      }

      // Fase de captura: window -> document -> ancestros
      for (const fn of winListeners.get(`capture:${type}`) || []) {
        fn(ev);
        if (stopped) return !ev.defaultPrevented;
      }
      for (const fn of docCaptureListeners.get(type) || []) {
        fn(ev);
        if (stopped) return !ev.defaultPrevented;
      }
      for (const anc of chain) {
        ev.currentTarget = anc;
        for (const fn of anc.captureListeners.get(type) || []) fn(ev);
        if (stopped) return !ev.defaultPrevented;
      }

      // Target
      ev.currentTarget = this;
      for (const fn of this.captureListeners.get(type) || []) fn(ev);
      if (!stopped) {
        for (const fn of this.listeners.get(type) || []) fn(ev);
      }

      // Fase de burbujeo
      if (bubbles && !stopped) {
        for (let i = chain.length - 1; i >= 0; i -= 1) {
          ev.currentTarget = chain[i];
          for (const fn of chain[i].listeners.get(type) || []) fn(ev);
          if (stopped) break;
        }
        if (!stopped) {
          for (const fn of docBubbleListeners.get(type) || []) fn(ev);
        }
      }
      return !ev.defaultPrevented;
    }
    click() { this.dispatchEvent('click'); }
    focus(opts) {
      this.focused = true;
      focusCalls.push({ el: this, opts });
    }
    scrollIntoView() {
      this._scrolledIntoView = true;
    }
    setRect(rectOrFn) {
      if (typeof rectOrFn === 'function') this._rectFn = rectOrFn;
      else {
        this._rect = { ...rectOrFn };
        this._rectFn = null;
      }
    }
    getBoundingClientRect() {
      if (this._rectFn) return this._rectFn();
      return { ...this._rect };
    }
    getContext() {
      if (!this._ctx) this._ctx = { canvasId: this.id };
      return this._ctx;
    }
  }

  const documentElement = new FakeNode('html');
  documentElement.setRect(() => ({ left: 0, top: 0, right: viewport.width, bottom: viewport.height, width: viewport.width, height: viewport.height }));
  Object.defineProperty(documentElement, 'clientWidth', { get: () => viewport.width });
  Object.defineProperty(documentElement, 'clientHeight', { get: () => viewport.height });

  const body = new FakeNode('body');
  const staticIds = [
    'header-title', 'header-meta', 'btn-nota', 'btn-tema', 'nota-metodologica',
    'btn-cerrar-nota', 'badge-filtros', 'btn-reset-filtros', 'filtros-controles',
    'conclusiones-alcance', 'conclusiones-grid', 'conclusiones-avisos',
    'chart-g1', 'overlay-g1', 'chart-g2', 'overlay-g2', 'badge-hiper', 'btn-symlog',
    'chart-g3', 'overlay-g3', 'chart-g4', 'overlay-g4', 'chart-g5', 'overlay-g5',
    'g5-agrupacion', 'tabla-seccion', 'tabla-estado', 'input-buscar', 'select-page-size',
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

  // Verificar dónde está #fuente-popover en el HTML real: si es hijo directo de body o está dentro de #tabla-seccion
  const html = readIndex();
  const popInSectionInMarkup = /<section[^>]*id="tabla-seccion"[\s\S]*?<div[^>]*id="fuente-popover"[\s\S]*?<\/section>/.test(html);

  for (const [id, el] of elById.entries()) {
    if (id === 'tabla-wrap' || id === 'tabla-nd-leyenda' || id === 'tabla-vacia') {
      elById.get('tabla-seccion').appendChild(el);
    } else if (id === 'tabla-datos') {
      elById.get('tabla-wrap').appendChild(el);
    } else if (id === 'tabla-head' || id === 'tabla-body' || id === 'tabla-foot') {
      elById.get('tabla-datos').appendChild(el);
    } else if (id === 'fuente-popover') {
      if (popInSectionInMarkup) elById.get('tabla-seccion').appendChild(el);
      else body.appendChild(el);
    } else if (id === 'fuente-popover-titulo' || id === 'btn-cerrar-popover' || id === 'fuente-popover-body') {
      elById.get('fuente-popover').appendChild(el);
    } else {
      body.appendChild(el);
    }
  }

  // Configurar geometría realista de tabla, thead sticky y popover
  const wrapEl = elById.get('tabla-wrap');
  wrapEl.setRect({ left: 40, top: 140, right: 1240, bottom: 720, width: 1200, height: 580 });
  const theadEl = elById.get('tabla-head');
  theadEl.setRect({ left: 40, top: 140, right: 1240, bottom: 184, width: 1200, height: 44 });

  const document = {
    documentElement,
    body,
    createElement: (tag) => new FakeNode(tag),
    createDocumentFragment: () => new FakeNode('#FRAGMENT'),
    getElementById: (id) => idMap.get(id) || null,
    addEventListener(type, fn, opts) {
      const capture = typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
      const map = capture ? docCaptureListeners : docBubbleListeners;
      if (!map.has(type)) map.set(type, []);
      map.get(type).push(fn);
    },
    dispatchKeydown(key) {
      const ev = { key, target: body, preventDefault() {}, stopPropagation() {} };
      for (const fn of docBubbleListeners.get('keydown') || []) fn(ev);
    }
  };
  if (supportAdoptedSheets) {
    document.adoptedStyleSheets = [];
  }

  // El rect real de #fuente-popover refleja --pop-x / --pop-y de document.adoptedStyleSheets
  const popEl = elById.get('fuente-popover');
  const popSize = { width: 380, height: 148 };
  popEl.setRect(() => {
    const coords = supportAdoptedSheets ? readAdoptedCoords(document.adoptedStyleSheets) : { x: 8, y: 8 };
    return {
      left: coords.x,
      top: coords.y,
      right: coords.x + popSize.width,
      bottom: coords.y + popSize.height,
      width: popSize.width,
      height: popSize.height
    };
  });

  const windowObj = {
    __chartLoadFailed: false,
    scrollX: 0,
    scrollY: 120,
    get innerWidth() { return viewport.width; },
    get innerHeight() { return viewport.height; },
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener(type, fn, opts) {
      const capture = typeof opts === 'boolean' ? opts : Boolean(opts && opts.capture);
      const key = capture ? `capture:${type}` : type;
      if (!winListeners.has(key)) winListeners.set(key, []);
      winListeners.get(key).push(fn);
    },
    dispatchResize() {
      const ev = { type: 'resize', target: windowObj };
      for (const fn of winListeners.get('resize') || []) fn(ev);
    },
    requestAnimationFrame(cb) {
      const id = nextRafId++;
      rafQueue.push({ id, cb });
      return id;
    },
    cancelAnimationFrame(id) {
      const idx = rafQueue.findIndex((item) => item.id === id);
      if (idx >= 0) rafQueue.splice(idx, 1);
    }
  };

  const sandbox = {
    document,
    window: windowObj,
    console: {
      error: (...a) => consoleMessages.push({ level: 'error', args: a }),
      warn: (...a) => consoleMessages.push({ level: 'warn', args: a }),
      log: () => {}
    },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    Chart: class FakeChart { update() {} destroy() {} },
    Intl, Math, Number, String, Array, Object, Map, Set, Date, RegExp, JSON,
    setTimeout, clearTimeout,
    Blob: class FakeBlob { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL: () => 'blob:pos', revokeObjectURL() {} }
  };
  if (supportAdoptedSheets) {
    sandbox.CSSStyleSheet = FakeCSSStyleSheet;
    windowObj.CSSStyleSheet = FakeCSSStyleSheet;
  }

  vm.runInNewContext(extractAppScript(html), sandbox);

  return {
    document,
    window: windowObj,
    sandbox,
    popEl,
    popSize,
    wrapEl,
    theadEl,
    viewport,
    focusCalls,
    consoleMessages,
    getRafPendingCount: () => rafQueue.length,
    flushRaf() {
      const batch = rafQueue.splice(0, rafQueue.length);
      for (const item of batch) item.cb(16);
      return batch.length;
    },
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

test('capa única fuera de contenedores con overflow: hijo directo de body, position:fixed, z-index > thead y 0 estilos inline', () => {
  const html = readIndex();
  const script = extractAppScript(html);

  // Prohibido atributos style inline y prohibido añadir nuevos bloques <style>
  assert.doesNotMatch(html, /\sstyle\s*=/i);
  assert.equal((html.match(/<style\b/gi) || []).length, 1, 'solo debe existir el bloque <style id="app-styles"> original');
  assert.doesNotMatch(script, /\.style\b/);

  // #fuente-popover fuera de #tabla-seccion y como hijo directo de <body>
  const inTableSection = /<section[^>]*id="tabla-seccion"[\s\S]*?<div[^>]*id="fuente-popover"[\s\S]*?<\/section>/.test(html);
  assert.equal(inTableSection, false, '#fuente-popover no debe estar dentro de #tabla-seccion ni #tabla-wrap');

  // CSS de .source-popover usa position: fixed, z-index > 2 y translate3d(var(--pop-x), var(--pop-y), 0)
  const popCssMatch = html.match(/\.source-popover\s*\{([\s\S]*?)\}/);
  assert.ok(popCssMatch, 'falta regla CSS .source-popover');
  assert.match(popCssMatch[1], /position:\s*fixed/);
  assert.match(popCssMatch[1], /translate3d\(\s*var\(--pop-x[^)]*\)\s*,\s*var\(--pop-y[^)]*\)\s*,\s*0\s*\)/);
  const zMatch = popCssMatch[1].match(/z-index:\s*(\d+)/);
  assert.ok(zMatch && Number(zMatch[1]) > 2, 'z-index del popover debe superar al thead sticky (z-index: 2)');

  const env = createPositioningHarness({ supportAdoptedSheets: true });
  assert.equal(env.popEl.parentNode, env.document.body, '#fuente-popover debe ser hijo directo de document.body');
  assert.ok(env.document.adoptedStyleSheets.length >= 1, 'debe registrar hoja construida en document.adoptedStyleSheets');
  assert.equal(env.consoleMessages.length, 0, 'consola sin errores ni advertencias CSP');
});

test('anclaje rect-popover vs rect-disparador al abrir y tras scroll horizontal/vertical con rAF (tolerancia <= 2px)', () => {
  const env = createPositioningHarness({ supportAdoptedSheets: true });
  const { document, popEl, wrapEl, findAll } = env;

  // Ir a última página y anclar sobre celda N/D de inflación 2026
  document.getElementById('btn-pag-ultima').click();
  const inf2026 = findAll(document.getElementById('tabla-body'),
    (el) => el.getAttribute('data-nd-anio') === '2026' && el.getAttribute('data-nd-col') === 'inflacionDic'
  )[0];
  assert.ok(inf2026);

  let cellBase = { left: 520, top: 280, width: 120, height: 32 };
  inf2026.setRect(() => ({
    left: cellBase.left - wrapEl.scrollLeft,
    top: cellBase.top - wrapEl.scrollTop,
    right: cellBase.left - wrapEl.scrollLeft + cellBase.width,
    bottom: cellBase.top - wrapEl.scrollTop + cellBase.height,
    width: cellBase.width,
    height: cellBase.height
  }));

  inf2026.click();
  assert.equal(popEl.hidden, false);

  let trigRect = inf2026.getBoundingClientRect();
  let popRect = popEl.getBoundingClientRect();
  assert.ok(Math.abs(popRect.left - trigRect.left) <= 2, `desajuste X inicial: ${popRect.left} vs ${trigRect.left}`);
  assert.ok(Math.abs(popRect.top - (trigRect.bottom + 8)) <= 2, `desajuste Y inicial: ${popRect.top} vs ${trigRect.bottom + 8}`);
  assert.equal(rectsOverlap(popRect, trigRect), false);
  assert.ok(popRect.top >= env.theadEl.getBoundingClientRect().bottom, 'no debe tapar el thead sticky');

  // Scroll horizontal y vertical en .table-wrap con múltiples eventos coalescidos por rAF
  wrapEl.scrollLeft = 180;
  wrapEl.scrollTop = 55;
  wrapEl.dispatchEvent('scroll');
  wrapEl.dispatchEvent('scroll');
  wrapEl.dispatchEvent('scroll');
  assert.equal(env.getRafPendingCount(), 1, 'rAF throttling debe coalescer múltiples eventos scroll en un solo frame');

  env.flushRaf();
  trigRect = inf2026.getBoundingClientRect();
  popRect = popEl.getBoundingClientRect();
  assert.ok(Math.abs(popRect.left - trigRect.left) <= 2, `desajuste X tras scroll: ${popRect.left} vs ${trigRect.left}`);
  assert.ok(Math.abs(popRect.top - (trigRect.bottom + 8)) <= 2, `desajuste Y tras scroll: ${popRect.top} vs ${trigRect.bottom + 8}`);
  assert.equal(rectsOverlap(popRect, trigRect), false);

  // También aplica a botón 'i' de fuente y a sello "100% N/D"
  const infoBtn = findAll(document.getElementById('tabla-head'), (el) => el.classList.contains('info-btn'))[0];
  infoBtn.setRect({ left: 110, top: 148, right: 132, bottom: 170, width: 22, height: 22 });
  infoBtn.click();
  popRect = popEl.getBoundingClientRect();
  assert.ok(Math.abs(popRect.left - 110) <= 2);
  assert.ok(Math.abs(popRect.top - 178) <= 2);
});

test('flip arriba cuando no cabe abajo, clamp horizontal con margen 8px y nunca cubrir el disparador', () => {
  const env = createPositioningHarness({ supportAdoptedSheets: true, viewport: { width: 1280, height: 800 } });
  const { document, popEl, findAll } = env;

  const cell = findAll(document.getElementById('tabla-body'), (el) => el.classList.contains('cell-nd'))[0];
  // Esquina inferior derecha: no cabe debajo (710 + 8 + 148 = 866 > 792) y se sale a la derecha (1060 + 380 > 1272)
  cell.setRect({ left: 1060, top: 678, right: 1190, bottom: 710, width: 130, height: 32 });
  cell.click();

  let trigRect = cell.getBoundingClientRect();
  let popRect = popEl.getBoundingClientRect();
  assert.ok(Math.abs(popRect.bottom - (trigRect.top - 8)) <= 2, `debió hacer flip arriba: bottom=${popRect.bottom} vs ${trigRect.top - 8}`);
  assert.ok(Math.abs(popRect.right - (1280 - 8)) <= 2, `debió hacer clamp derecho a 1272: right=${popRect.right}`);
  assert.ok(popRect.left >= 8);
  assert.equal(rectsOverlap(popRect, trigRect), false, 'nunca debe cubrir al disparador');

  // Borde izquierdo extremo (left < 8) -> clamp a 8px tras resize
  cell.setRect({ left: 2, top: 240, right: 92, bottom: 272, width: 90, height: 32 });
  env.window.dispatchResize();
  env.flushRaf();
  trigRect = cell.getBoundingClientRect();
  popRect = popEl.getBoundingClientRect();
  assert.equal(popRect.left, 8);
  assert.ok(Math.abs(popRect.top - (trigRect.bottom + 8)) <= 2);
  assert.equal(rectsOverlap(popRect, trigRect), false);
});

test('cero layout shift y apertura sin salto de página (preventScroll: true y scroll intacto)', () => {
  const env = createPositioningHarness({ supportAdoptedSheets: true });
  const { document, wrapEl, window: win, focusCalls, findAll } = env;

  wrapEl.scrollTop = 95;
  wrapEl.scrollLeft = 210;
  win.scrollY = 340;
  const before = {
    scrollHeight: wrapEl.scrollHeight,
    scrollWidth: wrapEl.scrollWidth,
    scrollTop: wrapEl.scrollTop,
    scrollLeft: wrapEl.scrollLeft,
    scrollY: win.scrollY
  };

  const cell = findAll(document.getElementById('tabla-body'), (el) => el.classList.contains('cell-nd'))[0];
  cell.setRect({ left: 300, top: 260, right: 410, bottom: 292, width: 110, height: 32 });
  focusCalls.length = 0;
  cell.click();

  assert.equal(env.popEl.hidden, false);
  assert.equal(wrapEl.scrollHeight, before.scrollHeight);
  assert.equal(wrapEl.scrollWidth, before.scrollWidth);
  assert.equal(wrapEl.scrollTop, before.scrollTop);
  assert.equal(wrapEl.scrollLeft, before.scrollLeft);
  assert.equal(win.scrollY, before.scrollY);
  assert.equal(cell._scrolledIntoView, undefined, 'no debe invocar scrollIntoView si el disparador ya es visible');
  assert.ok(
    focusCalls.every((c) => c.opts && c.opts.preventScroll === true),
    'focus() debe invocarse siempre con { preventScroll: true }'
  );
});

test('cierra el popover si el disparador sale del viewport o queda oculto fuera de .table-wrap / bajo thead', () => {
  const env = createPositioningHarness({ supportAdoptedSheets: true });
  const { document, popEl, wrapEl, findAll } = env;

  const cell = findAll(document.getElementById('tabla-body'), (el) => el.classList.contains('cell-nd'))[0];
  cell.setRect({ left: 320, top: 260, right: 430, bottom: 292, width: 110, height: 32 });
  cell.click();
  assert.equal(popEl.hidden, false);

  // 1) Disparador sale por arriba bajo el thead sticky (bottom <= thead.bottom = 184)
  cell.setRect({ left: 320, top: 148, right: 430, bottom: 180, width: 110, height: 32 });
  wrapEl.dispatchEvent('scroll');
  env.flushRaf();
  assert.equal(popEl.hidden, true, 'debe cerrar cuando la celda queda oculta bajo el thead sticky');
  assert.equal(cell.getAttribute('aria-expanded'), 'false');
  assert.equal(cell.hasAttribute('aria-describedby'), false);

  // 2) Reabrir y sacar del viewport global (bottom <= 0)
  cell.setRect({ left: 320, top: 260, right: 430, bottom: 292, width: 110, height: 32 });
  cell.click();
  assert.equal(popEl.hidden, false);
  cell.setRect({ left: 320, top: -40, right: 430, bottom: -8, width: 110, height: 32 });
  wrapEl.dispatchEvent('scroll');
  env.flushRaf();
  assert.equal(popEl.hidden, true, 'debe cerrar cuando el disparador sale del viewport');
});

test('degradación elegante sin adoptedStyleSheets: clase fallback estática, cierre en scroll y documentado en nota', () => {
  const html = readIndex();
  assert.match(html, /adoptedStyleSheets/, 'la nota metodológica y el script deben documentar/usar adoptedStyleSheets');

  const env = createPositioningHarness({ supportAdoptedSheets: false });
  const { document, popEl, wrapEl, findAll } = env;

  const cell = findAll(document.getElementById('tabla-body'), (el) => el.classList.contains('cell-nd'))[0];
  cell.setRect({ left: 320, top: 260, right: 430, bottom: 292, width: 110, height: 32 });
  cell.click();
  assert.equal(popEl.hidden, false);
  assert.equal(popEl.classList.contains('source-popover--fallback'), true);

  // En modo fallback sin adoptedStyleSheets, cualquier scroll cierra el popover limpiamente
  wrapEl.dispatchEvent('scroll');
  assert.equal(popEl.hidden, true);
});
