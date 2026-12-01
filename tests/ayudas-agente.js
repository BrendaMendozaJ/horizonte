// Cliente Converse FALSO para probar el agente sin llamar a ningún modelo ni a AWS.
// `guion` es una lista: cada elemento es una respuesta, un Error para lanzar, o una función (solicitud) => respuesta.

export const usage = { inputTokens: 100, outputTokens: 20, totalTokens: 120 };

export const decir = (texto, extra = {}) => ({
  output: { message: { role: 'assistant', content: [{ text: texto }] } },
  stopReason: 'end_turn',
  usage,
  ...extra,
});

let contador = 0;
export const usar = (nombre, entrada, { texto } = {}) => ({
  output: {
    message: {
      role: 'assistant',
      content: [...(texto ? [{ text: texto }] : []), { toolUse: { toolUseId: `tu-${++contador}`, name: nombre, input: entrada } }],
    },
  },
  stopReason: 'tool_use',
  usage,
});

export function clienteFalso(guion) {
  const solicitudes = [];
  const converse = async (solicitud) => {
    solicitudes.push(structuredClone(solicitud));
    const siguiente = guion[solicitudes.length - 1];
    if (siguiente === undefined) throw new Error('El guion se acabó: el agente hizo más llamadas de las previstas');
    if (siguiente instanceof Error) throw siguiente;
    return typeof siguiente === 'function' ? siguiente(solicitud) : siguiente;
  };
  return { converse, solicitudes };
}

/** Lo que devolvió la herramienta (toolResult) en la solicitud n, como objeto. */
export function resultadoDeHerramienta(solicitud, i = -1) {
  const bloques = solicitud.messages.at(-1).content.filter((b) => b.toolResult);
  const b = bloques.at(i);
  return { estado: b.toolResult.status, datos: JSON.parse(b.toolResult.content[0].text), id: b.toolResult.toolUseId };
}

export const textoRuta = (id) => ({
  id,
  porque: 'Aparece porque dijiste que te interesa algo parecido.',
  ojo: 'Las salidas laborales no dicen cuánta demanda hay.',
  siguientePaso: 'Pregúntale a un docente qué sabe de esta ruta.',
  preguntasParaCasa: ['¿Qué piensan de esta ruta?'],
});
