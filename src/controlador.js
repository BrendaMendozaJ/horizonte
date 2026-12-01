// Orquesta las llamadas a la API y avisa al reductor (flujo.js). No usa React: se puede probar sin navegador.
import { ErrorApi, enviarChat, obtenerInicio, pedirRutas } from './api.js';
import { mensajesParaEnviar, perfilVacio } from './flujo.js';

const API = { obtenerInicio, enviarChat, pedirRutas };

/**
 * @param dispatch  envía una acción al reductor
 * @param leer      devuelve el estado actual (siempre el más reciente)
 * @param api       se puede cambiar en las pruebas
 */
export function crearControlador({ dispatch, leer, api = API }) {
  async function cargar() {
    try {
      const d = await api.obtenerInicio();
      dispatch({ tipo: 'inicio_ok', modo: d.modo, etiquetas: d.etiquetas, ejemplos: d.ejemplos });
    } catch (e) {
      dispatch({ tipo: 'inicio_error', mensaje: e.message });
    }
  }

  async function llamarChat(mensajes, perfil) {
    try {
      dispatch({ tipo: 'chat_ok', respuesta: await api.enviarChat(mensajes, perfil) });
    } catch (e) {
      dispatch({ tipo: 'falla', mensaje: e.message, reintento: 'chat' });
    }
  }

  async function llamarRutas(perfil) {
    try {
      // La confirmación la da la persona al pulsar el botón; aquí solo se envía lo que ya confirmó.
      const r = await api.pedirRutas({ ...perfil, confirmado: true });
      if (r.tipo === 'rutas') dispatch({ tipo: 'rutas_ok', rutas: r.rutas });
      else if (r.tipo === 'pregunta') dispatch({ tipo: 'rutas_pregunta', respuesta: r });
      else throw new ErrorApi('El servidor respondió algo que no entendí. Inténtalo de nuevo.');
    } catch (e) {
      dispatch({ tipo: 'falla', mensaje: e.message, reintento: 'rutas' });
    }
  }

  const empezar = () => {
    dispatch({ tipo: 'empezar' });
    return llamarChat([], perfilVacio());
  };

  const enviar = (texto) => {
    const estado = leer();
    const mensajes = mensajesParaEnviar({ mensajes: [...estado.mensajes, { rol: 'estudiante', texto }] });
    dispatch({ tipo: 'estudiante_dice', texto });
    return llamarChat(mensajes, estado.perfil);
  };

  const confirmar = () => {
    const { perfil } = leer();
    dispatch({ tipo: 'confirmar' });
    return llamarRutas(perfil);
  };

  const reintentar = () => {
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

  const reiniciar = () => dispatch({ tipo: 'reiniciar' });

  return { cargar, empezar, enviar, confirmar, reintentar, reiniciar };
}
