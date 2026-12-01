// Modelo SIMULADO: solo para desarrollo y pruebas. No usa IA: sigue un guion fijo y es determinista.
// Los textos que en el producto escribirá la IA salen de plantillas; la pantalla los rotula
// "Texto de prueba (sin IA)" para que nada parezca una respuesta real de un modelo.
//
// Interfaz de un modelo (la misma que tendrá modelo/bedrock.js en R3):
//   modelo.modo                                                   'simulado' | 'bedrock'
//   await modelo.conversar({ mensajes, perfil, catalogo })        → { accion:'pregunta'|'confirmar', texto, sugerencias?, perfil }
//   await modelo.presentarRutas({ perfil, candidatas, catalogo }) → { rutas:[{ id, porque, ojo, siguientePaso, preguntasParaCasa }] }
// El modelo propone; el código valida todo lo que devuelve (backend/api/manejadores.js).
import { CURSOS } from '../dominio/catalogo.js';
import { tipoPreferido } from '../dominio/coincidencias.js';
import { normalizarTexto } from '../dominio/texto.js';

const PREGUNTAS = {
  intereses: {
    texto: '¿Qué actividades disfrutas o harías aunque nadie te las pida?',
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
const TEXTO_CONFIRMAR = 'Esto entendí de lo que me contaste. Revisa cada parte y corrige lo que no sea cierto.';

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

const SIN_RESPUESTA = /^(prefiero no|no se\b|no quiero|todavia no|ninguno|ninguna)/;
const MAX_ITEM = 40;

const sinTildes = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '');
const agregar = (lista, valor, max) => {
  if (!lista.includes(valor) && lista.length < max) lista.push(valor);
};

/** Etiquetas del catálogo que aparecen en el texto, en el orden en que se mencionan. */
function etiquetasEnTexto(texto, catalogo) {
  const t = normalizarTexto(texto);
  return catalogo.etiquetas
    .map((etiqueta) => {
      const e = normalizarTexto(etiqueta).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = new RegExp(`(^|[^a-z0-9ñ])${e}($|[^a-z0-9ñ])`).exec(t);
      return m ? { etiqueta, pos: m.index } : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.pos - b.pos)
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

function aplicarRespuesta(clave, texto, perfil, catalogo) {
  switch (clave) {
    case 'intereses':
    case 'concreto': {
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
    case 'presupuesto':
      perfil.presupuesto = extraerPresupuesto(texto);
      break;
    case 'preferencia':
      perfil.preferencia = /^(todavia no|no se)/.test(normalizarTexto(texto)) ? null : texto.slice(0, 120);
      break;
    case 'preocupacion':
      perfil.preocupacion = SIN_RESPUESTA.test(normalizarTexto(texto)) ? null : texto.slice(0, 200);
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
  perfil,
});

const lista = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`);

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
      const tipo = tipoPreferido(perfil.preferencia);
      const rutas = candidatas.slice(0, 3).map((c) => {
        const { interesesCoinciden, cursosRelacionados, nivel } = c.evidencia;
        const fuertes = cursosRelacionados.filter((x) => x.nota === 'AD' || x.nota === 'A').map((x) => `${x.curso} (${x.nota})`);
        let porque;
        if (nivel === 'con evidencia') {
          porque = `Aparece porque dijiste que te interesa ${lista(interesesCoinciden)}, y en el catálogo esta ruta se relaciona con eso.`;
        } else if (c.motivoExplorar === 'cursos') {
          porque = `Todavía sabemos poco de lo que te interesa. Aparece porque tus notas en ${lista(fuertes)} se relacionan con esta ruta.`;
        } else {
          porque = `Todavía sabemos poco de lo que te interesa. Aparece porque está en la misma área (${c.carrera.area}) que otras rutas que sí coinciden con lo que dijiste.`;
        }

        const ojo = [];
        if (nivel === 'para explorar') ojo.push('Tómala solo como una idea para explorar.');
        if (c.cumplePreferencia === false) {
          ojo.push(`Dijiste que preferías ${tipo === 'Programa técnico' ? 'un programa técnico' : 'una universidad'}; esta ruta es de otro tipo y la mostramos para que compares.`);
        }
        for (const x of cursosRelacionados.filter((y) => y.nota === 'C')) {
          ojo.push(`Tu nota en ${x.curso} es C. No significa que no puedas explorar esta ruta, pero conviene tenerlo presente.`);
        }
        if (perfil.preocupacion) ojo.push(`Mencionaste esta preocupación: «${perfil.preocupacion}». Es un buen tema para hablar en casa.`);
        ojo.push('Las salidas laborales del catálogo no dicen cuánta demanda hay.');

        return {
          id: c.carrera.id,
          porque,
          ojo: ojo.join(' ').slice(0, 580),
          siguientePaso: 'Esta semana, pregúntale a un docente o a un familiar qué saben de esta ruta y anota tus dudas.',
          preguntasParaCasa: [
            '¿Qué piensan de que explore esta ruta?',
            '¿Conocen a alguien que estudie o trabaje en algo parecido?',
            '¿Qué les preocuparía de esta ruta?',
          ],
        };
      });
      return { rutas };
    },
  };
}
