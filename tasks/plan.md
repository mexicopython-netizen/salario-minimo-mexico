# Implementation Plan: Dashboard Evolución Salario Mínimo [PAÍS] 1988–2026

Source spec: [SPEC.md](../SPEC.md)
Task list: [tasks/todo.md](todo.md)
Estado: **pendiente de aprobación**

## Overview
Se construye un `index.html` único en 4 subfases verticales. Cada tarea deja el archivo abrible y sin errores en consola. La lógica pura se desarrolla con TDD (`node --test` sobre el `<script id="app">` extraído). La UI se verifica en el navegador al cierre de cada subfase.

## Architecture Decisions
- **Archivo único con un script lógico identificado (`id="app"`)**: permite testear las funciones puras en Node sin bundler ni dependencias.
- **Pipeline de datos puro:** `RAW_DATA → enrichData → DATA → filterData(state) → vista`. Toda la UI deriva de un único `state` y de `renderAll`.
- **Reconversión y unidades en `enrichData`**, no en la UI: la tabla, el CSV y las gráficas ven la misma moneda.
- **symlog por transformación de datos** sobre un eje lineal (Chart.js no trae escala symlog). Los valores originales se conservan para ticks y tooltip.
- **Seguridad desde el esqueleto:** CSP meta, SRI con `crossorigin`, sin `innerHTML` con datos y storage en lista blanca. La Fase 3 audita; no debería descubrir la arquitectura.
- **Sin persistir filtros:** solo el tema va a `localStorage`, para reducir la superficie de manipulación.

## Dependency Graph
```
2.A.1 harness+esqueleto ──┬─ 2.A.2 CSS/tema visual ── 2.A.3 tema+storage ── 2.A.4 nota (shell)
                          │
                          └─ 2.B.1 CONFIG+formatters ── 2.B.3 enrichData ──┬─ 2.B.4 tabla+sort ── 2.B.5 búsqueda+paginación
               2.B.2 datos verificados (requiere Q1) ───┘                 ├─ 2.B.6 filtros ── 2.B.7 totales ── 2.B.8 CSV
                                                                          │
                                                       2.C.1 infra gráficas+symlog ── 2.C.2 G1+G4 ── 2.C.3 G2 ── 2.C.4 G3+G5 ── 2.C.5 wiring
                                                                          │
                                                       2.D.1 computeConclusions ── 2.D.2 render ── 2.D.3 nota completa ── 2.D.4 aceptación
```
**Paralelizable:** 2.B.2 (investigación de datos) en paralelo con 2.A.x y 2.B.1. 2.B.3 puede arrancar con un **fixture de prueba** (datos sintéticos en `tests/`, nunca en `index.html`) mientras se verifica el dataset real.

## Checkpoints
- **A (tras 2.A.4):** el archivo abre sin errores; skip link, foco y tema operativos; contraste base verificado; se ejecuta `graphify update .` por primera vez; revisión humana.
- **B (tras 2.B.8):** `node --test` en verde; la tabla ordena, busca, pagina, filtra y exporta; el CSV se abre correctamente en Excel/LibreOffice; revisión humana.
- **C (tras 2.C.5):** las 5 gráficas reaccionan a filtros; symlog OK; con el CDN bloqueado la tabla sigue funcionando; reduced motion OK; revisión humana.
- **D (tras 2.D.4):** checklist de SPEC §10 completo → pasa a Fase 3 (Strix).

## Risks and Mitigations
| Riesgo | Impacto | Mitigación |
|---|---|---|
| Datos oficiales difíciles de verificar (series antiguas, IPC intervenido, canasta inexistente antes de cierto año) | **Alto** | Bitácora `docs/fuentes.md`; N/D sin culpa; empezar 2.B.2 cuanto antes |
| País no definido | **Alto** (bloquea 2.B.2) | 2.A y la lógica con fixture avanzan sin él |
| SRI/CDN: hash incorrecto bloquea Chart.js | Medio | Calcular el hash del archivo exacto; probar la ruta de degradación |
| Diferencias de ICU entre Node y navegador en `Intl` (NBSP) | Bajo | Tests comparan contra `Intl` en tiempo de ejecución, no cadenas fijas |
| Archivo único muy largo, difícil de revisar | Medio | Secciones marcadas, funciones pequeñas, graphify para navegar |
| 21st MCP inactivo | Medio | Habilitarlo antes de 2.A.2 o usar la skill `frontend-ui-engineering` |
| `graphify` y `strix` bloqueados en el sandbox ("Acceso denegado") | Bajo | Ejecutarlos fuera del sandbox con aprobación puntual |
| Contraste en tema oscuro de las series de gráficas | Medio | Paleta Okabe‑Ito con contraste calculado contra ambos fondos |

## Open Questions
Ver SPEC §13 (Q1–Q8). **Bloqueantes:** Q1 (país) para 2.B.2; Q8 (21st MCP) para 2.A.2.
