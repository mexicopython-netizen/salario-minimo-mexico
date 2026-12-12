# Trazabilidad de fuentes oficiales — México (1988–2026)

Fecha de verificación y consulta: **2026-12-05** (actualización y verificación DOF/CONASAMI 2026–2027: **2026-12-12**).
Convención del tablero: corte anual al **31 de diciembre** de cada año, expresado en pesos vigentes (`MXN`).

---

## 1. Fuentes por variable

| Variable | Institución oficial | Serie / documento | URL | Cobertura verificada |
|---|---|---|---|---|
| `salario` | Comisión Nacional de los Salarios Mínimos (CONASAMI) / Diario Oficial de la Federación (DOF) | Tabla de Salarios Mínimos Generales y Profesionales por Áreas Geográficas (Zona A 1987–sep 2015; Salario Único oct 2015–2018; Zona del Salario Mínimo General 2019–2026) | https://www.gob.mx/conasami/documentos/tabla-de-salarios-minimos-generales-y-profesionales-por-areas-geograficas | 1987 (ancla) y 1988–2026 completos |
| Factor mensual (`30.4`) | CONASAMI / IMSS | Convención estadística anual `365 / 12 ≈ 30.4` días/mes para mensualizar cuotas diarias | https://www.gob.mx/conasami | Aplica a toda la serie (nota: art. 89 LFT usa 30 días para ciertos efectos legales) |
| `inflacionDic` | Banco de México (hasta jun-2011) / INEGI (desde jul-2011) | Índice Nacional de Precios al Consumidor (INPC), variación anual diciembre a diciembre (%) | https://www.inegi.org.mx/temas/inpc/ | 1987–2025 completos; **2026 = N/D** (diciembre 2026 en curso) |
| `tipoCambio` | Banco de México (SIE) | Serie histórica interbancaria / FIX para solventar obligaciones (`SF43718`), promedio anual | https://www.banxico.org.mx/SieInternet/ | 1988–2025 completos (en MXP hasta 1992); **1987 y 2026 = N/D** |
| `canasta` | CONEVAL (Serie 1992–2024 homologada) / INEGI (desde jul-2025) | «Líneas de Pobreza por Ingresos Serie 1992-2024» homologada (ENIGH 2016, INPC base jul-2018), corte diciembre, ámbito urbano; INEGI desde julio de 2025 con misma metodología (pesos corrientes ya expresados en MXN actuales) | https://www.coneval.org.mx/Medicion/MP/Paginas/Lineas_Pobreza_Ingresos_Serie_1992-2024.aspx y https://www.inegi.org.mx/desarrollosocial/lp/ | 1992–2025 completos; **1988–1991 y 2026 = N/D** (ver §3) |
| `gobierno` | Presidencia de la República / DOF | Titular del Poder Ejecutivo Federal al 31 de diciembre y periodo constitucional (`Nombre (YYYY-YYYY)`) | https://www.gob.mx/presidencia | 1987–2026 completos |

---

## 2. Reconversión monetaria y evolución de zonas

- **Reconversión de 1993 (`RECONVERSIONES`):** Decreto publicado en el DOF el **22 de junio de 1992**, en vigor el **1 de enero de 1993**: `1 Nuevo Peso (N$) = 1,000 pesos anteriores (MXP)`. A partir de 1996 el símbolo volvió a `$` (código ISO `MXN`).
  - En `RAW_DATA`, los años `1987–1992` preservan el monto histórico en `MXP` para `salario` y `tipoCambio`, y `enrichData()` les aplica el factor divisor `1000` para llevarlos a `MXN` homogéneos sin pérdida de precisión en variaciones porcentuales. En cambio, la serie homologada de `canasta` de CONEVAL (`1992–2024`) ya viene expresada en `MXN` actuales incluso en `1992`, por lo que `CONFIG.canastaSinReconversion = true` evita dividirla entre `1000`.
