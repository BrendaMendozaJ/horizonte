// Máquina de estados de la interfaz: una función pura, fácil de probar y de explicar.
// Pasos: cargando → portada → chat ⇄ confirmar → rutas. Las rutas SOLO se aceptan con el perfil confirmado.
// «Explorar qué hay» es un paso aparte (mirar el catálogo): se entra desde portada, chat, confirmar o rutas y se vuelve al MISMO paso sin tocar nada.

import { esTemaValido } from '../backend/dominio/entrevista.js';

export const LIMITE_MENSAJES = 20; // el servidor no acepta más historial que esto

export const perfilVacio = () => ({
  intereses: [],
  interesesLibres: [],
  fortalezas: [],
  notas: {},
  presupuesto: null,
  preferencia: null,
  preocupacion: null,
  confirmado: false,
});

export const estadoInicial = {
  paso: 'cargando', // cargando | sin_servidor | portada | bienvenida | intro | chat | confirmar | rutas | como_llego | casa | explorar | riesgo
  explorarDesde: null, // paso al que se vuelve al salir de «Explorar qué hay»
  nombre: null, // cómo quiere que le digan: SOLO en esta pantalla, nunca se envía (ver src/nombre.js)
  grado: null, // '4' | '5' | 'egresado': SOLO en esta pantalla (para el saludo de Lumi), nunca se envía
  actividades: [], // textos de las tarjetas que eligió en el recorrido inicial (para el saludo de Lumi)
  bienvenida: false, // true: pasó por el recorrido inicial (nombre, intereses, año y qué estudiar)
  modo: null, // 'simulado' mientras no haya IA real
  etiquetas: [],
  ejemplos: [],
  glosario: [], // solo términos revisados por una persona (los filtra el servidor)
  glosarioPendiente: 0,
  mensajes: [], // solo en memoria: nada se guarda en el navegador
  sugerencias: [],
  perfil: perfilVacio(),
  rutas: [],
  antesDeElegir: [], // avisos que valen para todas las rutas (los arma el servidor)
  sinDatos: false, // true: el perfil estaba vacío; se muestran 3 ideas muy distintas con otro texto fijo encima
  sinCoincidencias: false, // true: ninguna ruta coincide con un interés; se muestran "para explorar" con un texto fijo encima
  rutaId: null, // ruta abierta en "Cómo llego"
  ocupado: false,
  error: null, // { mensaje, reintento: 'inicio' | 'chat' | 'rutas' }
  desdeConfirmacion: false,
  aviso: null, // aviso de privacidad (texto), si hay
};

const sinConfirmar = (perfil) => ({ ...perfil, confirmado: false });
/** `origen: 'fijo'` marca un texto escrito por el código (el saludo inicial): la pantalla no lo presenta como de la IA. */
// `acuse`: la reacción corta de Lumi a lo que dijo la persona; se muestra antes de la pregunta y NO se reenvía al servidor (ver mensajesParaEnviar).
const acuseDe = (r) => (r.acuse && typeof r.acuse.texto === 'string' ? { acuse: { texto: r.acuse.texto, origen: r.acuse.origen === 'fijo' ? 'fijo' : 'ia' } } : {});
const mensajeAsistente = (r) => ({ rol: 'asistente', texto: r.texto, ...(r.origen === 'fijo' ? { origen: 'fijo' } : {}), ...(esTemaValido(r.tema) ? { tema: r.tema } : {}), ...acuseDe(r) });

const PASOS_DESDE_LOS_QUE_SE_EXPLORA = ['portada', 'chat', 'confirmar', 'rutas'];

// Respuestas del servidor que pueden llegar tarde: si la persona ya empezó de nuevo, se ignoran.
const RESPUESTAS_TARDIAS = ['chat_ok', 'rutas_ok', 'rutas_pregunta', 'falla', 'privacidad'];

