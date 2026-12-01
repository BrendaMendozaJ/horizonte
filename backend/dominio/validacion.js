// Validación de todo lo que llega de fuera (navegador o modelo). Nada se da por bueno sin pasar por aquí.
// Cada función devuelve { ok:true, valor } o { ok:false, errores:[texto claro en español] }.
import { CURSOS, etiquetaCanonica } from './catalogo.js';
import { nombresDeTipos, detectarDatosPersonales } from './privacidad.js';
import { normalizarTexto } from './texto.js';

export const LIMITES = {
  mensajeCaracteres: 1000,
  mensajes: 20,
  itemCaracteres: 60, // una fortaleza o un interés libre
  items: 10,
  interesesEtiqueta: 15,
  textoLibreCaracteres: 200, // preferencia y preocupación
  presupuestoMaximo: 100000,
  textoIACaracteres: 600, // porque, ojo y siguientePaso
  preguntaCasaCaracteres: 300,
  preguntasCasa: 5,
  rutasMinimo: 3,
};

const NOTAS = ['AD', 'A', 'B', 'C'];
const ROLES = ['estudiante', 'asistente'];

const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const resultado = (errores, valor) => (errores.length ? { ok: false, errores } : { ok: true, valor });

export function perfilVacio() {
  return {
    intereses: [],
    interesesLibres: [],
    fortalezas: [],
    notas: {},
    presupuesto: null,
    preferencia: null,
    preocupacion: null,
    confirmado: false,
  };
}

/** Historial del chat. Solo se aceptan { rol, texto } de estudiante o asistente; lo demás se descarta o se rechaza. */
export function validarMensajes(mensajes) {
  if (!Array.isArray(mensajes)) return { ok: false, errores: ['Los mensajes deben ser una lista.'] };
  if (mensajes.length > LIMITES.mensajes) {
    return { ok: false, errores: [`Hay demasiados mensajes (máximo ${LIMITES.mensajes}).`] };
  }
  const errores = [];
  const valor = [];
  mensajes.forEach((m, i) => {
    if (!esObjeto(m)) return errores.push(`El mensaje ${i + 1} no tiene el formato esperado.`);
    if (!ROLES.includes(m.rol)) return errores.push(`El mensaje ${i + 1} tiene un rol que no se acepta.`);
    if (typeof m.texto !== 'string') return errores.push(`El mensaje ${i + 1} no es texto.`);
    const texto = m.texto.trim();
    if (!texto) return errores.push(`El mensaje ${i + 1} está vacío.`);
    if (texto.length > LIMITES.mensajeCaracteres) {
      return errores.push(`El mensaje ${i + 1} es muy largo (máximo ${LIMITES.mensajeCaracteres} caracteres).`);
    }
    valor.push({ rol: m.rol, texto });
  });
  if (!errores.length && valor.length && valor[valor.length - 1].rol !== 'estudiante') {
    errores.push('El último mensaje debe ser del estudiante.');
  }
  return resultado(errores, valor);
}

function listaDeTextos(entrada, nombre, errores, { max = LIMITES.items, largo = LIMITES.itemCaracteres } = {}) {
  if (entrada === undefined) return [];
  if (!Array.isArray(entrada)) {
    errores.push(`${nombre} debe ser una lista.`);
    return [];
  }
  if (entrada.length > max) errores.push(`${nombre} tiene demasiados elementos (máximo ${max}).`);
  const salida = [];
  for (const item of entrada) {
    if (typeof item !== 'string') {
      errores.push(`${nombre} solo admite texto.`);
      continue;
    }
    const t = item.trim();
    if (!t) continue;
    if (t.length > largo) errores.push(`Un elemento de ${nombre} es muy largo (máximo ${largo} caracteres).`);
    else if (!salida.includes(t)) salida.push(t);
  }
  return salida;
}

function textoOpcional(entrada, nombre, errores) {
  if (entrada === undefined || entrada === null) return null;
  if (typeof entrada !== 'string') {
    errores.push(`${nombre} debe ser texto.`);
    return null;
  }
  const t = entrada.trim();
  if (t.length > LIMITES.textoLibreCaracteres) {
    errores.push(`${nombre} es muy largo (máximo ${LIMITES.textoLibreCaracteres} caracteres).`);
    return null;
  }
  return t || null;
}

