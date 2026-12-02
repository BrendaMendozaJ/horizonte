// «Acuse»: la reacción corta de Lumi a lo que dijo el estudiante, ANTES de la siguiente pregunta del banco fijo.
// La escribe el modelo (1–2 frases), pero el CÓDIGO decide si se muestra: si rompe una regla, se cambia por una frase fija o no se muestra nada.
// Así el chat responde a lo que la persona dijo («¿eso importa?») en vez de seguir un guion, sin abrir la puerta a datos inventados.
// Módulo puro (sin Node): lo usan el servidor y las pruebas.
import { detectarDatosPersonales } from './privacidad.js';
import { esFueraDeTema } from './fueraDeTema.js';
import { esRespuestaVacia } from './respuestaVacia.js';
import { normalizarTexto } from './texto.js';

export const MAX_ACUSE = 260;

// Nada de cifras (sueldos, porcentajes, fechas), decisiones por la persona, ni temas que no están en los datos (regla 1, 2 y 4).
const PROHIBIDO = [
  /\d/,
  /[¿?]/, // el acuse no pregunta: la pregunta la pone el banco fijo
  /\bdeberias\b|\bdebes\b|\btienes que\b|\bte recomiendo (estudiar|elegir)\b|\bla mejor (carrera|opcion)\b/,
  /\bsueldo|\bsalario|\bganar(as|ias)?\b|\bdemanda\b|\bempleabilidad\b|\bbeca|\badmision|\bsede\b|\bvacante/,
  /\buniversidad (de|del|nacional|catolica|san|cesar|peruana)\b|\bsenati\b|\btecsup\b|\bupc\b|\bpucp\b|\buni\b/,
  /<|>|\{|\}|\[|\]|https?:|www\.|tool|herramienta|guardar_perfil|tema_de_la_pregunta/,
];

/** Devuelve el acuse limpio si se puede mostrar, o null. */
export function validarAcuse(texto) {
  if (typeof texto !== 'string') return null;
  // Lenguaje neutro: no se supone si es chico o chica (el modelo a veces escribe «cómodo»).
  const t = texto.replace(/\s+/g, ' ').trim().replace(/(?<!\p{L})c[oó]mod[oa]s?(?!\p{L})/giu, 'a gusto');
  if (t.length < 4 || t.length > MAX_ACUSE) return null;
  const n = normalizarTexto(t);
  if (PROHIBIDO.some((re) => re.test(n) || re.test(t))) return null;
  if (detectarDatosPersonales(t).length || esFueraDeTema(t)) return null;
  return t;
}

// Frases FIJAS de respaldo (cuando el modelo no escribe acuse o lo que escribe no pasa): solo para respuestas donde callar se siente frío.
// ⚠️ Propuesta de Claude, pendiente de revisión por una persona del equipo.
export const ACUSE_NO_SE = 'Está bien no saberlo todavía: para eso estamos conversando.';
export const ACUSE_DUDA = 'Buena pregunta. Te respondo lo que puedo: nada de lo que contestes aquí decide por ti, solo me ayuda a mostrarte caminos que encajen contigo.';

/** El acuse que se muestra: el del modelo si pasa las reglas; si no, uno fijo según la última respuesta (o ninguno). */
export function elegirAcuse({ propuesto, ultimoDelEstudiante }) {
  const valido = validarAcuse(propuesto);
  if (valido) return { texto: valido, origen: 'ia' };
  const u = typeof ultimoDelEstudiante === 'string' ? ultimoDelEstudiante : '';
  if (/[¿?]/.test(u)) return { texto: ACUSE_DUDA, origen: 'fijo' };
  if (u && esRespuestaVacia(u)) return { texto: ACUSE_NO_SE, origen: 'fijo' };
  return null;
}
