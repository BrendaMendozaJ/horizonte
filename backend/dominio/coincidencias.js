// Búsqueda de candidatas. No hay una nota única: para cada carrera se calculan intereses exactos,
// cursos relacionados con sus notas, estado de presupuesto y si cumple la preferencia.
// Las notas apoyan o advierten; el presupuesto informa. Ninguno de los dos excluye.
import { estadoPresupuesto } from './presupuesto.js';
import { normalizarTexto } from './texto.js';

export const MAXIMO_CANDIDATAS = 8;
export const MINIMO_CON_EVIDENCIA = 3; // por debajo de esto se completa con opciones "para explorar"
export const OBJETIVO_CANDIDATAS = 5; // cuántas candidatas hay como mínimo cuando se completa

const VALOR_NOTA = { AD: 4, A: 3, B: 2, C: 1 };
const NOTA_NEUTRA = 2.5; // una carrera sin notas conocidas no sube ni baja

/** Tipo de institución que menciona el estudiante, o null si no dice uno solo con claridad. */
export function tipoPreferido(preferencia) {
  if (typeof preferencia !== 'string') return null;
  const t = normalizarTexto(preferencia);
  const tecnico = /\btecnic[oa]s?\b/.test(t); // "corta" sola no significa técnico
  const universidad = /\b(universidad(es)?|universitari[oa]s?)\b/.test(t);
  if (tecnico === universidad) return null; // ninguno, o ambos: no se decide por él
  return tecnico ? 'Programa técnico' : 'Carrera universitaria';
}

const notaDe = (perfil, curso) => {
  const n = perfil.notas && Object.hasOwn(perfil.notas, curso) ? perfil.notas[curso] : null;
  return n in VALOR_NOTA ? n : null;
};

/** Evalúa UNA carrera contra el perfil. La usan la búsqueda y las pruebas. */
export function evaluarCarrera(_catalogo, perfil, carrera) {
  const interesesCoinciden = carrera.intereses.filter((i) => perfil.intereses.includes(i));
  const tipo = tipoPreferido(perfil.preferencia);
  return {
    carrera,
    evidencia: {
      interesesCoinciden,
      cursosRelacionados: carrera.cursos.map((curso) => ({ curso, nota: notaDe(perfil, curso) })),
      nivel: interesesCoinciden.length > 0 ? 'con evidencia' : 'para explorar',
    },
    presupuesto: estadoPresupuesto(carrera, perfil.presupuesto ?? null),
    cumplePreferencia: tipo ? carrera.tipo === tipo : null,
    motivoExplorar: null,
  };
}

function promedioNotas(candidata) {
  const valores = candidata.evidencia.cursosRelacionados.filter((c) => c.nota).map((c) => VALOR_NOTA[c.nota]);
  return valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : NOTA_NEUTRA;
}

const cuantasFuertes = (candidata) =>
  candidata.evidencia.cursosRelacionados.filter((c) => c.nota === 'AD' || c.nota === 'A').length;

// Orden: intereses coincidentes → preferencia → notas de cursos relacionados → ID (solo para que sea estable).
// El orden NO es un ranking: no se expone ningún puntaje ni posición.
function compararConEvidencia(a, b) {
  return (
    b.evidencia.interesesCoinciden.length - a.evidencia.interesesCoinciden.length ||
    Number(b.cumplePreferencia === true) - Number(a.cumplePreferencia === true) ||
    promedioNotas(b) - promedioNotas(a) ||
    a.carrera.id.localeCompare(b.carrera.id)
  );
}

/**
 * Devuelve hasta 8 candidatas:
 *   - primero las que tienen al menos un interés exacto ("con evidencia");
 *   - si hay menos de 3, se completan con opciones "para explorar" por cursos fuertes o por área.
 * `evidenciaSuficiente` es true si hay al menos una candidata con evidencia.
 */
export function buscarCandidatas(catalogo, perfil) {
  const todas = catalogo.carreras.map((c) => evaluarCarrera(catalogo, perfil, c));
  const conEvidencia = todas
    .filter((c) => c.evidencia.nivel === 'con evidencia')
    .sort(compararConEvidencia)
    .slice(0, MAXIMO_CANDIDATAS);
  let candidatas = conEvidencia;

  if (conEvidencia.length < MINIMO_CON_EVIDENCIA) {
    const areas = new Set(conEvidencia.map((c) => c.carrera.area));
    const completar = todas
      .filter((c) => c.evidencia.nivel === 'para explorar')
      .map((c) => ({ c, fuertes: cuantasFuertes(c), mismaArea: areas.has(c.carrera.area) }))
      .filter((x) => x.fuertes > 0 || x.mismaArea)
      .sort(
        (a, b) =>
          b.fuertes - a.fuertes ||
          Number(b.mismaArea) - Number(a.mismaArea) ||
          Number(b.c.cumplePreferencia === true) - Number(a.c.cumplePreferencia === true) ||
          a.c.carrera.id.localeCompare(b.c.carrera.id),
      )
      .slice(0, OBJETIVO_CANDIDATAS - conEvidencia.length)
      .map((x) => ({ ...x.c, motivoExplorar: x.fuertes > 0 ? 'cursos' : 'area' }));
    candidatas = [...conEvidencia, ...completar];
  }
  return { candidatas, evidenciaSuficiente: conEvidencia.length > 0 };
}
