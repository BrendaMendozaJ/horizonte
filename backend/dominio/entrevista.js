// Reglas de la entrevista que decide el CÓDIGO (no el prompt): temas, tope de preguntas y tope de preguntas de seguimiento.
// Módulo puro (sin Node): lo usan el servidor, el agente y el modelo simulado.

import { esRespuestaVacia } from './respuestaVacia.js';

export const TEXTO_CONFIRMAR = 'Esto entendí de lo que me contaste. Revisa cada parte y corrige lo que no sea cierto.';

/** Tema de cada pregunta que se muestra. "seguimiento" = repreguntar o ampliar algo ya preguntado. */
export const TEMAS = ['intereses', 'cursos', 'fortalezas', 'presupuesto', 'preferencia', 'preocupacion', 'seguimiento'];
export const esTemaValido = (t) => typeof t === 'string' && TEMAS.includes(t);

export const MAX_PREGUNTAS = 7; // nunca más de 7 preguntas en total
export const MAX_SEGUIMIENTOS = 2; // nunca más de 2 preguntas de seguimiento en toda la entrevista

/** ¿Este mensaje del asistente es una pregunta? (el aviso "Esto entendí" no lo es) */
export const esPregunta = (m) => m?.rol === 'asistente' && typeof m.texto === 'string' && m.texto !== TEXTO_CONFIRMAR;

/**
 * Cuenta las preguntas de seguimiento de lo que ya se mostró. Una pregunta cuenta como seguimiento si:
 *  - su tema es "seguimiento", o
 *  - repite un tema que ya se había preguntado, o
 *  - no trae tema o trae uno desconocido (ante la duda, cuenta: un modelo que no declara el tema no puede esquivar el tope).
 * @returns {{ seguimientos: number, vistos: Set<string> }}  `vistos` = temas base ya preguntados
 */
export function contarSeguimientos(mensajes) {
  const vistos = new Set();
  let seguimientos = 0;
  for (const m of Array.isArray(mensajes) ? mensajes : []) {
    if (!esPregunta(m)) continue;
    if (!esTemaValido(m.tema) || m.tema === 'seguimiento' || vistos.has(m.tema)) seguimientos++;
    else vistos.add(m.tema);
  }
  return { seguimientos, vistos };
}

/** ¿Esta pregunta nueva, con este tema, sería de seguimiento? */
export function seriaSeguimiento(tema, vistos) {
  return !esTemaValido(tema) || tema === 'seguimiento' || vistos.has(tema);
}

// ---------------------------------------------------------------------------------------------------------------
// Cuándo se deja de preguntar (lo decide el CÓDIGO, no el modelo ni el prompt)
// ---------------------------------------------------------------------------------------------------------------
/** Perfil suficiente: al menos 2 intereses que son etiquetas del catálogo y un presupuesto. Ahí no se pregunta nada más: se va a "Esto entendí". */
export const perfilSuficiente = (perfil) =>
  (perfil?.intereses?.length ?? 0) >= 2 && typeof perfil.presupuesto === 'number' && Number.isFinite(perfil.presupuesto);

/** Cuántas respuestas del estudiante son "no lo sé" y parecidas. */
export const contarVacias = (mensajes) => (Array.isArray(mensajes) ? mensajes : []).filter((m) => m?.rol === 'estudiante' && esRespuestaVacia(m.texto)).length;

/**
 * ¿Hay que pasar ya a "Esto entendí" en vez de hacer otra pregunta? Devuelve el código del motivo o null.
 *  - perfil_suficiente: ya hay lo necesario.
 *  - sin_respuestas: dos respuestas "no lo sé": no se insiste más.
 *  - tras_no_se: la última respuesta fue "no lo sé" y la pregunta que viene sería de seguimiento (tras un "no sé" solo cabe UNA pregunta más, y de un tema nuevo).
 * Además de estos motivos rigen los topes absolutos (7 preguntas, 2 seguimientos), que se aplican aparte.
 */
export function motivoParaConfirmar({ mensajes, perfil, seriaSeguimiento }) {
  if (perfilSuficiente(perfil)) return 'perfil_suficiente';
  if (contarVacias(mensajes) >= 2) return 'sin_respuestas';
  const ultimo = [...(mensajes ?? [])].reverse().find((m) => m?.rol === 'estudiante');
  if (ultimo && esRespuestaVacia(ultimo.texto) && seriaSeguimiento) return 'tras_no_se';
  return null;
}