- **Evolución de zonas salariales:**
  - `1987–nov 2012`: Áreas geográficas A, B y C; se toma **Área A** (Ciudad de México, zonas metropolitanas y frontera) por ser la serie continua de referencia hasta la unificación.
  - `27-nov-2012–sep 2015`: Fusión de A y B; se mantiene la serie A.
  - `1-oct-2015–2018`: Salario Mínimo Único Nacional.
  - `2019–2026`: Se crea la Zona Libre de la Frontera Norte (ZLFN) y el resto del país conforma la **Zona del Salario Mínimo General** (continuidad directa de la serie). Los valores de ZLFN quedan documentados en el campo `nota` de cada año.
- **Pactos y choques relevantes:** Pacto de Solidaridad Económica (PSE, dic-1987), PECE (1988–1994), crisis cambiaria dic-1994 / 1995 ("Error de diciembre"), ajustes salariales anticipados de diciembre en 1991, 1996, 1998 y dic-2017 (primer Monto Independiente de Recuperación, MIR), y política de recuperación real 2019–2026.

---

## 3. Valores marcados como `null` (`N/D`) y justificación

| Campo | Años con `N/D` | Motivo técnico / oficial |
|---|---|---|
| `inflacionDic` | `2026` | Fecha de corte del proyecto: `2026-12-05`; la inflación diciembre-diciembre de 2026 aún no es publicada por INEGI. Por arrastre, `aumentoRealPct` y `salarioReal` de `2026` son `N/D` y el año base del salario real queda en **2025**. |
| `tipoCambio` | `1987` (ancla), `2026` | `1987` solo cumple función de ancla salarial previa al rango visible (`1988–2026`). `2026` no tiene promedio anual cerrado al `2026-12-05`. |
| `canasta` | `1988–1991` | La serie oficial homologada de CONEVAL inicia en enero de 1992 y las líneas previas del Comité Técnico de Medición de la Pobreza no son metodológicamente comparables. |
| `canasta` | `2026` | Cierre de diciembre de 2026 aún no publicado por INEGI. |

---

## 4. Detalle anual consolidado (resumen de verificación)

