// Modelo SIMULADO: solo para desarrollo y pruebas. No usa IA: sigue un guion fijo y es determinista.
// SOLO PRUEBA EL CABLEADO de la herramienta (pantallas, API, topes, informes). NO dice nada de la calidad de la IA: sus resultados no son los de un modelo real.
// Los textos que en el producto escribirá la IA salen de plantillas; la pantalla los rotula
// "Texto de prueba (sin IA)" para que nada parezca una respuesta real de un modelo.
//
// Interfaz de un modelo (la misma que tendrá modelo/bedrock.js en R3):
//   modelo.modo                                                   'simulado' | 'bedrock'
//   await modelo.conversar({ mensajes, perfil, catalogo })        → { accion:'pregunta'|'confirmar', texto, sugerencias?, perfil }
//   await modelo.presentarRutas({ perfil, candidatas, catalogo }) → { rutas:[{ id, porque }] }  (lo demás lo arma el código)
// El modelo propone; el código valida todo lo que devuelve (backend/api/manejadores.js).
import { CURSOS } from '../dominio/catalogo.js';
import { TEXTO_CONFIRMAR } from '../dominio/entrevista.js';
import { SALUDO_INICIAL, plantillaPorque } from '../dominio/explicaciones.js';
import { normalizarTexto } from '../dominio/texto.js';

const PREGUNTAS = {
  intereses: {
    texto: SALUDO_INICIAL,
    sugerencias: ['tecnología', 'dibujar', 'ayudar a personas', 'negocios', 'medio ambiente', 'máquinas'],
  },
  concreto: {
    texto: 'Gracias. Para entenderte mejor, cuéntame cosas concretas: ¿qué haces en tu tiempo libre o qué te gustaría aprender a hacer?',
    sugerencias: ['programar', 'dibujar', 'cocinar', 'deporte', 'viajar', 'leer'],
  },
  cursos: {
    texto: '¿En qué cursos te va mejor? Si quieres, agrega tu nota (AD, A, B o C). Por ejemplo: Matemática AD.',
    sugerencias: ['Matemática AD', 'Comunicación A', 'Ciencia y Tecnología A', 'Arte y Cultura A', 'Prefiero no decirlo'],
  },
  fortalezas: {
    texto: '¿Qué cosas se te dan bien? Pueden ser pequeñas: ordenar, explicar, crear, tener paciencia…',
    sugerencias: ['creatividad', 'organización', 'paciencia', 'trabajo en equipo'],
  },
  presupuesto: {
    texto: 'Más o menos, ¿cuánto podrían pagar al mes por tus estudios? Es opcional: solo sirve para mostrarte los costos con más claridad.',
    sugerencias: ['Hasta S/ 500', 'Hasta S/ 1000', 'Hasta S/ 2000', 'Prefiero no decirlo'],
  },
  preferencia: {
    texto: '¿Prefieres una universidad, un programa técnico, o todavía no lo sabes?',
    sugerencias: ['Universidad', 'Programa técnico', 'Todavía no sé'],
  },
  preocupacion: {
    texto: '¿Qué es lo que más te preocupa al elegir?',
    sugerencias: ['El costo', 'Elegir mal', 'No saber qué hay', 'La opinión de mi familia'],
  },
};
// Tema de cada pregunta del guion (para contar seguimientos): repreguntar por una respuesta vaga es un seguimiento.
const TEMA_DE = { intereses: 'intereses', concreto: 'seguimiento', cursos: 'cursos', fortalezas: 'fortalezas', presupuesto: 'presupuesto', preferencia: 'preferencia', preocupacion: 'preocupacion' };

const SIGUIENTE = {
  intereses: 'cursos',
  concreto: 'cursos',
  cursos: 'fortalezas',
  fortalezas: 'presupuesto',
  presupuesto: 'preferencia',
  preferencia: 'preocupacion',
  preocupacion: null, // → confirmar
};

// Cada pregunta del guion es reconocible por su texto exacto: así se sabe a cuál responde el estudiante.
const CLAVE_POR_TEXTO = new Map([
  ...Object.entries(PREGUNTAS).map(([clave, p]) => [p.texto, clave]),
  [TEXTO_CONFIRMAR, 'confirmar'],
]);

// Respuestas que significan "no tengo respuesta" (ya sin tildes ni mayúsculas): "no lo sé aún", "no sé", "prefiero no decirlo"…
const SIN_RESPUESTA = /^(prefiero no|no lo se\b|no se\b|no quiero|todavia no|ninguno|ninguna)/;

