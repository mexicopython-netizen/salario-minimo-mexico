# Spec: Dashboard Evolución Salario Mínimo México 1988–2026 — V1

> Estado: **Aprobada — en ejecución (Fase 2)**.
> Especificación funcional de origen: ANEXO A de la solicitud (se resume y precisa aquí; ante conflicto, manda el ANEXO A salvo decisión aprobada en este documento).

---

## 0. Supuestos (corregir antes de aprobar)

1. **[AÑO ACTUAL] = 2026** (fecha local 2026‑12‑05). Como la inflación dic‑dic de 2026 aún no se publica, ese año queda con inflación, aumento real y salario real = **N/D**.
2. **País aprobado:** **México** (`MXN`, locale `es-MX`, `unidadBase: 'diario'`, `factorDiasMes: 30.4`). Serie principal: Zona A (1988–sep 2015) → Salario Único Nacional (oct 2015–2018) → Zona del Salario Mínimo General (2019–2026). La ZLFN se documenta en notas. Se incluye 1987 como fila ancla oculta para calcular variaciones de 1988.
3. **Convención anual:** el salario de cada año es el **vigente al 31‑dic**, coherente con la inflación dic‑dic y con el gobierno al 31‑dic. Si hubo varios aumentos en el año, se documentan en `nota` del año, pero no se promedian.
4. **Moneda de presentación:** todos los montos se expresan en la **moneda vigente en 2026**. Los años previos a una reconversión se dividen entre el factor encadenado.
5. **Navegadores:** versiones evergreen (Chrome, Edge, Firefox y Safari de los últimos 2 años). Debe funcionar abriendo el archivo con `file://`, sin servidor.
6. **Datos reales:** durante el desarrollo se verifican con búsqueda web contra fuentes oficiales. Cada valor queda trazado en `docs/fuentes.md`. Lo que no se pueda verificar es `null` (N/D). La regla "no simulación de búsquedas" se entiende como que **la página** no simula consultas: todo va embebido.
7. **Única dependencia de ejecución:** Chart.js 4.6.2 vía CDN jsDelivr (`chart.umd.min.js`). Los tests usan solo Node ≥ 20 con `node:test` y `node:vm`, sin `package.json` ni `node_modules`.

---

## 1. Objetivo

Un archivo `index.html` autocontenido que permita a analistas, periodistas y estudiantes ver cómo evolucionó el salario mínimo de [PAÍS] desde 1988 en términos nominales, reales, en USD y en canastas básicas. Se puede filtrar, ordenar y exportar, y las conclusiones se calculan solas.

**Éxito =** los criterios de aceptación de la §10 se cumplen, no hay errores en consola y cada cifra se puede rastrear hasta una fuente oficial o aparece como N/D.

---

## 2. Stack técnico

| Pieza | Versión / detalle |
|---|---|
| HTML5 / CSS3 / JS ES2020 vanilla | Sin frameworks, sin build |
| Chart.js | **4.6.2**, `https://cdn.jsdelivr.net/npm/chart.js@4.6.2/dist/chart.umd.min.js`, `crossorigin="anonymous"` + `integrity` SRI (`sha384-wFIO1nJgUOP2XDesMi2Xqyej8+jLnzOfBrJbdvz7Pp+UI88xOiL08fKFupi2KqR0`) |
| Formato | `Intl.NumberFormat(CONFIG.locale, …)` |
| Tests | `node --test tests/` (Node v24.12.0 detectado) |

### Hallazgos de documentación (Context7 / MDN / OWASP)
- **Chart.js 4.6.2:**
  - Ejes múltiples: `yAxisID` en el dataset más `scales.{id}.type` explícito; `grid.drawOnChartArea:false` en el eje derecho.
  - `spanGaps:false`: un `null` corta la línea.
  - Altura controlada por CSS: requiere `responsive:true` y `maintainAspectRatio:false`, con el contenedor de altura fija.
  - `chart.update('none')` actualiza sin animar; `chart.destroy()` antes de recrear.
  - `plugins.tooltip.callbacks.{label,footer}` para formatear; `scales.y.ticks.callback(value)` para etiquetar el eje. En symlog se usa para mostrar el valor des‑transformado.
  - Chart.js **no trae escala symlog**: se transforma el dato (`Math.sign(v)*Math.log10(1+|v|)`) sobre un eje lineal, con la inversa en ticks y tooltip.
