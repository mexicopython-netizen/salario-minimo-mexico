# Tareas — Dashboard Salario Mínimo (pendiente de aprobación)

Convención: cada tarea = 1 commit semántico. `[T]` = se escribe primero el test (TDD). Verificación base de todas: `node --test tests/` en verde y consola sin errores al abrir `index.html`.

---

## 2.A — Esqueleto HTML + CSS

- [ ] **A1 · Harness de tests + esqueleto semántico** (S) `[T]`
  - Acceptance: `index.html` con doctype, `lang="es"`, metas (charset, viewport, description), `<title>` descriptivo, CSP meta, skip link, `header/main/section` vacíos con ids, los 4 marcadores de comentario, `<script>` de Chart.js 4.6.2 con SRI + `crossorigin="anonymous"` + `onerror`, y `<script id="app">` con `init` protegido. `tests/load-app.mjs` extrae y evalúa el script; un smoke test pasa.
  - Verify: `node --test tests/`; abrir en el navegador → 0 errores.
  - Files: `index.html`, `tests/load-app.mjs`, `tests/smoke.test.mjs`
  - Commit: `feat: esqueleto semántico y harness de tests`

- [ ] **A2 · Sistema visual CSS** (S) — 21st MCP para el patrón de layout/cards, si está activo
  - Acceptance: variables `:root` y `[data-theme="dark"]`; grid responsive con breakpoints 768/1024; `.chart-box` 320–360 px; tabla con scroll horizontal y `thead` sticky; `:focus-visible`; `prefers-reduced-motion`; contraste ≥ 4.5:1 y ≥ 3:1 documentado en comentario.
  - Verify: 375/900/1440 px en el navegador; cálculo de contraste de la paleta.
  - Files: `index.html`
  - Commit: `feat: sistema de diseño claro/oscuro responsive`

- [ ] **A3 · Toggle de tema + persistencia segura** (XS) `[T]`
  - Acceptance: `resolveTheme(stored, prefersDark)` puro con lista blanca; storage en `try/catch`; el botón tiene `aria-pressed` y una etiqueta clara.
  - Verify: tests (valor válido, manipulado, null, storage lanza excepción); recargar mantiene el tema.
  - Files: `index.html`, `tests/theme.test.mjs`
  - Commit: `feat: tema persistente con validación de localStorage`

- [ ] **A4 · Encabezado + shell de la nota metodológica** (XS)
  - Acceptance: título, país y años desde `CONFIG`; botón con `aria-expanded`/`aria-controls`; Escape cierra y el foco vuelve al botón.
  - Verify: solo teclado (Tab, Enter, Escape).
  - Files: `index.html`
  - Commit: `a11y: encabezado y panel de nota metodológica accesible`

### Checkpoint A
- [ ] 0 errores en consola · foco visible · tema OK · `graphify update .` ejecutado · revisión humana

---

## 2.B — Datos y tabla

- [ ] **B1 · CONFIG + formateadores Intl** (XS) `[T]`
  - Acceptance: `fmtMoneda`, `fmtPct`, `fmtNum` con locale, ISO y decimales de CONFIG; `null`/no finito → `N/D`; % con 1 decimal y moneda con 2.
  - Files: `index.html`, `tests/format.test.mjs`
  - Commit: `feat: configuración y formateadores Intl`

- [ ] **B2 · Dataset verificado** (M) — *requiere Q1 y Q4; puede ir en paralelo*
  - Acceptance: `RAW_DATA` 1988–2026 (más ancla 1987 si se aprueba Q7), `FUENTES` por columna, `RECONVERSIONES`; cada valor no nulo tiene su entrada en `docs/fuentes.md`; lo no verificado = `null`.
  - Verify: script de conteo que cruza los valores de `RAW_DATA` con las entradas de la bitácora; revisión humana por muestreo.
  - Files: `index.html`, `docs/fuentes.md`
  - Commit: `feat: datos oficiales embebidos con trazabilidad de fuentes`

- [ ] **B3 · enrichData** (S) `[T]`
  - Acceptance: todas las fórmulas de SPEC §6.2; reconversión encadenada; IPC encadenado sin interpolar; propagación de null; décadas; flags; no muta la entrada.
  - Verify: tests con fixture sintético (hiperinflación, reconversión, N/D intermedio, año en curso, división entre 0).
  - Files: `index.html`, `tests/enrich.test.mjs`, `tests/fixtures.mjs`
  - Commit: `feat: enriquecimiento puro de datos (real, USD, canastas)`

- [ ] **B4 · renderTable + ordenación** (S) `[T]`
  - Acceptance: 13 columnas; cabeceras con botón de orden y `ⓘ` de fuente; `aria-sort` en la columna activa; N/D al final en ambas direcciones; solo `textContent`.
  - Verify: test de `sortRows`; teclado en el navegador; un dato con `<img onerror>` se ve como texto.
  - Files: `index.html`, `tests/sort.test.mjs`
  - Commit: `feat: tabla accesible con ordenación`

