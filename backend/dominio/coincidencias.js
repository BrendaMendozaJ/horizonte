// Búsqueda de candidatas. No hay una nota única: para cada carrera se calculan intereses exactos,
// cursos relacionados con sus notas, estado de presupuesto y si cumple la preferencia.
// Las notas apoyan o advierten; el presupuesto informa. Ninguno de los dos excluye.
import { estadoPresupuesto } from './presupuesto.js';
import { perfilSinDatos } from './sinDatos.js';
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

// ---------------------------------------------------------------------------------------------------------------
// SELECCIÓN DE LAS RUTAS QUE SE MUESTRAN (determinista, sin IA)
// ---------------------------------------------------------------------------------------------------------------
export const RUTAS_A_MOSTRAR = 3;

const RANGO_PRESUPUESTO = { entra: 0, 'algunas opciones': 1, supera: 2 }; // sin presupuesto (null): se trata como "algunas opciones" (todas iguales)
const rangoPresupuesto = (c) => RANGO_PRESUPUESTO[c.presupuesto] ?? 1;

/** La mejor de `restantes` según las reglas, dadas las ya elegidas. Orden de criterios: ver seleccionarRutas. */
function mejorCandidata(restantes, elegidas) {
  const tipos = new Set(elegidas.map((c) => c.carrera.tipo));
  return [...restantes].sort(
    (a, b) =>
      b.evidencia.interesesCoinciden.length - a.evidencia.interesesCoinciden.length || // 1. más coincidencias de intereses
      Number(b.cumplePreferencia === true) - Number(a.cumplePreferencia === true) || // 2. la que cumple lo que prefiere (como hasta ahora; ESPEC: la preferencia pesa)
      rangoPresupuesto(a) - rangoPresupuesto(b) || // 3. la que cabe en el presupuesto
      Number(tipos.has(a.carrera.tipo)) - Number(tipos.has(b.carrera.tipo)) || // 4. un tipo distinto de los ya elegidos
      promedioNotas(b) - promedioNotas(a) || // 5. notas de los cursos relacionados (apoyan, no excluyen)
      a.carrera.id.localeCompare(b.carrera.id), // 6. id
  )[0];
}

const cursosFuertes = (c) => c.evidencia.cursosRelacionados.filter((x) => x.nota === 'AD' || x.nota === 'A').length;

/**
 * Rutas "para explorar" cuando NO hay ninguna coincidencia de interés. Orden para cada lugar:
 *  1. carreras con cursos relacionados donde el estudiante tiene AD o A (más cursos fuertes primero);
 *  2. de la misma área que esas carreras;
 *  3. presupuesto: primero las que no superan (las que superan van al final y conservan su aviso);
 *  4. la que cumple la preferencia;
 *  5. un tipo (universitaria o técnico) distinto de los ya elegidos;
 *  6. id.
 * `motivoExplorar` es 'cursos' si salió de un curso fuerte; si no, null (la plantilla neutra no afirma nada que no se sepa).
 */
function elegirParaExplorar(todas, cuantas) {
  const areasFuertes = new Set(todas.filter((c) => cursosFuertes(c) > 0).map((c) => c.carrera.area));
  const restantes = todas.map((c) => ({ ...c, motivoExplorar: cursosFuertes(c) > 0 ? 'cursos' : null }));
  const elegidas = [];
  while (elegidas.length < cuantas && restantes.length) {
    const tipos = new Set(elegidas.map((c) => c.carrera.tipo));
    const [mejor] = [...restantes].sort(
      (a, b) =>
        Number(cursosFuertes(b) > 0) - Number(cursosFuertes(a) > 0) ||
        cursosFuertes(b) - cursosFuertes(a) ||
        Number(areasFuertes.has(b.carrera.area)) - Number(areasFuertes.has(a.carrera.area)) ||
        rangoPresupuesto(a) - rangoPresupuesto(b) ||
        Number(b.cumplePreferencia === true) - Number(a.cumplePreferencia === true) ||
        Number(tipos.has(a.carrera.tipo)) - Number(tipos.has(b.carrera.tipo)) ||
        a.carrera.id.localeCompare(b.carrera.id),
    );
    elegidas.push(mejor);
    restantes.splice(restantes.indexOf(mejor), 1);
  }
  return elegidas;
}