- **Intl.NumberFormat:**
  - `style:'currency'` exige `currency` (ISO 4217).
  - Para fijar decimales se usan `minimumFractionDigits` y `maximumFractionDigits`.
  - `useGrouping:'auto'` por defecto.
  - `signDisplay:'exceptZero'` para mostrar ±%.
  - Diferencias de locale: es‑MX `$1,234.56`, es‑AR `$ 1.234,56`, es‑CO `$ 1.234,56`. Los tests comparan contra `Intl` en tiempo de ejecución, no contra cadenas fijas, porque ICU cambia los espacios (NBSP).
- **Descarga CSV:** `new Blob(['\uFEFF' + csv], {type:'text/csv;charset=utf-8'})` → `URL.createObjectURL` → `<a download>` → `click()` → `URL.revokeObjectURL`. `download` funciona con `blob:` incluso en `file://`.
- **RFC 4180:**
  - Registros separados por **CRLF**.
  - Campo entre comillas dobles si contiene separador, `"`, CR o LF; las `"` internas se duplican (`""`).
  - Cabecera opcional (sí se incluye).
  - El separador es configurable (`;` recomendado para Excel en locales de coma decimal; el RFC define `,`, ver la pregunta abierta Q6).
- **OWASP CSV Injection:** los disparadores al **inicio** de una celda son `=`, `+`, `-`, `@`, TAB (0x09), CR (0x0D), LF (0x0A) y sus equivalentes de ancho completo `＝ ＋ － ＠`. Mitigación: anteponer `'` en **campos de texto** y entrecomillar todos los campos. Los **números** se exportan sin prefijo, porque `-3.2` es legítimo. Se valida que el valor sea `Number.isFinite` antes de tratarlo como número.

---

## 3. Comandos

```
Tests unitarios:  node --test tests/*.test.mjs
Abrir dashboard:  start index.html                (file://, sin servidor)
Grafo:            graphify update .               (tras crear el esqueleto; requiere ejecutarse fuera del sandbox)
SRI Chart.js:     curl -sL https://cdn.jsdelivr.net/npm/chart.js@4.6.2/dist/chart.umd.min.js | openssl dgst -sha384 -binary | openssl base64 -A
Auditoría (F3):   strix -n -t . --scan-mode quick --max-budget 1   (solo con Docker activo y Git limpio)
```

---

## 4. Perfil de país (decisión pendiente, Q1)

| Aspecto | México (es‑MX, MXN) | Argentina (es‑AR, ARS) | Colombia (es‑CO, COP) |
|---|---|---|---|
| Unidad legal | **Diaria** → mensual = diario × 30.4 (factor CONASAMI) | **Mensual** (SMVM) → diario = mensual ÷ 30 | **Mensual** (SMMLV) → diario = mensual ÷ 30 |
| Reconversión en rango | Sí: 1993, 1 MXN = 1 000 MXP | Sí: 1992, 1 peso = 10 000 australes | No |
| Hiperinflación >100 % en rango | No (1988 < 100 %) → toggle symlog oculto | **Sí (1989–1990)** → symlog activo | No |
| Rarezas | Zonas A/B/C hasta 2012 (se unifican en 2015); Zona Libre Frontera Norte desde 2019 → elegir serie (Q3) | SMVM congelado ~1993–2003; IPC INDEC intervenido 2007–2015 y sin dato dic‑2015 → N/D o fuente oficial alternativa documentada; convertibilidad 1991–2001 | Serie estable; tipo de cambio TRM BanRep |
| Fuentes oficiales | CONASAMI, INEGI (INPC), Banxico (FIX), CONEVAL (canasta, desde 1992 → 1988–91 N/D) | Consejo del Salario / MTEySS, INDEC (IPC, CBT), BCRA | Decretos MinTrabajo, DANE (IPC, líneas de pobreza), BanRep (TRM) |

Todos los perfiles tienen columnas con huecos estructurales; por ejemplo, la canasta oficial no existe en los primeros años. Esto ejercita el caso borde "columna 100 % N/D en el rango filtrado".

---

## 5. Estructura del proyecto

