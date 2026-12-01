// Perfiles ficticios de data/perfiles.csv (P01–P10). Son los únicos "estudiantes" del proyecto (regla 5).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
import { CURSOS, etiquetaCanonica } from './catalogo.js';
import { esRespuestaVacia } from './respuestaVacia.js';
import { separarLista } from './texto.js';
import { perfilVacio } from './validacion.js';

const textoConDato = (valor) => {
  const t = String(valor ?? '').trim();
  return t && !esRespuestaVacia(t) ? t : null;
};

export const RUTA_PERFILES = fileURLToPath(new URL('../../data/perfiles.csv', import.meta.url));

/** Convierte una fila del CSV en un Perfil del contrato (sin confirmar). */
export function perfilDesdeFila(fila, catalogo) {
  const perfil = perfilVacio();
  for (const interes of separarLista(fila.intereses)) {
    const etiqueta = etiquetaCanonica(catalogo, interes);
    if (etiqueta) {
      if (!perfil.intereses.includes(etiqueta)) perfil.intereses.push(etiqueta);
    } else perfil.interesesLibres.push(interes);
  }
  perfil.fortalezas = separarLista(fila.fortalezas);
  for (const curso of CURSOS) {
    const nota = String(fila[`nota_${curso}`] ?? '').trim();
    if (nota) perfil.notas[curso] = nota;
  }
  const presupuesto = String(fila.presupuesto_mensual_soles ?? '').trim();
  perfil.presupuesto = presupuesto === '' ? null : Number(presupuesto);
  // "todavía no sabe", "—"… en el CSV significan "sin respuesta": el perfil queda en null, no con esa frase como si fuera un dato.
  perfil.preferencia = textoConDato(fila.preferencia);
  perfil.preocupacion = textoConDato(fila.preocupacion);
  return perfil;
}

/** [{ id, grado, ciudad, perfil }] para el botón "Usar un perfil de ejemplo". */
export function cargarPerfilesEjemplo(catalogo, { ruta = RUTA_PERFILES } = {}) {
  const filas = parse(readFileSync(ruta, 'utf8'), { columns: true, skip_empty_lines: true, bom: true });
  return filas.map((fila) => ({
    id: fila.id,
    grado: fila.grado,
    ciudad: fila.ciudad,
    perfil: perfilDesdeFila(fila, catalogo),
  }));
}