/** Perfil que llega del navegador (no confiable). Lo que falta se completa; lo que sobra se descarta. */
export function validarPerfil(perfil, catalogo) {
  if (!esObjeto(perfil)) return { ok: false, errores: ['El perfil no tiene el formato esperado.'] };
  const errores = [];
  const valor = perfilVacio();

  // intereses: solo etiquetas oficiales del CSV
  if (perfil.intereses !== undefined) {
    if (!Array.isArray(perfil.intereses)) errores.push('intereses debe ser una lista.');
    else {
      if (perfil.intereses.length > LIMITES.interesesEtiqueta) errores.push('intereses tiene demasiados elementos.');
      for (const x of perfil.intereses) {
        const etiqueta = etiquetaCanonica(catalogo, x);
        if (!etiqueta) errores.push(`«${String(x).slice(0, 40)}» no es una etiqueta del catálogo (lo que no tiene etiqueta va en interesesLibres).`);
        else if (!valor.intereses.includes(etiqueta)) valor.intereses.push(etiqueta);
      }
    }
  }
  valor.interesesLibres = listaDeTextos(perfil.interesesLibres, 'interesesLibres', errores);
  valor.fortalezas = listaDeTextos(perfil.fortalezas, 'fortalezas', errores);

  // notas: cursos conocidos y AD/A/B/C
  if (perfil.notas !== undefined) {
    if (!esObjeto(perfil.notas)) errores.push('notas debe ser un objeto curso → nota.');
    else {
      for (const [curso, nota] of Object.entries(perfil.notas)) {
        const oficial = CURSOS.find((c) => normalizarTexto(c) === normalizarTexto(curso));
        const letra = typeof nota === 'string' ? nota.trim().toUpperCase() : '';
        if (!oficial) errores.push(`«${curso.slice(0, 40)}» no es un curso conocido.`);
        else if (!NOTAS.includes(letra)) errores.push(`La nota de ${oficial} debe ser AD, A, B o C.`);
        else valor.notas[oficial] = letra;
      }
    }
  }

  if (perfil.presupuesto !== undefined && perfil.presupuesto !== null) {
    const p = perfil.presupuesto;
    if (typeof p !== 'number' || !Number.isFinite(p) || p < 0 || p > LIMITES.presupuestoMaximo) {
      errores.push(`El presupuesto debe ser un número entre 0 y ${LIMITES.presupuestoMaximo}.`);
    } else valor.presupuesto = p;
  }

  valor.preferencia = textoOpcional(perfil.preferencia, 'La preferencia', errores);
  valor.preocupacion = textoOpcional(perfil.preocupacion, 'La preocupación', errores);

  if (perfil.confirmado !== undefined) {
    if (typeof perfil.confirmado !== 'boolean') errores.push('confirmado debe ser verdadero o falso.');
    else valor.confirmado = perfil.confirmado;
  }
  return resultado(errores, valor);
}

function textoIA(valor, nombre, errores, max = LIMITES.textoIACaracteres) {
  if (typeof valor !== 'string' || !valor.trim()) {
    errores.push(`Falta el texto «${nombre}».`);
    return '';
  }
  const t = valor.trim();
  if (t.length > max) errores.push(`El texto «${nombre}» es muy largo (máximo ${max} caracteres).`);
  // Reglas de CLAUDE.md que el código sí puede vigilar: sin datos personales y sin porcentajes de "afinidad".
  const datos = detectarDatosPersonales(t);
  if (datos.length) errores.push(`El texto «${nombre}» contiene ${nombresDeTipos(datos)}: no incluyas datos personales.`);
  if (/\d\s*%|\bpor ciento\b/i.test(t)) errores.push(`El texto «${nombre}» usa un porcentaje: no uses porcentajes ni puntajes.`);
  return t;
}

/**
 * Herramienta presentar_rutas: 3 o más IDs distintos, del catálogo y entre las candidatas.
 * Solo se conservan los textos; cualquier otro campo (costos, sueldos…) se descarta.
 */
export function validarPresentarRutas(entrada, candidatas) {
  if (!esObjeto(entrada) || !Array.isArray(entrada.rutas)) {
    return { ok: false, errores: ['Se esperaba una lista «rutas».'] };
  }
  const errores = [];
  const permitidos = new Set(candidatas.map((c) => c.carrera.id));
  const vistos = new Set();
  const valor = [];
  if (entrada.rutas.length < LIMITES.rutasMinimo) {
    errores.push(`Se necesitan al menos ${LIMITES.rutasMinimo} rutas y llegaron ${entrada.rutas.length}.`);
  }
  entrada.rutas.forEach((r, i) => {
    if (!esObjeto(r) || typeof r.id !== 'string') return errores.push(`La ruta ${i + 1} no tiene un id válido.`);
    const id = r.id.trim();
    if (vistos.has(id)) return errores.push(`La ruta ${id} está repetida.`);
    vistos.add(id);
    if (!permitidos.has(id)) return errores.push(`La ruta ${id.slice(0, 20)} no está entre las candidatas.`);
    const preguntas = [];
    if (!Array.isArray(r.preguntasParaCasa) || r.preguntasParaCasa.length > LIMITES.preguntasCasa) {
      errores.push(`Las preguntas para casa de ${id} deben ser una lista de hasta ${LIMITES.preguntasCasa}.`);
    } else {
      for (const q of r.preguntasParaCasa) preguntas.push(textoIA(q, `pregunta para casa de ${id}`, errores, LIMITES.preguntaCasaCaracteres));
    }
    valor.push({
      id,
      porque: textoIA(r.porque, `porque de ${id}`, errores),
      ojo: textoIA(r.ojo, `ojo de ${id}`, errores),
      siguientePaso: textoIA(r.siguientePaso, `siguientePaso de ${id}`, errores),
      preguntasParaCasa: preguntas,
    });
  });
  return resultado(errores, valor);
}