/** Los textos de las preguntas del guion (para las pruebas). */
export const TEXTOS_DE_PREGUNTA = Object.fromEntries(Object.entries(PREGUNTAS).map(([clave, p]) => [clave, p.texto]));
const MAX_ITEM = 40;

const sinTildes = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '');
const agregar = (lista, valor, max) => {
  if (!lista.includes(valor) && lista.length < max) lista.push(valor);
};

/**
 * Etiquetas del catálogo que aparecen en el texto, en el orden en que se mencionan. Si una etiqueta está DENTRO de otra más larga que también
 * aparece en el mismo lugar ("redes" dentro de "redes sociales"), solo cuenta la más larga.
 */
function etiquetasEnTexto(texto, catalogo) {
  const t = normalizarTexto(texto);
  const halladas = catalogo.etiquetas
    .map((etiqueta) => {
      const e = normalizarTexto(etiqueta).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = new RegExp(`(^|[^a-z0-9ñ])(${e})($|[^a-z0-9ñ])`).exec(t);
      if (!m) return null;
      const inicio = m.index + m[1].length;
      return { etiqueta, inicio, fin: inicio + m[2].length };
    })
    .filter(Boolean);
  return halladas
    .filter((x) => !halladas.some((y) => y !== x && y.inicio <= x.inicio && y.fin >= x.fin && y.fin - y.inicio > x.fin - x.inicio))
    .sort((a, b) => a.inicio - b.inicio)
    .map((x) => x.etiqueta);
}

/** Trozos cortos de una frase ("dibujar, cocinar y leer"). Sirve para lo que no tiene etiqueta. */
function trozos(texto, max) {
  if (SIN_RESPUESTA.test(normalizarTexto(texto))) return [];
  return texto
    .split(/[,;\n]|\sy\s/)
    .map((x) => x.trim().replace(/^(me gusta[n]?|me va bien en)\s+/i, ''))
    .filter((x) => x.length >= 3 && x.length <= MAX_ITEM && !SIN_RESPUESTA.test(normalizarTexto(x)))
    .slice(0, max);
}

/** Cursos con su nota si la escribió en mayúsculas pegada al curso: "Matemática AD". Sin nota, queda como fortaleza. */
function extraerCursos(texto, perfil) {
  const original = sinTildes(texto);
  const minuscula = original.toLowerCase();
  for (const curso of CURSOS) {
    const nombre = normalizarTexto(curso);
    const pos = minuscula.indexOf(nombre);
    if (pos < 0) continue;
    const nota = /^\W{0,3}(AD|A|B|C)\b/.exec(original.slice(pos + nombre.length));
    if (nota) perfil.notas[curso] = nota[1];
    else agregar(perfil.fortalezas, curso, 10);
  }
}

