// El agente: un solo modelo con herramientas. Tiene la misma interfaz que el modelo simulado
// (conversar y presentarRutas), así la API no sabe cuál de los dos usa.
import { PLAZO_TOTAL_MS, ejecutarBucle } from './bucle.js';
import { crearHerramientas } from './herramientas.js';

// Fallas del bucle de conversación que no pierden lo ya guardado: tope de llamadas, salida inusable o plazo. 'modelo' (permisos, red) no.
export const RECUPERABLES = new Set(['limite', 'salida_invalida', 'plazo']);
import { contarSeguimientos } from '../dominio/entrevista.js';
import { TEXTO_CONFIRMAR, contextoConversar, contextoRutas, promptConversar, promptRutas } from './prompt.js';

const MAX_TOKENS_CONVERSAR = 700;
const MAX_TOKENS_RUTAS = 2000;
// Tiempo máximo que se espera a la IA para los porqués de las rutas. Las rutas, los datos y las demás frases ya los tiene el código:
// si la IA no llega a tiempo, las rutas salen igual con la plantilla (rotulada como «Reglas de Horizonte»), sin error.
// 11 s (antes 8 s): pedido del equipo, 10–12 s, para que la IA alcance a escribir más porqués antes de la plantilla.
export const PRESUPUESTO_PORQUES_MS = 11000;
const TEMPERATURA = 0.3;
const INICIO = 'Inicio de la conversación.';

/**
 * Historial del navegador → mensajes de Converse. Solo "user" y "assistant" (nunca "system"), el primero
 * es de usuario y no hay dos turnos seguidos del mismo rol.
 */
export function aMensajesConverse(mensajes) {
  const salida = [];
  for (const m of mensajes) {
    const rol = m.rol === 'asistente' ? 'assistant' : 'user';
    const ultimo = salida.at(-1);
    if (ultimo && ultimo.role === rol) ultimo.content[0].text += `\n${m.texto}`;
    else salida.push({ role: rol, content: [{ text: m.texto }] });
  }
  if (!salida.length || salida[0].role !== 'user') salida.unshift({ role: 'user', content: [{ text: INICIO }] });
  if (salida.at(-1).role !== 'user') salida.push({ role: 'user', content: [{ text: 'Continúa con la siguiente pregunta.' }] });
  return salida;
}

export function crearAgente({ converse, catalogo, registrar = () => {}, plazoMs = PLAZO_TOTAL_MS, presupuestoPorquesMs = PRESUPUESTO_PORQUES_MS, ahora = Date.now }) {
  return {
    modo: 'bedrock',

    /**
     * El modelo guarda el perfil y propone un TEMA (o pide confirmar). NO escribe preguntas: si escribe texto, se ignora; la pregunta la saca la API del banco fijo.
     * @returns { accion: 'pregunta', tema?, perfil } | { accion: 'confirmar', texto, perfil } | { accion: 'riesgo' }
     */
    async conversar({ mensajes, perfil }) {
      const herramientas = crearHerramientas({ catalogo, perfil, fase: 'conversar' });
      const mensajesConverse = aMensajesConverse(mensajes);
      // El perfil guardado trae texto libre del estudiante: va como DATO en el primer mensaje de usuario, nunca en `system`.
      const preguntasHechas = mensajes.filter((m) => m.rol === 'asistente').length;
      mensajesConverse[0].content[0].text = `${contextoConversar(herramientas.perfilActual(), { preguntasHechas, seguimientos: contarSeguimientos(mensajes).seguimientos })}\n\n${mensajesConverse[0].content[0].text}`;
      // Si su último mensaje es una pregunta, se le recuerda al modelo responderla en el acuse (en vez de solo pasar a la siguiente pregunta).
      const ultimoEstudiante = [...mensajes].reverse().find((m) => m.rol === 'estudiante');
      if (ultimoEstudiante && /[¿?]/.test(ultimoEstudiante.texto)) {
        const ultimoUsuario = mensajesConverse.at(-1);
        if (ultimoUsuario?.role === 'user') ultimoUsuario.content.push({ text: '(Nota del sistema: el estudiante hizo una pregunta. Respóndela en el campo "acuse", en 1 o 2 frases, antes de seguir.)' });
      }
      const antes = JSON.stringify(herramientas.perfilActual());
      let r;
      try {
        r = await ejecutarBucle({
          tarea: 'conversar',
          converse,
          system: promptConversar({ catalogo }),
          mensajes: mensajesConverse,
          herramientas,
          maxTokens: MAX_TOKENS_CONVERSAR,
          temperature: TEMPERATURA,
          aceptaTexto: true,
          ignorarTexto: true,
          registrar,
          plazoMs,
          ahora,
        });
      } catch (e) {
        // RECUPERACIÓN (eval real, 2 dic): a veces el modelo encadena herramientas sin cerrar el turno y llega al tope de llamadas.
        // Si en ESTE turno ya guardó algo válido del perfil (lo validó guardar_perfil), no se pierde: la API sigue con la próxima
        // pregunta del banco fijo, que tampoco escribe el modelo. Si no guardó nada, o falló el proveedor, sigue el error honesto.
        const nuevo = herramientas.perfilActual();
        if (e?.codigo && RECUPERABLES.has(e.codigo) && JSON.stringify(nuevo) !== antes) return { accion: 'pregunta', perfil: nuevo, recuperado: e.codigo };
        throw e;
      }
      // Señal de riesgo: solo eso. Se descarta lo que el modelo haya escrito o guardado en esta llamada.
      if (r.fin?.tipo === 'riesgo') return { accion: 'riesgo' };
      const nuevo = herramientas.perfilActual();
      const acuse = typeof r.fin?.acuse === 'string' ? { acuse: r.fin.acuse } : {};
      if (r.fin?.tipo === 'confirmar') return { accion: 'confirmar', texto: TEXTO_CONFIRMAR, perfil: nuevo, ...acuse };
      return { accion: 'pregunta', perfil: nuevo, ...(r.fin?.tema ? { tema: r.fin.tema } : {}), ...acuse };
    },

    async presentarRutas({ perfil, candidatas }) {
      const herramientas = crearHerramientas({ catalogo, perfil, candidatas, fase: 'rutas' });
      const r = await ejecutarBucle({
        tarea: 'presentarRutas',
        converse,
        system: promptRutas(),
        mensajes: [{ role: 'user', content: [{ text: contextoRutas(perfil) }] }],
        herramientas,
        maxTokens: MAX_TOKENS_RUTAS,
        temperature: TEMPERATURA,
        aceptaTexto: false,
        registrar,
        plazoMs: Math.min(plazoMs, presupuestoPorquesMs),
        ahora,
      });
      return { rutas: r.fin.valor };
    },
  };
}