```
SalarioMinimo/
├── index.html            → ENTREGABLE ÚNICO (HTML + CSS + JS embebidos)
├── SPEC.md               → este documento
├── tasks/
│   ├── plan.md           → plan de implementación
│   └── todo.md           → checklist de tareas atómicas
├── docs/
│   └── fuentes.md        → bitácora de verificación: año · campo · valor · fuente · URL · fecha de consulta
├── tests/
│   ├── load-app.mjs      → extrae <script id="app"> de index.html y lo evalúa en node:vm con stubs
│   ├── format.test.mjs
│   ├── enrich.test.mjs
│   ├── filter.test.mjs
│   ├── totals.test.mjs
│   ├── csv.test.mjs
│   ├── symlog.test.mjs
│   └── conclusions.test.mjs
└── .gitignore            → graphify-out/, strix_runs/, .env*, node_modules/
```

`tests/` y `docs/` son herramientas de desarrollo; el usuario final solo recibe `index.html`.

---

## 6. Arquitectura del archivo único

```
<!DOCTYPE html><html lang="es">
<head> meta charset/viewport/description · <title> · CSP meta
<!-- ===== ESTILOS ===== -->  <style> variables :root / [data-theme="dark"], layout, tabla, gráficas </style>
<body>
  skip-link → <header> (título, país, años, botón Nota [aria-expanded], toggle tema)
  <main id="contenido">
    section#filtros · section#conclusiones · section#graficas (5 × figure>div.chart-box>canvas[role=img])
    section#tabla (buscador, paginación, table>thead/tbody/tfoot, export CSV, aria-live)
    dialog/section#nota-metodologica
  </main>
  <script src=chart.js crossorigin integrity onerror="window.__chartLoadFailed=true">
  <script id="app">
    // ===== CONFIGURACIÓN =====  CONFIG (congelado)
    // ===== DATOS =====          FUENTES, RECONVERSIONES, RAW_DATA
    // ===== LÓGICA =====         funciones puras → funciones de render → init (solo si existe document)
  </script>
```

### 6.1 Configuración
```js
// ===== CONFIGURACIÓN =====
const CONFIG = Object.freeze({
  pais: 'México', anioInicio: 1988, anioFin: 2026,
  monedaSimbolo: '$', monedaISO: 'MXN', locale: 'es-MX',
  decimalesMoneda: 2, decimalesPct: 1,
  unidadBase: 'diario',          // 'diario' | 'mensual' (unidad legal del país)
  factorDiasMes: 30.4,
  csvSeparador: ';',
  umbralHiperinflacion: 100,
  storageKeyTema: 'smd-tema'
});
```

### 6.2 Modelo de datos (cada numérico admite `null` = N/D)
```js
// RAW_DATA: solo datos observados, en la moneda de su época
{ anio: 1990, salario: null, moneda: 'MXP', inflacionDic: null,
  tipoCambio: null /* moneda local por USD, promedio anual */,
  canasta: null /* costo mensual, misma moneda */, gobierno: '…', nota: '' }

// RECONVERSIONES: [{ anio: 1993, de: 'MXP', a: 'MXN', factor: 1000 }]
// FUENTES: { salario: {institucion, serie, url}, inflacionDic: {...}, ... }  → tooltip de cabecera
```
`enrichData(raw, config, reconversiones) → DATA` es **pura** (no toca el DOM ni muta la entrada) y agrega:

| Campo | Fórmula (null si falta cualquier insumo) |
|---|---|
| `salarioMensual` / `salarioDiario` | según `unidadBase` y `factorDiasMes`, tras dividir entre el factor de reconversión acumulado |
| `aumentoAbs` | S_t − S_{t−1} (requiere año previo contiguo) |
| `aumentoNomPct` | (S_t / S_{t−1} − 1) × 100 |
| `aumentoRealPct` | [(1+Δnom)/(1+Δinfl) − 1] × 100 |
| `ipc` | índice encadenado: IPC_{t} = IPC_{t−1} × (1+π_t). El encadenamiento se rompe ante un N/D y desde ahí el índice queda null hasta el año final. **No se interpola.** |
| `salarioReal` | S_t × IPC_fin / IPC_t (precios del último año con inflación conocida; el año base queda documentado en la nota) |
| `salarioUSD` | salarioMensual / tipoCambio (ambos reconvertidos) |
| `canastasCompradas` | salarioMensual / canasta |
| `decada` | '1988–1989 (parcial)', '1990–1999', …, '2020–2029 (parcial)' |
| flags | `hiperinflacion` (π>umbral), `nominalMenorInflacion`, `reconvertido` |

