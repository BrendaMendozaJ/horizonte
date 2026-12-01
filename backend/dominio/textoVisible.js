// Filtro de TODO texto escrito por el modelo que pueda llegar a la pantalla (preguntas, sugerencias, porqué, texto libre del perfil).
// Caso real (P03, 1 de dic): el modelo escribió una llamada a herramienta COMO TEXTO ("<functions.pedir_confirmacion>{}…") y la app la mostró
// como pregunta. Un texto así NUNCA se muestra. Módulo puro: devuelve el CÓDIGO del motivo (nunca el texto) o null si se puede mostrar.

/** Todas las herramientas del agente. Una prueba comprueba que no falte ninguna. */
export const HERRAMIENTAS = ['guardar_perfil', 'pedir_confirmacion', 'senalar_riesgo', 'tema_de_la_pregunta', 'buscar_carreras', 'ver_carrera', 'presentar_rutas'];

const MARCA_DE_HERRAMIENTA = /functions?\b|function_call|tool_?(?:use|result|call)s?\b|\btools?\b|to=|\|channel\||commentary\s+to/i;
const PARECE_JSON = /^\s*[{[]|[}\]]\s*$|\{\s*\}|"[^"\n]{1,40}"\s*:/;

/** @returns {string|null} código del motivo por el que NO se puede mostrar, o null. */
export function motivoDeTextoNoMostrable(texto) {
  if (typeof texto !== 'string') return 'no_es_texto';
  const t = texto.trim();
  if (!t) return 'vacio';
  if (/[<>]/.test(t)) return 'marca_de_etiqueta'; // <functions…>, <b>, <|channel|>…
  if (MARCA_DE_HERRAMIENTA.test(t)) return 'marca_de_herramienta';
  const bajo = t.toLowerCase();
  if (HERRAMIENTAS.some((h) => bajo.includes(h))) return 'nombre_de_herramienta';
  if (PARECE_JSON.test(t)) return 'parece_json';
  return null;
}

/**
 * Marcas de una LLAMADA A HERRAMIENTA escrita como texto (functions, tool_use, nombres de herramienta, canales). No mira "<", ">" ni llaves.
 * Se usa en el texto libre del perfil: ahí el modelo guarda palabras del ESTUDIANTE, que pueden traer "<" o "{" (por ejemplo `<img src=x onerror=alert(1)>`)
 * y se muestran como texto, sin interpretarse. Rechazarlas daba un error 502 por un mensaje inocente.
 */
export function motivoDeMarcaDeHerramienta(texto) {
  if (typeof texto !== 'string') return null;
  if (MARCA_DE_HERRAMIENTA.test(texto)) return 'marca_de_herramienta';
  const bajo = texto.toLowerCase();
  return HERRAMIENTAS.some((h) => bajo.includes(h)) ? 'nombre_de_herramienta' : null;
}

/** Texto libre de un perfil (lo que se muestra en "Esto entendí" y en la hoja): ¿alguno trae una llamada a herramienta escrita como texto? */
export function hayTextoNoMostrableEnPerfil(perfil) {
  if (!perfil || typeof perfil !== 'object') return false;
  const listas = ['interesesLibres', 'fortalezas'].flatMap((c) => (Array.isArray(perfil[c]) ? perfil[c] : []));
  return [...listas, perfil.preferencia, perfil.preocupacion].some((t) => motivoDeMarcaDeHerramienta(t) !== null);
}
