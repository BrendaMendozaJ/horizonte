// BANCO FIJO DE PREGUNTAS. El modelo solo elige el TEMA; el texto lo pone el código desde aquí.
// Reglas del banco: sin preguntas cerradas que sugieran una opción (salvo el tipo de estudio, que ofrece SOLO los dos tipos del catálogo:
// "carrera universitaria" y "programa técnico"), sin nombrar instituciones ni tipos que no estén en el catálogo, y nunca repetir una pregunta ya hecha.
// ⚠️ BORRADOR: los textos los escribió Claude y están PENDIENTES de revisión por una persona del equipo (no están marcados como revisados).
// Módulo puro (sin Node): lo pueden usar el servidor y el navegador.
import { esRespuestaVacia } from './respuestaVacia.js';
import { normalizarTexto } from './texto.js';

/** Saludo inicial: texto FIJO (variante 0 del tema "intereses"). */
export const SALUDO_INICIAL =
  '¡Hola! Soy Horizonte. Te voy a hacer unas preguntas para conocerte. Para empezar: ¿qué actividades disfrutas o harías aunque nadie te las pida?';

// Ideas para quien todavía no sabe qué contar. Todas son etiquetas reales del catálogo (lo vigila una prueba).
export const SUGERENCIAS_BASE = ['tecnología', 'dibujar', 'ayudar a personas', 'negocios', 'medio ambiente', 'máquinas'];

// Fichas que se ofrecen en "Esto entendí" cuando casi no hay datos: 12 etiquetas reales del catálogo que cubren las 8 áreas (solo una es exclusiva de
// Tecnología), para no inclinar a nadie hacia un área. El orden mezcla las áreas. Lo vigila una prueba (tests/fichas.test.jsx).
// ⚠️ La selección es PROPUESTA de Claude, pendiente de revisión por una persona del equipo.
export const FICHAS_SUGERIDAS = ['dibujar', 'ayudar a personas', 'máquinas', 'cocinar', 'deporte', 'contar historias', 'negocios', 'medio ambiente', 'tecnología', 'viajar', 'enseñar', 'autos'];

const NO_SE = 'No lo sé aún';

/** tema → { variantes: textos en el orden en que se usan, sugerencias: botones de respuesta rápida }. */
export const BANCO = {
  intereses: {
    variantes: [SALUDO_INICIAL, 'Cuéntame una cosa que disfrutes hacer, aunque sea pequeña.', '¿Hay alguna materia del colegio que te guste más que otras?'],
    sugerencias: SUGERENCIAS_BASE,
  },
  cursos: { variantes: ['¿En qué cursos del colegio te va mejor? Si quieres, cuéntame tu nota (AD, A, B o C).'], sugerencias: [NO_SE] },
  fortalezas: { variantes: ['¿Qué cosas sientes que se te dan bien, aunque sean pequeñas?'], sugerencias: [NO_SE] },
  presupuesto: { variantes: ['Más o menos, ¿cuánto podrían pagar al mes por tus estudios? Es opcional: solo sirve para mostrarte costos con más claridad.'], sugerencias: [NO_SE, 'Prefiero no decirlo'] },
  preferencia: {
    variantes: ['¿Te imaginas una carrera universitaria, un programa técnico, o todavía no lo sabes?'],
    sugerencias: ['Carrera universitaria', 'Programa técnico', 'Todavía no lo sé'],
  },
  preocupacion: { variantes: ['¿Qué es lo que más te preocupa al elegir?'], sugerencias: [NO_SE] },
};

/** Los temas entre los que el modelo puede elegir. */
export const TEMAS_PREGUNTA = Object.keys(BANCO);

/** Si el modelo no propone un tema (o no sirve), se prueba en este orden: primero lo que falta para que el perfil baste. */
export const ORDEN_DE_TEMAS = ['intereses', 'presupuesto', 'cursos', 'preferencia', 'preocupacion', 'fortalezas'];

/** Todos los textos del banco (para comprobar que nadie los cambia sin querer y que ninguno repite a otro). */
export const TEXTOS_DEL_BANCO = Object.values(BANCO).flatMap((t) => t.variantes);

