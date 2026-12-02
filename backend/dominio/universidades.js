// Universidades licenciadas por la Sunedu: lee data/universidades.csv (extraído de la página oficial; ver docs/FUENTES.md, 1.1).
// El código copia los datos TAL CUAL; no corrige departamentos ni completa nada. Solo ordena.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';

export const RUTA_UNIVERSIDADES = fileURLToPath(new URL('../../data/universidades.csv', import.meta.url));
export const FUENTE_UNIVERSIDADES = 'https://www.sunedu.gob.pe/lista-de-universidades-licenciadas/';
export const CORTE_UNIVERSIDADES = '25/08/2026'; // la fecha que dice la página

const COLUMNAS = ['nombre', 'departamento', 'provincia', 'gestion', 'fecha_licenciamiento'];

/** [{ nombre, departamento, provincia, gestion, fechaLicenciamiento }] ordenadas por departamento y nombre (localeCompare «es»). */
export function cargarUniversidades(ruta = RUTA_UNIVERSIDADES) {
  const filas = parse(readFileSync(ruta, 'utf8'), { columns: true, skip_empty_lines: true, bom: true, trim: true });
  if (!filas.length) throw new Error('universidades.csv: está vacío');
  const lista = filas.map((f, i) => {
    for (const c of COLUMNAS) if (!f[c]) throw new Error(`universidades.csv, fila ${i + 2}: falta «${c}»`);
    return { nombre: f.nombre, departamento: f.departamento, provincia: f.provincia, gestion: f.gestion, fechaLicenciamiento: f.fecha_licenciamiento };
  });
  const alfabetico = (a, b) => a.localeCompare(b, 'es');
  return lista.sort((a, b) => alfabetico(a.departamento, b.departamento) || alfabetico(a.nombre, b.nombre));
}