El redondeo solo ocurre al formatear (`fmtMoneda`, `fmtPct`, `fmtNum`). `null` se formatea como `N/D`.

### 6.3 Funciones nombradas obligatorias
`enrichData`, `filterData`, `renderTable`, `renderTotals`, `renderCharts`, `renderConclusions`, `exportCSV`, `renderAll`. Auxiliares puras y testeables: `computeTotals`, `computeConclusions`, `buildCSV`, `csvEscape`, `symlog`/`symlogInv`, `normalizeText`, `sortRows`, `resolveTheme`.

`renderAll(state)` es el único punto de re‑render: `filterData` → `renderTable` + `renderTotals` + `renderCharts` + `renderConclusions` + badge + aria‑live.

### 6.4 Estilo de código
```js
/** Aumento real en %; null si falta algún insumo. Puro. */
function realIncreasePct(nominalPct, inflationPct) {
  if (!Number.isFinite(nominalPct) || !Number.isFinite(inflationPct)) return null;
  return ((1 + nominalPct / 100) / (1 + inflationPct / 100) - 1) * 100;
}
```
- Nombres de funciones y variables en inglés (salvo las claves de datos en español del modelo); textos de UI en español.
- `const` por defecto; sin variables globales mutables fuera de un único objeto `state`.
- **Nunca `innerHTML` con datos**: se usan `textContent`, `createElement` y `setAttribute`. El HTML estático del esqueleto va en el markup.
- 2 espacios, punto y coma, comillas simples.

---

## 7. Requisitos funcionales

### RF‑1 Datos y fuentes
- 1988–2026, una fila por año (39 filas visibles, más fila ancla 1987 oculta tras `enrichData`), **14 columnas** exactas en tabla, `<tfoot>` y CSV:
  1. `anio` (Año)
  2. `salarioDiario` (Salario diario MXN)
  3. `salarioMensual` (Salario mensual MXN, ×30.4)
  4. `aumentoAbs` (Aumento mensual $)
  5. `aumentoNomPct` (Aumento nominal %)
  6. `inflacionDic` (Inflación dic-dic %)
  7. `aumentoRealPct` (Aumento real %)
  8. `salarioReal` (Salario real mensual MXN base dic-2025)
  9. `tipoCambio` (Tipo de cambio MXN/USD)
  10. `salarioUSD` (Salario mensual USD)
  11. `canasta` (Canasta alimentaria urbana MXN)
  12. `canastasCompradas` (Canastas que cubre)
  13. `gobierno` (Gobierno / Presidente al 31-dic)
  14. `decada` (Década)
- Tooltip de cabecera accesible: botón `ⓘ` con `aria-describedby` hacia un popover con institución, serie y URL (como texto).
- La nota metodológica cubre fuentes, fórmulas, año base, reconversiones, factor días/mes, convención del 31‑dic, planes de estabilización o congelamientos, desfase del tipo de cambio en devaluaciones abruptas y limitaciones.

### RF‑2 Tabla dinámica
- Ordenación por cualquier columna con `<button>` en el `th`. `aria-sort` solo en la columna activa (`ascending`/`descending`). N/D siempre al final, en ambas direcciones. Operable con Enter y Espacio.
- Buscador sobre año, gobierno, década y nota: insensible a acentos y mayúsculas (`normalize('NFD').replace(/\p{Diacritic}/gu,'')`), con debounce de 250 ms.
- Paginación 10/25/50/100 con primera, anterior, siguiente y última. Región `aria-live="polite"` que anuncia "Mostrando X–Y de N filas".
- Filtros AND: año desde/hasta, década, gobierno, aumento real > X %, checkbox "nominal < inflación". Botón reset y badge con el número de filtros activos.
- Estado vacío: mensaje y botón "Limpiar filtros".
- `<tfoot>`: promedio de cada columna numérica excluyendo N/D, con `n` válido. Si el subconjunto tiene hiperinflación, se advierte que la media aritmética de % está distorsionada.
- Exportar CSV de las filas **filtradas**, en todas las páginas: BOM, RFC 4180, CRLF, protección contra inyección y `N/D` literal. Nombre: `salario-minimo-{pais-slug}-{anioMin}-{anioMax}[-filtrado]-{AAAAMMDD}.csv`.

