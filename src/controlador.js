// Orquesta las llamadas a la API y avisa al reductor (flujo.js). No usa React: se puede probar sin navegador.
import { hayRiesgoEnMensajes, hayRiesgoEnPerfil } from '../backend/dominio/riesgo.js';
import { elegirPregunta } from '../backend/dominio/banco.js';
import { avisoDatosPersonales, detectarDatosPersonales, tiposEnPerfil } from '../backend/dominio/privacidad.js';
import { ErrorApi, enviarChat, obtenerInicio, pedirRutas } from './api.js';
import { mensajesParaEnviar, perfilVacio } from './flujo.js';

const API = { obtenerInicio, enviarChat, pedirRutas };

/**
 * @param dispatch  envía una acción al reductor
 * @param leer      devuelve el estado actual (siempre el más reciente)
 * @param api       se puede cambiar en las pruebas
 */
/** La pregunta del banco que reabriría "Contarme más" (o null si ya no queda ninguna que valga la pena). Pura: la usa también la pantalla para decidir si muestra el botón. */
export const preguntaParaContarMas = (estado) => elegirPregunta({ mensajes: estado.mensajes, perfil: estado.perfil, temaSugerido: undefined, puedeSeguimiento: true });

export function crearControlador({ dispatch, leer, api = API, esperaMinimaMs = 0 }) {
  // Una sola petición de chat o de rutas a la vez, y las respuestas de una conversación ya cerrada se descartan.
  // `generacion` sube cada vez que se empieza de nuevo; `enVuelo` guarda la generación de la petición en curso.
  // (La pantalla ya deshabilita los botones mientras espera; esto es la segunda barrera, en la lógica, porque cada
  // petición de chat o de rutas es una llamada al modelo que se cobra.)
  let generacion = 0;
  let enVuelo = null;
  const haySolicitudEnCurso = () => enVuelo === generacion;

  async function cargar() {
    try {
      // La pantalla de carga se ve al menos `esperaMinimaMs` (para que se alcancen a ver las estrellas); en las pruebas es 0.
      const [d] = await Promise.all([api.obtenerInicio(), new Promise((listo) => setTimeout(listo, esperaMinimaMs))]);
      dispatch({ tipo: 'inicio_ok', modo: d.modo, etiquetas: d.etiquetas, ejemplos: d.ejemplos, glosario: d.glosario, glosarioPendiente: d.glosarioPendiente });
    } catch (e) {
      dispatch({ tipo: 'inicio_error', mensaje: e.message });
    }
  }

  async function llamarChat(mensajes, perfil) {
    const mia = generacion;
    enVuelo = mia;
    try {
      const r = await api.enviarChat(mensajes, perfil);
      if (mia !== generacion) return; // llegó tarde: la conversación ya se cerró
      if (r.tipo === 'riesgo') {
        dispatch({ tipo: 'riesgo' });
        return;
      }
      if (r.tipo === 'privacidad' || r.tipo === 'fuera_de_tema') {
        // Datos personales o un pedido ajeno a la orientación: ese mensaje sale del historial y se avisa.
        // El historial que se envió son los últimos mensajes: se traducen sus posiciones a las del estado completo.
        const desplazamiento = leer().mensajes.length - mensajes.length;
        dispatch({ tipo: 'privacidad', texto: r.texto, descartar: r.descartar.map((i) => i + desplazamiento) });
      } else dispatch({ tipo: 'chat_ok', respuesta: r });
    } catch (e) {
      if (mia === generacion) dispatch({ tipo: 'falla', mensaje: e.message, reintento: 'chat' });
    } finally {
      if (enVuelo === mia) enVuelo = null;
    }
  }

  async function llamarRutas(perfil) {
    const mia = generacion;
    enVuelo = mia;
    try {
      // La confirmación la da la persona al pulsar el botón; aquí solo se envía lo que ya confirmó.
      const r = await api.pedirRutas({ ...perfil, confirmado: true });
      if (mia !== generacion) return;
      if (r.tipo === 'riesgo') dispatch({ tipo: 'riesgo' });
      else if (r.tipo === 'rutas') dispatch({ tipo: 'rutas_ok', rutas: r.rutas, antesDeElegir: r.antesDeElegir, sinCoincidencias: r.sinCoincidencias === true, sinDatos: r.sinDatos === true });
      else if (r.tipo === 'pregunta') dispatch({ tipo: 'rutas_pregunta', respuesta: r });
      else throw new ErrorApi('No pude entender la respuesta. Inténtalo de nuevo.');
    } catch (e) {
      if (mia === generacion) dispatch({ tipo: 'falla', mensaje: e.message, reintento: 'rutas' });
    } finally {
      if (enVuelo === mia) enVuelo = null;
    }
  }

  /** Abre la conversación. `perfilInicial`: lo que la persona marcó en el recorrido inicial (intereses y qué quiere estudiar; nunca el nombre ni el año). */
  const empezar = (perfilInicial = perfilVacio()) => {
    if (haySolicitudEnCurso() || enRiesgo()) return Promise.resolve();
    dispatch({ tipo: 'empezar', perfil: perfilInicial });
    return llamarChat([], perfilInicial);
  };

  /** Fin del recorrido inicial: carga explicativa y, en paralelo, la primera pregunta del chat. */
  const terminarBienvenida = ({ nombre, grado, actividades, perfil }) => {
    if (haySolicitudEnCurso() || enRiesgo() || leer().paso !== 'bienvenida') return Promise.resolve();
    dispatch({ tipo: 'bienvenida_lista', nombre, grado, actividades });
    return empezar(perfil);
  };

  const enRiesgo = () => leer().paso === 'riesgo';

  const enviar = (texto) => {
    if (haySolicitudEnCurso() || enRiesgo()) return Promise.resolve();
    // Antes que nada: una señal de riesgo ni siquiera sale del navegador. Se muestra la ayuda y no se guarda el mensaje.
    if (hayRiesgoEnMensajes([{ rol: 'estudiante', texto }])) {
      dispatch({ tipo: 'riesgo' });
      return Promise.resolve();
    }
    // Primera barrera: un dato personal ni siquiera sale del navegador.
    const tipos = detectarDatosPersonales(texto);
    if (tipos.length) {
      dispatch({ tipo: 'aviso_privacidad', texto: avisoDatosPersonales(tipos) });
      return Promise.resolve();
    }
    const estado = leer();
    const mensajes = mensajesParaEnviar({ mensajes: [...estado.mensajes, { rol: 'estudiante', texto }] });
    dispatch({ tipo: 'estudiante_dice', texto });
    return llamarChat(mensajes, estado.perfil);
  };

  const confirmar = () => {
    if (haySolicitudEnCurso() || enRiesgo()) return Promise.resolve();
    const { perfil } = leer();
    if (hayRiesgoEnPerfil(perfil)) {
      dispatch({ tipo: 'riesgo' });
      return Promise.resolve();
    }
    const tipos = tiposEnPerfil(perfil);
    if (tipos.length) {
      dispatch({ tipo: 'aviso_privacidad', texto: avisoDatosPersonales(tipos, 'campo') });
      return Promise.resolve();
    }
    dispatch({ tipo: 'confirmar' });
    return llamarRutas(perfil);
  };

  const reintentar = () => {
    if (haySolicitudEnCurso() || enRiesgo()) return Promise.resolve();
    const estado = leer();
    if (!estado.error) return Promise.resolve();
    if (estado.error.reintento === 'inicio') {
      dispatch({ tipo: 'reintentando_inicio' });
      return cargar();
    }
    if (estado.error.reintento === 'chat') {
      dispatch({ tipo: 'reintentando_chat' });
      return llamarChat(mensajesParaEnviar(estado), estado.perfil);
    }
    return confirmar();
  };

  const contarMas = () => {
    const estado = leer();
    if (estado.paso !== 'rutas' || haySolicitudEnCurso()) return;
    const pregunta = preguntaParaContarMas(estado);
    if (pregunta) dispatch({ tipo: 'contar_mas', pregunta });
  };

  const reiniciar = () => {
    generacion++; // lo que esté en camino ya no pertenece a esta conversación
    dispatch({ tipo: 'reiniciar' });
  };

  return { cargar, empezar, terminarBienvenida, enviar, confirmar, reintentar, reiniciar, contarMas };
}