- **1987 (ancla):** Salario 16-dic `$6,470 MXP`, inflación dic-dic `159.17%`, Miguel de la Madrid Hurtado (1982-1988).
- **1988–1992 (`MXP` en salario y TC; `canasta` 1992 ya en `MXN`):** Salarios `$8,000`, `$10,080`, `$11,900`, `$13,330`, `$13,330`; inflación `51.66%`, `19.70%`, `29.93%`, `18.79%`, `11.94%`; tipo de cambio promedio `2287.1`, `2481.6`, `2838.5`, `3018.5`, `3094.5`; canasta dic-1992 `$182.80 MXN` (`1988–1991 = N/D`).
- **1993–1999 (`MXN`):** Salarios `$14.27`, `$15.27`, `$20.15`, `$26.45`, `$26.45`, `$34.45`, `$34.45`; inflación `8.01%`, `7.05%`, `51.97%`, `27.70%`, `15.72%`, `18.61%`, `12.32%`; tipo de cambio `3.1152`, `3.3890`, `6.4268`, `7.5992`, `7.9167`, `9.1537`, `9.5532`; canasta alimentaria urbana dic `$191.48`, `$199.32`, `$299.21`, `$390.66`, `$441.22`, `$527.32`, `$573.11`.
- **2000–2009 (`MXN`):** Salarios `$37.90`, `$40.35`, `$42.15`, `$43.65`, `$45.24`, `$46.80`, `$48.67`, `$50.57`, `$52.59`, `$54.80`; inflación `8.96%`, `4.40%`, `5.70%`, `3.98%`, `5.19%`, `3.33%`, `4.05%`, `3.76%`, `6.53%`, `3.57%`; tipo de cambio `9.4568`, `9.3360`, `9.6714`, `10.7913`, `11.2871`, `10.8895`, `10.9034`, `10.9274`, `11.1438`, `13.4983`; canasta alimentaria urbana dic `$624.65`, `$646.93`, `$679.71`, `$716.69`, `$771.25`, `$785.46`, `$841.96`, `$876.96`, `$960.48`, `$998.64`.
- **2010–2017 (`MXN`):** Salarios `$57.46`, `$59.82`, `$62.33`, `$64.76`, `$67.29`, `$70.10`, `$73.04`, `$88.36`; inflación `4.40%`, `3.82%`, `3.57%`, `3.97%`, `4.08%`, `2.13%`, `3.36%`, `6.77%`; tipo de cambio `12.6287`, `12.4301`, `13.1689`, `12.7696`, `13.3032`, `15.8810`, `18.6886`, `18.9066`; canasta alimentaria urbana dic `$1,041.93`, `$1,092.94`, `$1,178.00`, `$1,235.26`, `$1,309.36`, `$1,341.26`, `$1,400.83`, `$1,513.63`.
- **2018–2025 (`MXN`):** Salarios `$88.36`, `$102.68`, `$123.22`, `$141.70`, `$172.87`, `$207.44`, `$248.93`, `$278.80`; inflación `4.83%`, `2.83%`, `3.15%`, `7.36%`, `7.82%`, `4.66%`, `4.21%`, `3.69%`; tipo de cambio `19.2373`, `19.2574`, `21.4976`, `20.2822`, `20.1218`, `17.7340`, `18.3300`, `19.2000`; canasta alimentaria urbana dic `$1,586.96`, `$1,637.36`, `$1,713.89`, `$1,901.66`, `$2,124.70`, `$2,269.57`, `$2,363.67`, `$2,467.15`.
- **2026 (`MXN`):** Salario `$315.04` (Zona General; ZLFN `$440.87`), Claudia Sheinbaum Pardo (2024-2030); inflación, tipo de cambio y canasta = `N/D`. Cross-check verificado el **2026-12-12** contra la *Resolución del H. Consejo de Representantes de la CONASAMI que fija los salarios mínimos generales y profesionales que habrán de regir a partir del 1 de enero de 2026*, publicada en el DOF el `09/12/2025` (https://www.dof.gob.mx/nota_detalle.php?codigo=5775534&fecha=09/12/2025): coincidencia exacta (`$315.04 MXN`).

---

## 5. Seguimiento salario mínimo 2027 (acuerdo anunciado, pendiente de DOF)

- **Estado al `2026-12-12` (Rama B — anunciado, no publicado en DOF):**
  - **Acuerdo oficial CONASAMI (`2026-12-07`):** El H. Consejo de Representantes de la CONASAMI acordó por unanimidad fijar a partir del `01/01/2027` un salario mínimo diario de **`$348.12 MXN`** para la **Zona del Salario Mínimo General** (`+10.5%` nominal respecto a `$315.04 MXN` de 2026, integrado por un MIR de `$11.83 MXN` más `6.5%` de aumento por fijación) y de **`$462.91 MXN`** para la **Zona Libre de la Frontera Norte** (`+5.0%` respecto a `$440.87 MXN`).
  - **Verificación en el Diario Oficial de la Federación (`dof.gob.mx`):** Revisados los sumarios oficiales del DOF del `07/12/2026` al `12/12/2026` (https://www.dof.gob.mx/), la resolución **aún no ha sido publicada en el DOF** al `2026-12-12`.
  - **Criterio aplicado en el tablero:** Conforme a la regla de rigor documental, **no se incorpora la fila `2027` a `RAW_DATA`** y se mantiene `CONFIG.anioFin = 2026` hasta que la resolución sea publicada formalmente en el DOF; el acuerdo queda registrado únicamente en la nota metodológica.
- **Fuentes oficiales consultadas el `2026-12-12`:**
  - Comunicado oficial CONASAMI (`07/12/2026`): https://www.gob.mx/conasami/articulos/incremento-a-los-salarios-minimos-para-2027?idiom=es
  - Tabla oficial CONASAMI 2027 (PDF anexo): https://www.gob.mx/cms/uploads/attachment/file/1119691/Tabla_de_Salarios_Mi_nimos_2027.pdf
  - Comunicado oficial STPS (`07/12/2026`): https://www.gob.mx/stps/prensa/salario-minimo-aumenta-10-5-en-2027-y-alcanza-10-588-pesos-mensuales-avanza-la-recuperacion-del-poder-adquisitivo?idiom=es-MX
  - Diario Oficial de la Federación (sumarios `07/12/2026`–`12/12/2026`): https://www.dof.gob.mx/
