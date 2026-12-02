// Una etiqueta de interés solo se acepta si el estudiante la DIJO. El modelo traduce su texto libre a las etiquetas del catálogo,
// pero no puede añadir una que ella no mencionó (caso real P10: dijo "música, videos" y el modelo guardó "medios").
// Lo que no se acepta se DESCARTA: no pasa a interesesLibres (sería poner en su boca una palabra que no dijo). Lo que ella sí escribió
// se queda en interesesLibres tal como lo escribió.
// Módulo puro: no llama a nada, no guarda nada.
import { CURSOS } from './catalogo.js';
import { normalizarTexto } from './texto.js';

/**
 * Sinónimos OBVIOS: [lo que dice el estudiante, etiqueta del catálogo]. Lista fija y corta (máximo 20 pares), solo casos evidentes
 * (un sustantivo y su verbo). NO se añaden sustantivos que también suelen ser fortalezas ("organización", "liderazgo", "análisis")
 * ni cosas que solo se parecen ("música" o "videos" NO son "medios").
 * ⚠️ PENDIENTE de revisión por una persona del equipo.
 */
export const SINONIMOS_PENDIENTES_DE_REVISION = [
  ['dibujo', 'dibujar'],
  ['programación', 'programar'],
  ['lectura', 'leer'],
  ['cocina', 'cocinar'],
  ['diseñar', 'diseño'],
  ['enseñanza', 'enseñar'],
  ['investigación', 'investigar'],
  ['emprendimiento', 'emprender'],
  ['debate', 'debatir'],
  ['viaje', 'viajar'],
];

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CURSOS_NORMALIZADOS = CURSOS.map((c) => new RegExp(`(?<![a-z0-9])${escapar(normalizarTexto(c))}(?![a-z0-9])`, 'g'));

/** Palabras del texto, sin tildes ni mayúsculas. Los nombres de los cursos ("Ciencia y Tecnología B") se quitan: una nota no es un interés. */
function palabras(texto) {
  let t = normalizarTexto(texto ?? '');
  for (const curso of CURSOS_NORMALIZADOS) t = t.replace(curso, ' ');
  return t.split(/[^a-z0-9]+/).filter(Boolean);
}

/** Misma palabra, o singular/plural simple ("deporte"/"deportes", "red"/"redes"). */
const igual = (a, b) => a === b || a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a;

/** Posiciones [inicio, fin) donde la frase (palabras seguidas) aparece en las palabras del texto. */
function buscar(frase, texto) {
  const f = palabras(frase);
  const huecos = [];
  if (!f.length) return huecos;
  for (let i = 0; i + f.length <= texto.length; i++) {
    if (f.every((p, k) => igual(p, texto[i + k]))) huecos.push([i, i + f.length]);
  }
  return huecos;
}

/** ¿El texto del estudiante dice esta frase? ("los videojuegos" cuenta como "videojuegos"). */
export const textoAnclado = (frase, textoEstudiante) => buscar(frase, palabras(textoEstudiante)).length > 0;

/**
 * Etiquetas del catálogo que el texto dice (por su nombre o por un sinónimo de la lista), en el orden en que aparecen.
 * Si una etiqueta está DENTRO de otra más larga que también se dijo, no cuenta ("redes" dentro de "redes sociales";
 * "medios" dentro de "medio ambiente").
 */
export function etiquetasAncladas(textoEstudiante, etiquetas) {
  const texto = palabras(textoEstudiante);
  const frases = [...etiquetas.map((e) => [e, e]), ...SINONIMOS_PENDIENTES_DE_REVISION.filter(([, e]) => etiquetas.includes(e))];
  const halladas = [];
  for (const [frase, etiqueta] of frases) for (const [inicio, fin] of buscar(frase, texto)) halladas.push({ etiqueta, inicio, fin });
  const vigentes = halladas.filter((a) => !halladas.some((b) => b !== a && b.inicio <= a.inicio && a.fin <= b.fin && b.fin - b.inicio > a.fin - a.inicio));
  return [...new Set(vigentes.sort((a, b) => a.inicio - b.inicio).map((x) => x.etiqueta))];
}

/**
 * Aplica la regla a lo que devolvió el modelo. Una etiqueta NUEVA (que no estaba en `antes`) sin ancla en el texto del estudiante
 * se DESCARTA de `intereses` (no pasa a `interesesLibres`; las palabras que ella escribió ya están allí, como las escribió).
 * Lo que ya estaba guardado (por ejemplo, lo que la persona eligió en la pantalla "Esto entendí") no se vuelve a juzgar.
 * No modifica los perfiles que recibe.
 * @returns {{ perfil, descartadas: string[] }}
 */
export function anclarIntereses(perfilDelModelo, antes, textoEstudiante, etiquetas) {
  const permitidas = new Set(etiquetasAncladas(textoEstudiante, etiquetas));
  const yaGuardadas = new Set(antes?.intereses ?? []);
  const perfil = structuredClone(perfilDelModelo);
  const descartadas = [];
  perfil.intereses = perfil.intereses.filter((e) => {
    if (yaGuardadas.has(e) || permitidas.has(e)) return true;
    descartadas.push(e);
    return false;
  });
  return { perfil, descartadas };
}
