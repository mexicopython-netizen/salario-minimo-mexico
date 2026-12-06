export const SYNTHETIC_CONFIG = Object.freeze({
  pais: 'Prueba',
  anioInicio: 1988,
  anioFin: 1993,
  monedaSimbolo: '$',
  monedaISO: 'MXN',
  locale: 'es-MX',
  decimalesMoneda: 2,
  decimalesPct: 1,
  unidadBase: 'diario',
  factorDiasMes: 30,
  csvSeparador: ';',
  umbralHiperinflacion: 100,
  storageKeyTema: 'smd-tema'
});

export const CHAINED_RECONVERSIONES = [
  { anio: 1990, de: 'A', a: 'B', factor: 1000 },
  { anio: 1992, de: 'B', a: 'C', factor: 100 }
];

// Serie sintética con hiperinflación, reconversiones encadenadas, división entre 0 y N/D intermedio
export const SYNTHETIC_RAW = [
  { anio: 1987, salario: 100000, moneda: 'A', inflacionDic: 50, tipoCambio: 100000, canasta: 500000, gobierno: 'Gob A', nota: 'Ancla' },
  { anio: 1988, salario: 200000, moneda: 'A', inflacionDic: 150, tipoCambio: 200000, canasta: 1000000, gobierno: 'Gob A', nota: 'Hiper' },
  { anio: 1989, salario: 300000, moneda: 'A', inflacionDic: 20, tipoCambio: 0, canasta: 0, gobierno: 'Gob B', nota: 'Div cero' },
  { anio: 1990, salario: 450, moneda: 'B', inflacionDic: null, tipoCambio: 300, canasta: 1500, gobierno: 'Gob B', nota: 'N/D infl' },
  { anio: 1991, salario: 500, moneda: 'B', inflacionDic: 10, tipoCambio: 300, canasta: 1500, gobierno: 'Gob B', nota: '' },
  { anio: 1992, salario: 6, moneda: 'C', inflacionDic: 5, tipoCambio: 3, canasta: 15, gobierno: 'Gob C', nota: 'Segunda reconversión' },
  { anio: 1993, salario: 6.6, moneda: 'C', inflacionDic: null, tipoCambio: null, canasta: null, gobierno: 'Gob C', nota: 'En curso' }
];