// ---------------------------------------------------------------------------------------------------------------
// PERFIL VACÍO (sin intereses, notas ni fortalezas): 3 ideas MUY DISTINTAS entre sí, de 3 áreas distintas. Determinista y sin tomar partido por un área.
// ---------------------------------------------------------------------------------------------------------------
const porNombre = (a, b) => a.localeCompare(b, 'es');

/** Parecido (0 a 1) entre dos áreas: intereses del catálogo que comparten / intereses distintos en total. */
function parecido(a, b) {
  let comunes = 0;
  for (const x of a) if (b.has(x)) comunes++;
  return a.size + b.size - comunes === 0 ? 0 : comunes / (a.size + b.size - comunes);
}

/** Todas las combinaciones de `k` elementos de `lista`, en orden. */
function combinaciones(lista, k, desde = 0, actual = []) {
  if (actual.length === k) return [[...actual]];
  const salida = [];
  for (let i = desde; i < lista.length; i++) salida.push(...combinaciones(lista, k, i + 1, [...actual, lista[i]]));
  return salida;
}

/**
 * Sin ningún dato no hay con qué ordenar: se muestran ideas de áreas muy distintas para que la persona vea la variedad del catálogo.
 *  1. Áreas: la combinación de 3 áreas que MENOS se parecen entre sí según los intereses del catálogo (se calcula con los datos; no se elige a mano).
 *     Empates: orden alfabético. No depende del orden del catálogo ni de ningún área en particular.
 *  2. Tipo: se reparte para que haya carrera universitaria y programa técnico si el catálogo lo permite (luego, el que cumple la preferencia, si la dijo).
 *  3. Dentro de cada área y tipo: la que no supera el presupuesto, la que cumple la preferencia y, al final, el id.
 * Se muestran en orden alfabético de área. Si hay menos de 3 áreas, se completa con otras carreras por id.
 */
function elegirVariedad(todas, cuantas) {
  const porArea = new Map();
  for (const c of todas) {
    const a = porArea.get(c.carrera.area) ?? { intereses: new Set(), candidatas: [] };
    c.carrera.intereses.forEach((i) => a.intereses.add(i));
    a.candidatas.push(c);
    porArea.set(c.carrera.area, a);
  }
  const areas = [...porArea.keys()].sort(porNombre);
  const k = Math.min(cuantas, areas.length);
  let elegidas = [];
  if (k > 0) {
    const distancia = (grupo) => {
      let suma = 0;
      let pares = 0;
      for (let i = 0; i < grupo.length; i++) for (let j = i + 1; j < grupo.length; j++, pares++) suma += 1 - parecido(porArea.get(grupo[i]).intereses, porArea.get(grupo[j]).intereses);
      return pares ? Math.round((suma / pares) * 1e9) : 0;
    };
    const [mejorGrupo] = combinaciones(areas, k).sort((x, y) => distancia(y) - distancia(x) || porNombre(x.join('|'), y.join('|')));
    const mejorDe = (area, tipo) =>
      porArea.get(area).candidatas
        .filter((c) => c.carrera.tipo === tipo)
        .sort((a, b) => rangoPresupuesto(a) - rangoPresupuesto(b) || Number(b.cumplePreferencia === true) - Number(a.cumplePreferencia === true) || porNombre(a.carrera.id, b.carrera.id))[0];
    const tiposDe = (area) => [...new Set(porArea.get(area).candidatas.map((c) => c.carrera.tipo))].sort(porNombre);
    const asignaciones = mejorGrupo.reduce((acc, area) => acc.flatMap((previa) => tiposDe(area).map((tipo) => [...previa, tipo])), [[]]);
    const puntaje = (tipos) => [new Set(tipos).size, tipos.filter((t, i) => mejorDe(mejorGrupo[i], t).cumplePreferencia === true).length];
    const [mejorAsignacion] = asignaciones.sort((x, y) => puntaje(y)[0] - puntaje(x)[0] || puntaje(y)[1] - puntaje(x)[1] || porNombre(x.join('|'), y.join('|')));
    elegidas = mejorGrupo.map((area, i) => ({ ...mejorDe(area, mejorAsignacion[i]), motivoExplorar: 'variedad' }));
  }
  if (elegidas.length < cuantas) {
    const usadas = new Set(elegidas.map((c) => c.carrera.id));
    const resto = todas.filter((c) => !usadas.has(c.carrera.id)).sort((a, b) => porNombre(a.carrera.id, b.carrera.id));
    for (const c of resto) if (elegidas.length < cuantas) elegidas.push({ ...c, motivoExplorar: 'variedad' });
  }
  return elegidas;
}