const igual = (a, b) => normalizarTexto(a) === normalizarTexto(b);
const mensajesDelAsistente = (mensajes) => (Array.isArray(mensajes) ? mensajes : []).filter((m) => m?.rol === 'asistente' && typeof m.texto === 'string');

/** ¿Ya se mostró exactamente este texto? */
export const textoYaPreguntado = (texto, mensajes) => mensajesDelAsistente(mensajes).some((m) => igual(m.texto, texto));

/** ¿El perfil ya trae lo que preguntaría este tema? Entonces no hace falta preguntarlo. */
export function temaCubierto(tema, perfil) {
  const lleno = (t) => typeof t === 'string' && t.trim() !== '';
  switch (tema) {
    case 'intereses':
      // Dos etiquetas del catálogo, o cualquier interés escrito con sus palabras: ya contó algo, no se le repregunta.
      return (perfil?.intereses?.length ?? 0) >= 2 || (perfil?.interesesLibres ?? []).some(lleno);
    case 'cursos':
      return Object.keys(perfil?.notas ?? {}).length > 0;
    case 'fortalezas':
      return (perfil?.fortalezas?.length ?? 0) > 0;
    case 'presupuesto':
      return typeof perfil?.presupuesto === 'number';
    case 'preferencia':
      return lleno(perfil?.preferencia);
    case 'preocupacion':
      return lleno(perfil?.preocupacion);
    default:
      return false;
  }
}

/**
 * ¿La persona ya respondió una pregunta de intereses (con contenido)? El saludo SIEMPRE es una pregunta de intereses, así que su primera
 * respuesta con contenido ya cuenta; también cualquier respuesta con contenido justo después de otra pregunta de intereses.
 * "no sé", "—" o un mensaje vacío NO cuentan: ahí la pregunta sigue disponible (por ejemplo, para el botón "Contarme más").
 */
export function interesesYaRespondidos(mensajes) {
  const todos = Array.isArray(mensajes) ? mensajes : [];
  const conContenido = (m) => m?.rol === 'estudiante' && typeof m.texto === 'string' && !esRespuestaVacia(m.texto);
  const primero = todos.find((m) => m?.rol === 'estudiante');
  if (primero && conContenido(primero)) return true;
  return todos.some((m, i) => m?.rol === 'asistente' && m.tema === 'intereses' && conContenido(todos.slice(i + 1).find((x) => x?.rol === 'estudiante')));
}

/**
 * Elige la próxima pregunta del banco, o null si no hay ninguna que se pueda hacer.
 * @param temaSugerido      lo que propone el modelo (se prueba primero); si no sirve, se sigue el orden de ORDEN_DE_TEMAS
 * @param puedeSeguimiento  false si ya no cabe otra pregunta de seguimiento (tope de 2, o acaba de decir "no lo sé")
 * Una pregunta es de seguimiento si su tema ya se había preguntado (otra variante del mismo tema).
 * Nunca devuelve un texto ya mostrado ni un tema que el perfil ya cubre.
 */
export function elegirPregunta({ mensajes, perfil, temaSugerido, puedeSeguimiento }) {
  const asistente = mensajesDelAsistente(mensajes);
  const candidatos = [...new Set([...(TEMAS_PREGUNTA.includes(temaSugerido) ? [temaSugerido] : []), ...ORDEN_DE_TEMAS])];
  for (const tema of candidatos) {
    if (temaCubierto(tema, perfil)) continue;
    if (tema === 'intereses' && interesesYaRespondidos(mensajes)) continue; // ya contestó una pregunta de intereses: no se repite
    const { variantes, sugerencias } = BANCO[tema];
    // El saludo SIEMPRE ya se mostró (el servidor lo manda al empezar): aunque el cliente lo quite del historial, no se repite.
    const i = variantes.findIndex((v) => v !== SALUDO_INICIAL && !textoYaPreguntado(v, mensajes));
    if (i < 0) continue;
    const preguntadoAntes = i > 0 || asistente.some((m) => m.tema === tema);
    if (preguntadoAntes && !puedeSeguimiento) continue;
    return { tema, texto: variantes[i], sugerencias, esSeguimiento: preguntadoAntes };
  }
  return null;
}
