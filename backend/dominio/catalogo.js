// Catálogo de carreras: lee data/carreras.csv y lo deja en memoria.
// Es la ÚNICA fuente de nombre, tipo, duración, costo, requisitos y salidas (regla 1 de CLAUDE.md).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import { normalizarTexto, separarLista } from './texto.js';

export const RUTA_CARRERAS = fileURLToPath(new URL('../../data/carreras.csv', import.meta.url));

/** Los 7 cursos que aparecen en el CSV de carreras y en las notas de los perfiles. */
export const CURSOS = [
  'Matemática',
  'Comunicación',
  'Ciencia y Tecnología',
  'Ciencias Sociales',
  'Inglés',
  'Arte y Cultura',
  'Educación para el Trabajo',
];

const TIPOS = ['Carrera universitaria', 'Programa técnico'];

function numero(fila, columna) {
  const texto = String(fila[columna] ?? '').trim();
  const n = Number(texto);
  if (texto === '' || !Number.isFinite(n)) {
    throw new Error(`Catálogo: ${fila.id || '(sin id)'} tiene un valor no numérico en ${columna}`);
  }
  return n;
}

function texto(fila, columna) {
  const t = String(fila[columna] ?? '').trim();
  if (!t) throw new Error(`Catálogo: ${fila.id || '(sin id)'} no tiene ${columna}`);
  return t;
}

function carreraDesdeFila(fila) {
  const id = texto(fila, 'id');
  const carrera = {
    id,
    nombre: texto(fila, 'nombre'),
    tipo: texto(fila, 'tipo'),
    area: texto(fila, 'area'),
    duracionAnios: numero(fila, 'duracion_anios'),
    costoMin: numero(fila, 'pension_mensual_min_soles_ref'),
    costoMax: numero(fila, 'pension_mensual_max_soles_ref'),
    requisitos: separarLista(fila.requisitos),
    cursos: separarLista(fila.cursos_relacionados),
    intereses: separarLista(fila.intereses_afines),
    salidas: separarLista(fila.salidas_laborales),
  };
  if (carrera.costoMin > carrera.costoMax) throw new Error(`Catálogo: ${id} tiene costo mínimo mayor que el máximo`);
  if (!TIPOS.includes(carrera.tipo)) throw new Error(`Catálogo: ${id} tiene un tipo desconocido (${carrera.tipo})`);
  for (const curso of carrera.cursos) {
    if (!CURSOS.includes(curso)) throw new Error(`Catálogo: ${id} menciona un curso desconocido (${curso})`);
  }
  return carrera;
}

/**
 * Carga el catálogo. Sin argumentos lee data/carreras.csv; las pruebas pueden pasar `texto`.
 * Devuelve { carreras, etiquetas, porId }.
 */
export function cargarCatalogo({ ruta = RUTA_CARRERAS, texto: contenido } = {}) {
  const crudo = contenido ?? readFileSync(ruta, 'utf8');
  const filas = parse(crudo, { columns: true, skip_empty_lines: true, bom: true });
  const carreras = filas.map(carreraDesdeFila);
  const porId = new Map();
  for (const c of carreras) {
    if (porId.has(c.id)) throw new Error(`Catálogo: ID repetido (${c.id})`);
    porId.set(c.id, c);
  }
  const etiquetas = [...new Set(carreras.flatMap((c) => c.intereses))].sort((a, b) => a.localeCompare(b, 'es'));
  return { carreras, etiquetas, porId };
}

/** Los datos de catálogo de una Ruta, tal cual el contrato de ARQUITECTURA. */
export function hechosDeCarrera(carrera) {
  return {
    nombre: carrera.nombre,
    tipo: carrera.tipo,
    area: carrera.area,
    duracionAnios: carrera.duracionAnios,
    costoMin: carrera.costoMin,
    costoMax: carrera.costoMax,
    requisitos: [...carrera.requisitos],
    salidas: [...carrera.salidas],
  };
}

/** Devuelve la etiqueta oficial del CSV que corresponde a `valor`, o null si no es una etiqueta. */
export function etiquetaCanonica(catalogo, valor) {
  if (typeof valor !== 'string') return null;
  const buscado = normalizarTexto(valor);
  if (!buscado) return null;
  return catalogo.etiquetas.find((e) => normalizarTexto(e) === buscado) ?? null;
}