- [ ] **B5 · Búsqueda + paginación + estado vacío** (S) `[T]`
  - Acceptance: `normalizeText` (NFD), debounce de 250 ms, páginas de 10/25/50/100, `aria-live` con el rango mostrado, estado vacío con "Limpiar filtros".
  - Files: `index.html`, `tests/search.test.mjs`
  - Commit: `feat: búsqueda sin acentos y paginación`

- [ ] **B6 · filterData + panel de filtros** (S) `[T]`
  - Acceptance: AND de rango de años, década, gobierno, aumento real > X y nominal < inflación; badge con el número de filtros activos; reset.
  - Files: `index.html`, `tests/filter.test.mjs`
  - Commit: `feat: filtros combinables con contador`

- [ ] **B7 · computeTotals + renderTotals** (XS) `[T]`
  - Acceptance: promedios sin N/D con `n`; `N/D (n=0)`; advertencia de hiperinflación; se marca la columna 100 % N/D.
  - Files: `index.html`, `tests/totals.test.mjs`
  - Commit: `feat: fila de totales con n válido`

- [ ] **B8 · buildCSV + exportCSV** (S) `[T]`
  - Acceptance: BOM, CRLF, RFC 4180, separador de CONFIG, prefijo `'` en texto con `= + - @ \t \r \n` y equivalentes de ancho completo, números sin prefijo, `N/D`, nombre de archivo dinámico.
  - Verify: tests; abrir el CSV en Excel/LibreOffice con acentos correctos.
  - Files: `index.html`, `tests/csv.test.mjs`
  - Commit: `feat: exportación CSV segura RFC 4180`

### Checkpoint B
- [ ] Tests en verde · flujo de tabla completo · CSV validado · revisión humana

---

## 2.C — Las 5 gráficas reactivas

- [ ] **C1 · Infraestructura de gráficas + symlog** (S) `[T]`
  - Acceptance: registro de instancias; `destroy` al recrear; `update('none')` con reduced motion; colores leídos de las variables CSS (cambian con el tema); capa "sin datos"; aviso de CDN caído; `aria-label` dinámico; `symlog`/`symlogInv`.
  - Files: `index.html`, `tests/symlog.test.mjs`
  - Commit: `feat: infraestructura de gráficas con degradación elegante`

- [ ] **C2 · G1 (nominal vs real, doble eje) + G4 (USD)** (S)
  - Acceptance: `spanGaps:false`, tooltips con formato Intl y aviso de desfase cambiario en G4.
  - Commit: `feat: gráficas de salario nominal/real y en USD`

- [ ] **C3 · G2 (nominal vs inflación) con toggle symlog** (S)
  - Acceptance: el toggle solo es visible si existe π > umbral; ticks y tooltip con valores originales; botón con `aria-pressed`.
  - Commit: `feat: gráfica nominal vs inflación con escala symlog`

- [ ] **C4 · G3 (aumento real) + G5 (promedio por gobierno/década)** (S)
  - Acceptance: paleta `#0072b2`/`#d55e00` más leyenda textual; selector gobierno/década; `n` en tooltip.
  - Commit: `feat: gráficas de aumento real y promedios agrupados`

- [ ] **C5 · renderAll integra las gráficas con los filtros** (XS)
  - Acceptance: cada cambio de filtro o tema actualiza las 5 gráficas sin fugas (las instancias no crecen).
  - Commit: `feat: render centralizado y reactivo`

### Checkpoint C
- [ ] 5 gráficas reaccionan · symlog OK · CDN bloqueado → tabla viva · revisión humana

---

## 2.D — Conclusiones y cierre

- [ ] **D1 · computeConclusions** (S) `[T]`
  - Acceptance: máximo y mínimo real, acumulado encadenado, años con más y menos canastas, advertencias de no contigüidad o N/D, "No hay suficientes datos" con n < 2, etiqueta completa/filtrada.
  - Files: `index.html`, `tests/conclusions.test.mjs`
  - Commit: `feat: cálculo de conclusiones automáticas`

- [ ] **D2 · renderConclusions** (XS)
  - Acceptance: tarjetas accesibles que se actualizan con los filtros.
  - Commit: `feat: panel de conclusiones dinámicas`

- [ ] **D3 · Nota metodológica completa + explicación de columnas N/D** (S)
  - Acceptance: fuentes, fórmulas, año base, reconversiones, factor días/mes, planes de estabilización, desfase del tipo de cambio, limitaciones.
  - Commit: `docs: nota metodológica completa`

- [ ] **D4 · Pasada de aceptación** (S)
  - Acceptance: checklist de SPEC §10 marcado; correcciones como `fix:` o `a11y:`.
  - Commit: `fix:`/`a11y:` según hallazgos

### Checkpoint D → Fase 3 (Strix)
- [ ] SPEC §10 completo · Git limpio · revisión humana antes de abrir Docker