export function reducir(estado, accion) {
  // En la portada (nueva conversación) y en la pantalla de ayuda, lo que llegue tarde se ignora.
  if ((estado.paso === 'portada' || estado.paso === 'riesgo') && RESPUESTAS_TARDIAS.includes(accion.tipo)) return estado;
  // Explorando, una respuesta que llega tarde se aplica como si la persona siguiera donde estaba, pero NO la saca de la vista:
  // solo cambia a dónde vuelve (por ejemplo, al chat con el mensaje nuevo ya puesto).
  if (estado.paso === 'explorar' && RESPUESTAS_TARDIAS.includes(accion.tipo)) {
    const siguiente = reducir({ ...estado, paso: estado.explorarDesde ?? 'portada' }, accion);
    return { ...siguiente, paso: 'explorar', explorarDesde: siguiente.paso };
  }
  switch (accion.tipo) {
    case 'riesgo':
      // Ayuda fija: se borra TODO lo de la conversación (mensajes, perfil, rutas) y solo se puede salir con "Empezar de nuevo".
      return { ...estadoInicial, paso: 'riesgo', modo: estado.modo, etiquetas: estado.etiquetas, ejemplos: estado.ejemplos, glosario: estado.glosario, glosarioPendiente: estado.glosarioPendiente };
    case 'inicio_ok':
      return { ...estado, paso: 'portada', modo: accion.modo, etiquetas: accion.etiquetas, ejemplos: accion.ejemplos, glosario: accion.glosario ?? [], glosarioPendiente: accion.glosarioPendiente ?? 0, error: null, ocupado: false };
    case 'inicio_error':
      return { ...estado, paso: 'sin_servidor', ocupado: false, error: { mensaje: accion.mensaje, reintento: 'inicio' } };
    case 'reintentando_inicio':
      return { ...estado, paso: 'cargando', error: null };

    case 'bienvenida':
      // «Empezar» en la portada: primero el recorrido inicial (pantallas centradas, sin chat). Nada viaja al servidor todavía.
      if (estado.paso !== 'portada') return estado;
      return { ...estado, paso: 'bienvenida', nombre: null, grado: null, bienvenida: false, error: null };
    case 'bienvenida_volver':
      if (estado.paso !== 'bienvenida') return estado;
      return { ...estado, paso: 'portada' };
    case 'bienvenida_lista':
      // Terminó el recorrido: pantalla de carga que explica para qué es el chat (~5 s) mientras se pide la primera pregunta.
      if (estado.paso !== 'bienvenida') return estado;
      return { ...estado, paso: 'intro', nombre: accion.nombre ?? null, grado: accion.grado ?? null, actividades: accion.actividades ?? [], bienvenida: true };
    case 'intro_fin':
      if (estado.paso !== 'intro') return estado;
      return { ...estado, paso: 'chat' };
    case 'empezar': {
      // Abre la conversación (vacía). Desde la carga explicativa se queda en ella hasta que termine; trae el perfil del recorrido inicial.
      const enIntro = estado.paso === 'intro';
      return {
        ...estado,
        paso: enIntro ? 'intro' : 'chat',
        mensajes: [],
        sugerencias: [],
        perfil: accion.perfil ? sinConfirmar(accion.perfil) : perfilVacio(),
        rutas: [],
        ...(enIntro ? {} : { nombre: null, grado: null, actividades: [], bienvenida: false }),
        ocupado: true,
        error: null,
        desdeConfirmacion: false,
        aviso: null,
      };
    }
    case 'usar_ejemplo':
      return { ...estado, paso: 'confirmar', mensajes: [], sugerencias: [], perfil: sinConfirmar(accion.perfil), rutas: [], nombre: null, grado: null, actividades: [], bienvenida: false, ocupado: false, error: null, desdeConfirmacion: false, aviso: null };

    case 'estudiante_dice':
      return { ...estado, mensajes: [...estado.mensajes, { rol: 'estudiante', texto: accion.texto }], sugerencias: [], ocupado: true, error: null, aviso: null };
    case 'reintentando_chat':
      return { ...estado, ocupado: true, error: null };
    case 'chat_ok': {
      const r = accion.respuesta;
      return {
        ...estado,
        paso: estado.paso === 'intro' ? 'intro' : r.tipo === 'confirmar' ? 'confirmar' : 'chat',
        mensajes: [...estado.mensajes, mensajeAsistente(r)],
        sugerencias: r.sugerencias ?? [],
        perfil: sinConfirmar(r.perfil),
        ocupado: false,
        error: null,
        desdeConfirmacion: false,
        aviso: null,
      };
    }
    case 'aviso_privacidad':
      return { ...estado, aviso: accion.texto, ocupado: false };
    case 'privacidad': {
      // El servidor detectó datos personales: esos mensajes salen del historial y se avisa.
      const fuera = new Set(accion.descartar);
      return { ...estado, mensajes: estado.mensajes.filter((_, i) => !fuera.has(i)), aviso: accion.texto, ocupado: false, error: null };
    }

    case 'editar_perfil':
      return { ...estado, perfil: sinConfirmar(accion.perfil), error: null };
    case 'corregir_en_chat':
      return { ...estado, paso: 'chat', perfil: sinConfirmar(estado.perfil), ocupado: false, error: null, desdeConfirmacion: true };

    case 'confirmar':
      return { ...estado, perfil: { ...estado.perfil, confirmado: true }, ocupado: true, error: null, aviso: null };
    case 'rutas_ok':
      // La puerta de confirmación: sin perfil confirmado, la respuesta se ignora.
      if (!estado.perfil.confirmado) return estado;
      return { ...estado, paso: 'rutas', rutas: accion.rutas, antesDeElegir: accion.antesDeElegir ?? [], sinCoincidencias: accion.sinCoincidencias === true, sinDatos: accion.sinDatos === true, ocupado: false, error: null };
    case 'rutas_pregunta': {
      const r = accion.respuesta;
      return {
        ...estado,
        paso: 'chat',
        mensajes: [...estado.mensajes, mensajeAsistente(r)],
        sugerencias: r.sugerencias ?? [],
        perfil: sinConfirmar(r.perfil),
        ocupado: false,
        error: null,
        desdeConfirmacion: false,
      };
    }

    case 'falla':
      return { ...estado, ocupado: false, perfil: sinConfirmar(estado.perfil), error: { mensaje: accion.mensaje, reintento: accion.reintento } };

    case 'ver_como_llego':
      if (estado.paso !== 'rutas' || !estado.rutas.some((r) => r.id === accion.id)) return estado;
      return { ...estado, paso: 'como_llego', rutaId: accion.id };
    case 'ver_hoja':
      if ((estado.paso !== 'rutas' && estado.paso !== 'como_llego') || estado.rutas.length === 0 || !estado.perfil.confirmado) return estado;
      return { ...estado, paso: 'casa' };
    case 'contar_mas': {
      // Botón opcional "Contarme más": reabre UNA pregunta del banco fijo en el chat (la misma que haría el servidor). Solo desde las rutas.
      if (estado.paso !== 'rutas' || !accion.pregunta) return estado;
      const { texto, tema, sugerencias } = accion.pregunta;
      return {
        ...estado,
        paso: 'chat',
        mensajes: [...estado.mensajes, { rol: 'asistente', texto, origen: 'fijo', tema }],
        sugerencias: sugerencias ?? [],
        perfil: sinConfirmar(estado.perfil),
        rutas: [],
        antesDeElegir: [],
        sinCoincidencias: false,
        sinDatos: false,
        rutaId: null,
        ocupado: false,
        error: null,
        desdeConfirmacion: false,
      };
    }
    case 'explorar':
      // Solo desde estos pasos y sin una petición en curso. No se borra ni se cambia nada de lo conversado.
      if (estado.ocupado || !PASOS_DESDE_LOS_QUE_SE_EXPLORA.includes(estado.paso)) return estado;
      return { ...estado, paso: 'explorar', explorarDesde: estado.paso };
    case 'salir_explorar':
      if (estado.paso !== 'explorar') return estado;
      return { ...estado, paso: estado.explorarDesde ?? 'portada', explorarDesde: null };
    case 'volver_rutas':
      if (estado.paso !== 'como_llego' && estado.paso !== 'casa') return estado;
      return { ...estado, paso: 'rutas', rutaId: null };

    case 'ninguna_convence':
      return { ...estado, paso: 'chat', rutas: [], antesDeElegir: [], sinCoincidencias: false, sinDatos: false, rutaId: null, perfil: sinConfirmar(estado.perfil), ocupado: false, error: null, desdeConfirmacion: true };
    case 'reiniciar':
      return { ...estadoInicial, paso: 'portada', modo: estado.modo, etiquetas: estado.etiquetas, ejemplos: estado.ejemplos, glosario: estado.glosario, glosarioPendiente: estado.glosarioPendiente };
    default:
      return estado;
  }
}

/** Lo que se manda al servidor: solo los últimos mensajes que él acepta. */
export const mensajesParaEnviar = (estado) =>
  estado.mensajes.slice(-LIMITE_MENSAJES).map(({ rol, texto, tema }) => (rol === 'asistente' && esTemaValido(tema) ? { rol, texto, tema } : { rol, texto }));