function extraerPresupuesto(texto) {
  if (SIN_RESPUESTA.test(normalizarTexto(texto))) return null;
  const m = /\d[\d.,]*/.exec(texto);
  if (!m) return null;
  const n = Number(m[0].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? Math.round(n) : null;
}

/** Texto de un tramo "Rótulo: contenido." del primer mensaje (hasta el siguiente ". " o el final). null si no está. */
function tramo(texto, rotulo) {
  const m = new RegExp(`(?:^|[.!?]\\s+|\\n)${rotulo}:\\s*(.+?)(?=[.!?]\\s+[A-ZÁÉÍÓÚÑ]|[.!?]?\\s*$)`, 's').exec(texto);
  return m ? m[1].trim() : null;
}

/**
 * Primer mensaje con tramos ("Me interesan: …  Se me da bien: …  Mis notas son: …  Podría pagar hasta S/ …  Prefiero: …  Me preocupa: …").
 * Cada dato se lee SOLO de su tramo, no de todo el texto (así "Ciencia y Tecnología" de las notas no se vuelve el interés "tecnología").
 * Devuelve true si el mensaje tenía ese formato; si no, se usa la lectura de siempre.
 */
function leerMensajeConTramos(texto, perfil, catalogo) {
  const intereses = tramo(texto, 'Me interesan');
  if (intereses === null) return false;
  for (const parte of intereses.split(/[,;]|\sy\s/).map((x) => x.trim()).filter(Boolean)) {
    const [etiqueta] = etiquetasEnTexto(parte, catalogo);
    if (etiqueta && normalizarTexto(parte) === normalizarTexto(etiqueta)) agregar(perfil.intereses, etiqueta, 15);
    else if (parte.length >= 3 && parte.length <= MAX_ITEM) agregar(perfil.interesesLibres, parte, 10);
  }
  const fortalezas = tramo(texto, 'Se me da bien');
  if (fortalezas) for (const f of trozos(fortalezas, 4)) agregar(perfil.fortalezas, f, 10);
  const notas = tramo(texto, 'Mis notas son');
  if (notas) extraerCursos(notas, perfil);
  const dinero = /S\/\s*(\d[\d.,]*)/.exec(texto);
  if (dinero) perfil.presupuesto = extraerPresupuesto(dinero[1]);
  const preferencia = tramo(texto, 'Prefiero');
  if (preferencia) perfil.preferencia = preferencia.slice(0, 120); // lo que dice la fila, tal cual (incluso "todavía no sabe")
  const preocupacion = tramo(texto, 'Me preocupa');
  if (preocupacion) perfil.preocupacion = preocupacion.slice(0, 200);
  return true;
}

const sinRespuesta = (texto) => SIN_RESPUESTA.test(normalizarTexto(texto));

function aplicarRespuesta(clave, texto, perfil, catalogo) {
  switch (clave) {
    case 'intereses':
    case 'concreto': {
      if (leerMensajeConTramos(texto, perfil, catalogo)) break;
      const etiquetas = etiquetasEnTexto(texto, catalogo);
      for (const e of etiquetas) agregar(perfil.intereses, e, 15);
      if (!etiquetas.length) for (const t of trozos(texto, 3)) agregar(perfil.interesesLibres, t, 10);
      break;
    }
    case 'cursos':
      extraerCursos(texto, perfil);
      break;
    case 'fortalezas':
      for (const t of trozos(texto, 4)) agregar(perfil.fortalezas, t, 10);
      break;
    // "No lo sé aún" (y parecidas) NO borra lo que ya estaba guardado; una respuesta real sí lo reemplaza.
    case 'presupuesto':
      if (!sinRespuesta(texto)) {
        const monto = extraerPresupuesto(texto);
        if (monto !== null) perfil.presupuesto = monto;
      }
      break;
    case 'preferencia':
      if (!sinRespuesta(texto)) perfil.preferencia = texto.slice(0, 120);
      break;
    case 'preocupacion':
      if (!sinRespuesta(texto)) perfil.preocupacion = texto.slice(0, 200);
      break;
    default: // sin pregunta conocida (por ejemplo, una corrección): se leen solo etiquetas, cursos y presupuesto
      for (const e of etiquetasEnTexto(texto, catalogo)) agregar(perfil.intereses, e, 15);
      extraerCursos(texto, perfil);
  }
}

const pregunta = (clave, perfil) => ({
  accion: 'pregunta',
  texto: PREGUNTAS[clave].texto,
  sugerencias: PREGUNTAS[clave].sugerencias,
  tema: TEMA_DE[clave],
  perfil,
});

export function crearModeloSimulado({ catalogo }) {
  return {
    modo: 'simulado',

    async conversar({ mensajes, perfil }) {
      const nuevo = structuredClone(perfil);
      nuevo.confirmado = false;
      const ultimo = mensajes.at(-1);
      if (!ultimo) return pregunta('intereses', nuevo);

      const anterior = mensajes.length > 1 ? mensajes.at(-2) : null;
      const clave = anterior?.rol === 'asistente' ? (CLAVE_POR_TEXTO.get(anterior.texto) ?? null) : null;
      aplicarRespuesta(clave, ultimo.texto, nuevo, catalogo);

      if (clave === null || clave === 'confirmar') {
        // Corrección o historial desconocido: si ya hay de qué hablar, se vuelve a confirmar.
        const hay = nuevo.intereses.length + nuevo.interesesLibres.length > 0;
        return hay ? { accion: 'confirmar', texto: TEXTO_CONFIRMAR, perfil: nuevo } : pregunta('intereses', nuevo);
      }
      if (clave === 'intereses' && nuevo.intereses.length === 0) return pregunta('concreto', nuevo); // respuesta vaga
      const siguiente = SIGUIENTE[clave];
      return siguiente ? pregunta(siguiente, nuevo) : { accion: 'confirmar', texto: TEXTO_CONFIRMAR, perfil: nuevo };
    },

    async presentarRutas({ perfil, candidatas }) {
      // Texto de prueba: son las mismas plantillas fijas que usa el código cuando un texto de la IA no pasa la validación.
      const rutas = candidatas.slice(0, 3).map((c) => ({
        id: c.carrera.id,
        porque: plantillaPorque({ candidata: c }),
      }));
      return { rutas };
    },
  };
}
