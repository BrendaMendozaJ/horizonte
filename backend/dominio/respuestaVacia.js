// ¿Esto es una "no respuesta"? ("", "—", "no sé", "no lo sé aún", "prefiero no decirlo"…). Módulo puro.
// Regla de datos de Horizonte: una respuesta vacía NUNCA sobrescribe un dato ya guardado; solo una respuesta con contenido lo reemplaza o lo amplía.
// OJO: "no sé si me alcanzará la plata" SÍ tiene contenido (es una preocupación): solo se consideran vacías las frases completas de la lista.

const FRASES = new Set([
  'n a', 'na', 'null', 'undefined', 'nulo', 'vacio', 'sin respuesta', 'no aplica', 'ni idea', 'no tengo idea',
  'prefiero no decirlo', 'prefiero no responder', 'prefiero no contestar', 'no quiero decirlo', 'no quiero responder',
]);
// "no sé / no se / no lo sé / no sabe / no lo sabe", con "aún | todavía | por ahora | por el momento" antes o después.
// Va de 1.ª persona (el estudiante) y de 3.ª (la familia o el resumen: "todavía no sabe"). Solo la frase COMPLETA cuenta.
const TIEMPO = '(?:aun|todavia|por ahora|por el momento)';
const SOLO_TODAVIA_NO = /^(?:aun|todavia) no$/; // "todavía no" a secas
const NO_SABER = new RegExp(`^(?:${TIEMPO} )?no (?:lo )?(?:se|sabe)(?: ${TIEMPO})?$`);

const limpiar = (t) =>
  t
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[¡!¿?.,;:()"'«»/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** true si no hay respuesta con contenido: null, undefined, texto vacío, solo guiones o puntos, o una frase como "no lo sé aún". */
export function esRespuestaVacia(valor) {
  if (valor === null || valor === undefined) return true;
  if (typeof valor === 'number') return !Number.isFinite(valor); // 0 es un valor válido (presupuesto 0)
  if (typeof valor !== 'string') return false;
  const t = limpiar(valor);
  if (!t || /^[-–—_*\s]+$/.test(t)) return true;
  return FRASES.has(t) || NO_SABER.test(t) || SOLO_TODAVIA_NO.test(t);
}