### RF‑3 Gráficas (todas reaccionan a los filtros)
| # | Tipo | Contenido | Notas |
|---|---|---|---|
| G1 | línea | Salario nominal (eje izq.) vs real (eje der.) | `spanGaps:false` |
| G2 | barras agrupadas | Aumento nominal % vs inflación % | toggle symlog (visible solo si hay π>100 en DATA) |
| G3 | barras | Aumento real % | color por signo, paleta para daltónicos `#0072b2` / `#d55e00` + leyenda textual |
| G4 | línea | Salario mensual en USD | `spanGaps:false`, aviso de desfase |
| G5 | barras | Promedio de aumento real por gobierno o década | `<select>`, `n` en tooltip |

- Cada `canvas` lleva `role="img"` y un `aria-label` dinámico con resumen textual (rango, mínimo y máximo).
- Contenedores con altura fija en CSS: 360 px en escritorio, 320 px en móvil.
- Con `prefers-reduced-motion` se usa `update('none')` y `animation:false`.
- Si el CDN falla, cada contenedor muestra un aviso ("No se pudo cargar Chart.js; tabla, filtros y CSV siguen disponibles").
- Si el subconjunto queda todo en N/D, se muestra una capa con un mensaje sobre el contenedor.

### RF‑4 UX / accesibilidad (WCAG 2.1 AA)
- Tema claro/oscuro con variables CSS. Prioridad: `localStorage` (valor en lista blanca `light`|`dark`), luego `prefers-color-scheme`. Todo acceso al storage va en `try/catch`.
- Breakpoints: <768 (una columna), 768–1024 (2 gráficas por fila), >1024. Tabla con scroll horizontal y `thead` sticky.
- Contraste ≥ 4.5:1 en texto y ≥ 3:1 en componentes y series de gráficas, verificado en ambos temas.
- `:focus-visible` notorio, skip link y HTML semántico.
- Nota metodológica con `aria-expanded` y `aria-controls`; se cierra con Escape y el foco vuelve al botón.

### RF‑5 Conclusiones automáticas (sobre el subconjunto filtrado)
- Mayor aumento real y mayor pérdida real (valor y año).
- Aumento real acumulado = [Π(1+r_i) − 1] × 100, con advertencia si hay años no contiguos o N/D intermedios (se indica cuáles se omitieron).
- Año con más y con menos canastas compradas.
- Con menos de 2 años válidos: "No hay suficientes datos".
- Encabezado: "Serie completa (1988–2026, n=39)" o "Serie filtrada (AAAA–AAAA, n=X)".

---

## 8. Casos borde

