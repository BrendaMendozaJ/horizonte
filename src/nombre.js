// «¿Cómo quieres que te diga?»: el nombre o apodo se queda SOLO en la pantalla del estudiante.
// Nunca viaja al servidor ni a la IA, no entra al historial que se envía y no se guarda en ningún lado (regla 5: sin datos reales de menores).
// Sirve únicamente para tratar a la persona por su nombre (saludo, título y hoja para casa).
import { esRespuestaVacia } from '../backend/dominio/respuestaVacia.js';

export const PREGUNTA_NOMBRE = '¡Hola! Soy Lucero, de Horizonte. Antes de empezar: ¿cómo quieres que te diga? Puede ser un apodo.';
export const SUGERENCIAS_NOMBRE = ['Prefiero no decirlo'];
export const PLACEHOLDER_NOMBRE = 'Tu nombre o apodo';

const PREFIJOS = /^(hola[,!.\s]*)?(me llamo|me dicen|mi nombre es|dime|soy|llamame|llámame)\s+/i;

/** Limpia la respuesta: solo letras, hasta dos palabras y 24 caracteres. null si no quiere decirlo o no queda nada usable. */
export function limpiarNombre(texto) {
  const t = String(texto ?? '').trim();
  if (!t || esRespuestaVacia(t) || /prefiero no|no quiero|paso\b/i.test(t)) return null;
  const palabras = t.replace(PREFIJOS, '').match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'-]+/g) ?? [];
  const nombre = palabras.slice(0, 2).join(' ').slice(0, 24).trim();
  if (!nombre) return null;
  return nombre.charAt(0).toLocaleUpperCase('es') + nombre.slice(1);
}

/** El saludo del servidor dice «¡Hola! Soy Horizonte.»; como Lucero ya saludó al pedir el nombre, en pantalla se cambia ese inicio. */
export function saludoConNombre(texto, nombre) {
  const inicio = '¡Hola! Soy Horizonte. ';
  if (typeof texto !== 'string' || !texto.startsWith(inicio)) return texto;
  return (nombre ? `¡Un gusto, ${nombre}! ` : '¡Listo! ') + texto.slice(inicio.length);
}
