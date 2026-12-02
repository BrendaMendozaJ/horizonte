// Recorrido inicial y saludo de Lumi. El nombre o apodo y el año se quedan SOLO en la pantalla del estudiante:
// nunca viajan al servidor ni a la IA, no entran al historial que se envía y no se guardan en ningún lado (regla 5: sin datos reales de menores).
// Sirven únicamente para tratar a la persona por su nombre (saludo, título y hoja para casa).
import { esRespuestaVacia } from '../backend/dominio/respuestaVacia.js';
import { SALUDO_INICIAL } from '../backend/dominio/banco.js';

export const NOMBRE_GUIA = 'Lumi';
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

export const GRADOS = [
  { id: '4', texto: '4.° de secundaria', saludo: 'Estás en 4.° de secundaria: tienes tiempo para explorar con calma.' },
  { id: '5', texto: '5.° de secundaria', saludo: 'Estás en 5.° de secundaria: es un buen momento para mirar opciones con calma.' },
  { id: 'egresado', texto: 'Ya terminé el colegio', saludo: 'Ya terminaste el colegio: nunca es tarde para elegir con calma.' },
];

export const TIPOS_DE_ESTUDIO = ['Carrera universitaria', 'Programa técnico', 'Aún no lo sé'];

const minuscula = (t) => t.charAt(0).toLocaleLowerCase('es') + t.slice(1);

/**
 * El primer mensaje de Lumi en el chat (texto FIJO, escrito en el navegador): saluda por el nombre, recuerda lo que la persona ya marcó
 * y explica para qué es el chat, para invitarla a conversar.
 * @param actividades  textos de las tarjetas que eligió (p. ej. «Dibujar, pintar o inventar diseños»)
 */
export function saludoDeLumi({ nombre = null, grado = null, actividades = [] } = {}) {
  const partes = [`¡Hola${nombre ? `, ${nombre}` : ''}! Soy ${NOMBRE_GUIA}, tu guía hacia las estrellas ✨`];
  const g = GRADOS.find((x) => x.id === grado);
  if (g) partes.push(g.saludo);
  if (actividades.length) {
    const lista = actividades.slice(0, 2).map(minuscula);
    partes.push(`Ya me contaste que te gusta ${lista.join(' y ')}${actividades.length > 2 ? ', entre otras cosas' : ''}.`);
  }
  partes.push('Ahora quiero conocerte un poco más para ayudarte a elegir. Al final verás al menos 3 caminos, y tú decides.');
  return partes.join(' ');
}

/** El saludo fijo del servidor («¡Hola! Soy Horizonte. Te voy a hacer…») ya lo dijo Lumi: en pantalla se deja solo la pregunta. */
export function sinSaludoDelServidor(texto) {
  if (texto !== SALUDO_INICIAL) return texto;
  const i = texto.indexOf('Para empezar: ');
  return i < 0 ? texto : `Para empezar, ${texto.slice(i + 'Para empezar: '.length)}`;
}
