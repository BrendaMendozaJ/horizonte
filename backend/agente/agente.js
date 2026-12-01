// El agente: un solo modelo con herramientas. Tiene la misma interfaz que el modelo simulado
// (conversar y presentarRutas), así la API no sabe cuál de los dos usa.
import { PLAZO_TOTAL_MS, ejecutarBucle } from './bucle.js';
import { crearHerramientas } from './herramientas.js';
import { contarSeguimientos } from '../dominio/entrevista.js';
import { MAX_PREGUNTAS, TEXTO_CONFIRMAR, contextoConversar, contextoRutas, promptConversar, promptRutas } from './prompt.js';

const MAX_TOKENS_CONVERSAR = 700;
const MAX_TOKENS_RUTAS = 2000;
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

export function crearAgente({ converse, catalogo, registrar = () => {}, plazoMs = PLAZO_TOTAL_MS, ahora = Date.now }) {
  return {
    modo: 'bedrock',

    async conversar({ mensajes, perfil }) {
      const herramientas = crearHerramientas({ catalogo, perfil, fase: 'conversar' });
      const mensajesConverse = aMensajesConverse(mensajes);
      // El perfil guardado trae texto libre del estudiante: va como DATO en el primer mensaje de usuario, nunca en `system`.
      const preguntasHechas = mensajes.filter((m) => m.rol === 'asistente').length;
      mensajesConverse[0].content[0].text = `${contextoConversar(herramientas.perfilActual(), { preguntasHechas, seguimientos: contarSeguimientos(mensajes).seguimientos })}\n\n${mensajesConverse[0].content[0].text}`;
      const r = await ejecutarBucle({
        tarea: 'conversar',
        converse,
        system: promptConversar({ catalogo }),
        mensajes: mensajesConverse,
        herramientas,
        maxTokens: MAX_TOKENS_CONVERSAR,
        temperature: TEMPERATURA,
        aceptaTexto: true,
        registrar,
        plazoMs,
        ahora,
      });
      // Señal de riesgo: solo eso. Se descarta lo que el modelo haya escrito o guardado en esta llamada.
      if (r.fin?.tipo === 'riesgo') return { accion: 'riesgo' };
      const nuevo = herramientas.perfilActual();
      // Texto inválido dos veces: se devuelve sin texto. La API decide (pregunta de respaldo o "Esto entendí").
      if (r.descartado) return { accion: 'invalida', perfil: nuevo, motivo: r.descartado };
      if (r.fin?.tipo === 'confirmar') return { accion: 'confirmar', texto: TEXTO_CONFIRMAR, perfil: nuevo };
      // Tope en el código (no solo en el prompt): con 7 preguntas hechas no se hace otra, se pasa a "Esto entendí".
      // El estudiante puede corregir todo en esa pantalla. Sin ningún interés no se fuerza: la API pedirá más.
      if (preguntasHechas >= MAX_PREGUNTAS && nuevo.intereses.length + nuevo.interesesLibres.length > 0) {
        return { accion: 'confirmar', texto: TEXTO_CONFIRMAR, perfil: nuevo };
      }
      const tema = herramientas.temaDeclarado();
      return { accion: 'pregunta', texto: r.texto, sugerencias: herramientas.sugerencias(), perfil: nuevo, ...(tema ? { tema } : {}) };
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
        plazoMs,
        ahora,
      });
      return { rutas: r.fin.valor };
    },
  };
}
