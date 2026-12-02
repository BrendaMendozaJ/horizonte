// Lee los estilos de verdad (sin navegador): las variables de tokens.css y el CSS con las variables ya sustituidas.
import { readFileSync } from 'node:fs';

export const TOKENS = readFileSync('src/styles/tokens.css', 'utf8');
export const APP = readFileSync('src/styles/app.css', 'utf8');
export const BASE = readFileSync('src/styles/base.css', 'utf8');

/** Declaraciones --nombre: valor de un bloque. */
function variablesDe(bloque) {
  const mapa = {};
  for (const m of bloque.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) mapa[m[1]] = m[2].trim();
  return mapa;
}
const iPrint = TOKENS.indexOf('@media print');
/** Variables de pantalla (el primer :root) y las de impresión (el :root dentro de @media print, encima de las de pantalla). */
export const VARIABLES = variablesDe(TOKENS.slice(0, iPrint));
export const VARIABLES_IMPRESION = { ...VARIABLES, ...variablesDe(TOKENS.slice(iPrint)) };

/** Cambia cada var(--x) por su valor (también las que apuntan a otras variables). */
export function resolver(texto, vars = VARIABLES) {
  let t = texto;
  for (let i = 0; i < 6 && /var\(--/.test(t); i++) t = t.replace(/var\((--[\w-]+)\)/g, (_, n) => vars[n] ?? `NO_EXISTE(${n})`);
  return t;
}
export const appResuelto = () => resolver(APP);
export const baseResuelto = () => resolver(BASE);

// Contraste WCAG 2.x
const canal = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export function luminancia(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}
export function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
