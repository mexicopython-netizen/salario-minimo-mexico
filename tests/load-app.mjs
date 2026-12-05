// Carga el <script id="app"> de index.html en el mismo realm de Node para
// probar las funciones puras sin DOM ni dependencias.
// Nota: se usa `new Function` (no node:vm) para que arrays/objetos compartan
// prototipos con los de los tests y deepStrictEqual funcione.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const INDEX_PATH = fileURLToPath(new URL('../index.html', import.meta.url));

export function readIndex() {
  return readFileSync(INDEX_PATH, 'utf8');
}

export function extractAppScript(html) {
  const match = html.match(/<script id="app">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('No se encontró <script id="app"> en index.html');
  return match[1];
}

export function loadApp() {
  const code = extractAppScript(readIndex());
  // eslint-disable-next-line no-new-func
  const factory = new Function(`${code}\n;return function __get(name) { return eval(name); };`);
  const get = factory();
  return new Proxy({}, {
    get(_target, name) {
      if (typeof name !== 'string') return undefined;
      try {
        return get(name);
      } catch (err) {
        if (err instanceof ReferenceError) return undefined;
        throw err;
      }
    }
  });
}