/**
 * Elige las 3 rutas que se muestran. La hace el CÓDIGO: la IA solo escribe el porqué de estas 3.
 *  1. Primero rutas con al menos una coincidencia de interés que NO superan el presupuesto.
 *  2. Una ruta que SUPERA el presupuesto solo entra si no hay otras con coincidencia para completar las 3; va al final y conserva su aviso.
 *  3. Si aún faltan, se completa con las "para explorar" que arma buscarCandidatas (sin coincidencia exacta).
 *  4. Si todavía faltan (poquísimas carreras con ese interés), con cualquier carrera restante, "para explorar" sin motivo. Nunca menos de 3 si hay alguna coincidencia.
 * Dentro de cada grupo, para cada lugar: más coincidencias → la que cumple la preferencia → la que cabe en el presupuesto → un tipo distinto
 * de los ya elegidos → notas de los cursos relacionados → id. El presupuesto informa y ordena empates, pero nunca oculta una ruta si no hay otra.
 * @returns {{ candidatas: object[], evidenciaSuficiente: boolean }}  `candidatas` = las rutas a mostrar (hasta 3), en el orden en que se muestran
 */
export function seleccionarRutas(catalogo, perfil, cuantas = RUTAS_A_MOSTRAR) {
  const todas = catalogo.carreras.map((c) => evaluarCarrera(catalogo, perfil, c));
  const conCoincidencia = todas.filter((c) => c.evidencia.interesesCoinciden.length > 0);
  // PERFIL VACÍO: no hay nada con qué ordenar. 3 ideas muy distintas, de áreas distintas (no el orden por id, que dejaría todo en Tecnología).
  if (perfilSinDatos(perfil)) return { candidatas: elegirVariedad(todas, cuantas), evidenciaSuficiente: false, sinCoincidencias: true, sinDatos: true };
  // NUNCA CERO RUTAS: sin ninguna coincidencia de interés se proponen 3 rutas "para explorar" a partir de lo que SÍ se sabe (los cursos fuertes). No se inventa un interés.
  if (conCoincidencia.length === 0) return { candidatas: elegirParaExplorar(todas, cuantas), evidenciaSuficiente: false, sinCoincidencias: true };
  const elegidas = [];
  const grupos = [conCoincidencia.filter((c) => c.presupuesto !== 'supera'), conCoincidencia.filter((c) => c.presupuesto === 'supera')];
  for (const grupo of grupos) {
    const restantes = [...grupo];
    while (elegidas.length < cuantas && restantes.length) {
      const mejor = mejorCandidata(restantes, elegidas);
      elegidas.push(mejor);
      restantes.splice(restantes.indexOf(mejor), 1);
    }
  }
  if (elegidas.length < cuantas && conCoincidencia.length > 0) {
    // Completar con las "para explorar" de buscarCandidatas (ya vienen ordenadas y con su motivo)
    const usadas = new Set(elegidas.map((c) => c.carrera.id));
    for (const c of buscarCandidatas(catalogo, perfil).candidatas) {
      if (elegidas.length >= cuantas) break;
      if (!usadas.has(c.carrera.id)) elegidas.push(c);
    }
  }
  if (elegidas.length < cuantas && conCoincidencia.length > 0) {
    // Último recurso: todavía faltan (por ejemplo, "atender personas" solo coincide con 2 carreras y su área no tiene más). Se completa con
    // cualquier carrera restante, marcada "para explorar" SIN motivo (la plantilla "todavía sabemos poco" ya cubre ese caso). Orden: la que cumple
    // la preferencia, luego las que no superan el presupuesto primero, luego notas de cursos relacionados e id. El presupuesto nunca oculta una ruta.
    const usadas = new Set(elegidas.map((c) => c.carrera.id));
    const resto = todas
      .filter((c) => !usadas.has(c.carrera.id))
      .sort(
        (a, b) =>
          Number(b.cumplePreferencia === true) - Number(a.cumplePreferencia === true) ||
          rangoPresupuesto(a) - rangoPresupuesto(b) ||
          promedioNotas(b) - promedioNotas(a) ||
          a.carrera.id.localeCompare(b.carrera.id),
      );
    elegidas.push(...resto.slice(0, cuantas - elegidas.length));
  }
  return { candidatas: elegidas, evidenciaSuficiente: true, sinCoincidencias: false };
}
