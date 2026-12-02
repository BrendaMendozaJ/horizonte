// Extrae la tabla de universidades de la página oficial de la Sunedu guardada en data/fuentes/ y escribe data/universidades.csv.
// Copia lo que dice la página: NO corrige ni completa nada. Solo valida y avisa de lo que no cuadra.
// Uso: node scripts/extraer-universidades.mjs   (no descarga nada; lee el archivo local)
import { readFileSync, writeFileSync } from 'node:fs';
import { NOMBRES_DE_DEPARTAMENTOS } from '../src/departamentos.js';

const ORIGEN = 'data/fuentes/sunedu-licenciadas.html';
const DESTINO = 'data/universidades.csv';
const ENCABEZADO = ['NOMBRE DE LA UNIVERSIDAD', 'FECHA DE LICENCIAMIENTO', 'RESOLUCIÓN DE LICENCIAMIENTO', 'DEPARTAMENTO/PROVINCIA', 'TIPO DE GESTIÓN'];

const NOMBRADAS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', ldquo: '“', rdquo: '”', ndash: '–' };
function decodificar(texto) {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entera, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    if (e in NOMBRADAS) return NOMBRADAS[e];
    throw new Error(`Entidad HTML sin traducir: ${entera}`);
  });
}
const celdas = (fila) => [...fila.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => decodificar(m[1].replace(/<[^>]+>/g, '')).trim());
const filasDe = (tabla) => [...tabla.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map((m) => celdas(m[0]));

const pagina = readFileSync(ORIGEN, 'utf8');
const tablas = pagina.match(/<table\b[\s\S]*?<\/table>/gi) ?? [];
const tabla = tablas.find((t) => filasDe(t)[0]?.[0] === ENCABEZADO[0]);
if (!tabla) throw new Error('No encontré la tabla de universidades en la página.');
const [cabecera, ...datos] = filasDe(tabla);
if (JSON.stringify(cabecera) !== JSON.stringify(ENCABEZADO)) throw new Error(`La cabecera cambió: ${JSON.stringify(cabecera)}`);

const universidades = datos.map((f, i) => {
  if (f.length !== ENCABEZADO.length) throw new Error(`Fila ${i + 1}: tiene ${f.length} columnas`);
  const [nombre, fecha, , lugar, gestion] = f;
  const partes = lugar.split('/');
  if (partes.length !== 2) throw new Error(`Fila ${i + 1}: «${lugar}» no es departamento/provincia`);
  return { nombre, departamento: partes[0].trim(), provincia: partes[1].trim(), gestion, fecha_licenciamiento: fecha };
});

const csv = (v) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
const columnas = ['nombre', 'departamento', 'provincia', 'gestion', 'fecha_licenciamiento'];
writeFileSync(DESTINO, `${[columnas.join(','), ...universidades.map((u) => columnas.map((c) => csv(u[c])).join(','))].join('\n')}\n`);

// ---- Informe (nada se corrige) ----
const texto = decodificar(pagina.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&(?!#?\w+;)/g, '&amp;')
  .replace(/&(\w+);/g, (m, e) => (e in NOMBRADAS ? m : ' '))).replace(/\s+/g, ' ');
const declarado = Number(texto.match(/(\d+) universidades cuentan con licencia institucional vigente/)?.[1]);
const otras = tablas.filter((t) => t !== tabla).map((t) => filasDe(t).length - 1);
const repetidos = universidades.map((u) => u.nombre.toLowerCase()).filter((n, i, a) => a.indexOf(n) !== i);
const fuera = universidades.filter((u) => !NOMBRES_DE_DEPARTAMENTOS.includes(u.departamento));
const sinFilas = NOMBRES_DE_DEPARTAMENTOS.filter((d) => !universidades.some((u) => u.departamento === d));
console.log(`Escrito ${DESTINO}: ${universidades.length} universidades.`);
console.log(`La página dice: ${declarado}. Diferencia con las filas de universidades: ${declarado - universidades.length}. Filas de las otras tablas de la página: ${otras.join(', ') || 'ninguna'}.`);
console.log(`Nombres repetidos: ${repetidos.length ? repetidos.join(' | ') : 'ninguno'}`);
console.log(`Filas con un departamento que no es de los 25: ${fuera.length}`);
for (const u of fuera) console.log(`  - ${u.nombre}: departamento «${u.departamento}», provincia «${u.provincia}»`);
console.log(`Departamentos sin ninguna universidad: ${sinFilas.join(', ') || 'ninguno'}`);