| Caso | Comportamiento esperado | Dónde se prueba |
|---|---|---|
| **Hiperinflación (>100 %)** | Flag por fila; toggle symlog visible en G2; advertencia en tfoot (media distorsionada); la nota cita los planes de estabilización. El aumento real sigue siendo correcto con la fórmula multiplicativa, sin aproximación lineal. | `enrich`, `symlog`, `totals` |
| **symlog con valores negativos o 0** | `symlog(0)=0` y simetría `symlog(-v) = -symlog(v)`; la inversa recupera el valor (tolerancia 1e‑9). Ticks y tooltip muestran el valor original. | `symlog.test` |
| **Reconversión monetaria** | Los años previos se dividen entre el factor **encadenado** (producto de todas las reconversiones posteriores). Salario, canasta y tipo de cambio se convierten igual; el aumento % entre el año anterior y el posterior a la reconversión es correcto. | `enrich.test` |
| **Dolarización / convertibilidad** | Se documenta en la nota; el tipo de cambio fijo se marca en `nota` del año. | nota, revisión manual |
| **Columna 100 % N/D** (total o tras filtrar) | La columna **se muestra**; el `th` lleva una marca y el tooltip explica la causa (p. ej., "serie oficial disponible desde 1992"). En tfoot aparece `N/D (n=0)` y la gráfica asociada muestra la capa de "sin datos". | `totals`, manual |
| **N/D intermedio** | La línea se corta (`spanGaps:false`). El IPC encadenado se rompe y no se interpola. El acumulado lo advierte. | `enrich`, `conclusions` |
| **Primer año (1988)** | Aumentos vs año anterior = N/D. 1987 no se incluye salvo que se apruebe como año ancla oculto (Q7). | `enrich` |
| **Año en curso (2026)** | Inflación dic‑dic N/D → aumento real y salario real N/D. El año base del salario real = último año con inflación conocida (2025), y se rotula. | `enrich` |
| **CDN caído / bloqueado / SRI no coincide** | `onerror` más chequeo `typeof Chart === 'undefined'`. Tabla, filtros, CSV y conclusiones funcionan; aviso en cada gráfica. | prueba manual con la URL rota |
| **0 filas tras filtrar** | Estado vacío con reset; tfoot `n=0`; conclusiones "No hay suficientes datos"; gráficas con capa de mensaje. | `filter`, manual |
| **Filtro con años no contiguos** (p. ej., aumento real > 5 %) | Aumentos calculados contra el año previo **real** de DATA (no el filtrado); el acumulado advierte la no contigüidad. | `conclusions` |
| **localStorage manipulado o deshabilitado** | Valor fuera de la lista blanca → se ignora y se usa `prefers-color-scheme`; excepción de storage (`file://`, modo privado) → la página funciona sin persistencia. | `resolveTheme` test |
| **Inyección CSV** | Texto que empieza con `= + - @ \t \r \n ＝ ＋ － ＠` → prefijo `'`. Comillas duplicadas y todo entrecomillado. Números finitos sin prefijo. | `csv.test` |
| **XSS en tooltips o celdas** | Gobierno o nota con `<img onerror>` se renderiza como texto literal (solo `textContent`). Los tooltips de Chart.js se dibujan en canvas. CSP meta restringe orígenes de scripts. | test con dato malicioso inyectado, auditoría F3 |
| **Valores no finitos** (`NaN`, `Infinity`, división entre 0) | Se normalizan a `null` antes de llegar a la UI o al CSV. | `enrich`, `csv` |

---

## 9. Estrategia de pruebas

- **TDD sobre funciones puras** con `node --test`. `tests/load-app.mjs` lee `index.html`, extrae el contenido de `<script id="app">` y lo ejecuta en un `vm.createContext` sin `document`. El `init` del DOM está protegido con `if (typeof document !== 'undefined')`. Los tests acceden a las funciones declaradas en el contexto.
- Cobertura objetivo: 100 % de ramas en `enrichData`, `filterData`, `computeTotals`, `buildCSV`/`csvEscape`, `symlog`, `computeConclusions`, `resolveTheme`.
- **Verificación de UI** (manual o con el subagente de navegador) al cierre de cada subfase: consola sin errores, 3 anchos (375 / 900 / 1440 px), ambos temas, navegación solo con teclado y CDN bloqueado.
- **Accesibilidad:** contraste calculado de la paleta (script o herramienta) y revisión de roles y atributos ARIA. axe‑core requiere red; se ejecuta solo si se autoriza.

---

## 10. Criterios de aceptación (de ANEXO A §7, verificables)

- [x] `index.html` completo (`<!DOCTYPE html>` … `</html>`), sin abreviaturas, con los 4 marcadores de sección.
- [x] 0 errores y 0 advertencias propias en consola (Chrome y Firefox), con y sin CDN — *validado en harness DOM con/sin CDN y verificado visualmente en navegador por el usuario.*
- [x] 14 columnas presentes (`anio`..`decada`); cada cabecera con fuente citada.
- [x] 5 gráficas con `role="img"`, `aria-label` dinámico y `spanGaps:false` en las de línea.
- [x] Symlog: toggle funcional en G2 (más badge de alerta si existe π>100 en datos filtrados), transforma valores, y ticks y tooltip muestran los valores originales.
- [x] La tabla ordena (aria‑sort), busca (sin acentos, debounce), pagina, filtra (AND + badge + reset) y exporta CSV (BOM, RFC 4180, anti‑inyección, N/D).
- [x] El tfoot recalcula promedios y `n` con cada filtro.
- [x] El tema persiste tras recargar y respeta el sistema cuando no hay preferencia.
- [x] La nota metodológica es completa y se abre y cierra con teclado y Escape.
- [x] Las conclusiones cambian con los filtros e indican serie completa o filtrada, rango y n.
- [x] Contraste AA verificado en ambos temas.
- [x] `node --test tests/*.test.mjs` en verde (44/44).
- [x] Cada valor no nulo de RAW_DATA tiene su entrada en `docs/fuentes.md`.

---

## 11. Límites

- **Siempre:** TDD en la lógica pura; `textContent` para datos; commits semánticos atómicos (`feat:`, `fix:`, `test:`, `a11y:`, `docs:`, `chore:`); `graphify update .` tras cambios de código; N/D antes que estimar.
- **Preguntar antes:** añadir cualquier dependencia o CDN adicional; cambiar la convención anual; usar una fuente no oficial; ejecutar comandos fuera del sandbox (graphify, SRI, Strix); abrir Docker.
- **Nunca:** inventar, interpolar o estimar datos; `innerHTML`/`eval` con datos; ejecutar Strix contra sistemas externos; encender Docker antes de la Fase 3; commitear `graphify-out/`, `strix_runs/` o `.env*`.

---

## 12. Fuera de alcance (V2)

- Comparativa entre países (requiere un modelo multi‑serie).
- Serie mensual (la V1 es anual).
- Zona Libre de la Frontera Norte (MX) como serie paralela, si se elige la serie general.
- Exportar gráficas a PNG o PDF.
- Internacionalización a otros idiomas.
- PWA/offline con Chart.js empaquetado (la V1 depende del CDN, con degradación).

---

## 13. Decisiones aprobadas (ex preguntas abiertas)

| # | Pregunta | Decisión aprobada |
|---|---|---|
| **Q1** | ¿Qué **país**? | **México** (`MXN`, `es-MX`, `unidadBase: 'diario'`, `factorDiasMes: 30.4`) |
| Q2 | ¿Convención anual = salario vigente al 31‑dic? | **Sí** (vigente al 31‑dic) |
| Q3 | (Solo MX) ¿Serie Zona A / general? ¿Y la ZLFN desde 2019? | **Zona A → Salario Único → Zona General**; ZLFN documentada en notas (V2 como serie paralela) |
| Q4 | ¿Autorizas búsqueda web durante 2.B para verificar cada dato contra fuentes oficiales? | **Sí**; cada valor trazado en `docs/fuentes.md` |
| Q5 | ¿Autorizas red puntual para calcular el SRI de Chart.js y para ejecutar `graphify`/`strix` fuera del sandbox? | **Sí** |
| Q6 | CSV: ¿separador `;` con decimal del locale o `,` con decimal `.`? | **Separador `;` con decimal del locale** (`es-MX`), configurable en `CONFIG` |
| Q7 | ¿Incluir 1987 como año ancla oculto para calcular los aumentos de 1988? | **Sí** (`$6,470 MXP` al 31-dic-1987) |
| Q8 | 21st MCP no está activo en esta sesión | **Continuar sin 21st MCP**, componentes hechos a mano según `frontend-ui-engineering` |

---

## 14. Versionado de entregas

- **`v1.0.0`:** Dashboard base México `1988–2026` y auditoría de seguridad Fase 3.
- **`v1.1.0`:** Serie homologada completa de canasta alimentaria urbana `1992–2025` (CONEVAL / INEGI).
- **`v1.1.1`:** Corrección de recorte visual/CSV en etiqueta de década y normalización presidencial `Nombre (YYYY-YYYY)`.
- **`v1.2.0`:** Globos informativos en celdas `N/D` y sellos `100% N/D` (`ND_INFO`, motivo, disponibilidad e institución fuente).
- **`v1.2.1`:** Anclaje de popovers al viewport en capa `position: fixed` (`<body>`), coordenadas vía `document.adoptedStyleSheets` y reposicionamiento con `rAF` en `scroll`/`resize`.
- **`v1.3.0` (siguiente hito):** Incorporación de salario mínimo `2027` tras publicación oficial de la resolución en el DOF.
- **`v1.4.0` (hito posterior):** Cierre estadístico anual de `2026` (INPC dic-dic, tipo de cambio promedio anual Banxico y LPEI dic-2026 INEGI).
