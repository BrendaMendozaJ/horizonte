// Bucle manual de herramientas sobre Converse, con los límites de ARQUITECTURA:
//  - máximo 5 llamadas al modelo por solicitud;
//  - no se depende de tool choice forzado ni de salidas estructuradas: se VALIDA y se reintenta UNA vez
//    indicando el error; si vuelve a fallar, error honesto;
//  - solo se registran cifras (tokens, latencia, herramientas, código de error), nunca texto.

import { motivoDeTextoNoMostrable } from '../dominio/textoVisible.js';

export const MAX_LLAMADAS = 5;
export const MAX_CORRECCIONES = 1;
// Plazo total por solicitud (el navegador espera más que esto: ver src/api.js). Cada llamada recibe como tope lo que queda.
export const PLAZO_TOTAL_MS = 45000;
const MAX_TEXTO = 1000;
const PRIORIDAD_DE_FIN = { riesgo: 0, confirmar: 1, pregunta: 2, rutas: 3 };

const MENSAJES = {
  modelo: 'No pude hablar con el modelo de IA.',
  limite: 'El agente usó demasiadas llamadas sin terminar.',
  plazo: 'El agente tardó demasiado.',
  salida_invalida: 'El modelo devolvió una respuesta que no se puede usar.',
};

/** Error del agente: lleva un código estable y un mensaje genérico, sin detalles del proveedor. */
export class ErrorAgente extends Error {
  constructor(codigo) {
    super(MENSAJES[codigo] ?? 'Falla del agente.');
    this.name = 'ErrorAgente';
    this.codigo = codigo;
  }
}

// Solo el NOMBRE del error del proveedor y solo si está en esta lista (el mensaje puede traer ARN o datos de la cuenta). Sirve para que
// `npm run eval` se detenga ante un error de acceso, y para entender fallas sin guardar texto.
const ERRORES_CONOCIDOS = new Set([
  'AccessDeniedException', 'UnrecognizedClientException', 'ExpiredTokenException', 'CredentialsProviderError', 'UnauthorizedException',
  'ThrottlingException', 'ServiceQuotaExceededException', 'ValidationException', 'ResourceNotFoundException', 'ModelNotReadyException',
  'ModelTimeoutException', 'ModelErrorException', 'InternalServerException', 'ServiceUnavailableException', 'TimeoutError', 'AbortError',
]);
export const nombreSeguroDeError = (e) => (ERRORES_CONOCIDOS.has(e?.name) ? e.name : 'Otro');

const textoDe = (mensaje) => mensaje.content.filter((b) => typeof b?.text === 'string').map((b) => b.text).join('\n').trim();

/**
 * @param aceptaTexto  true: la fase termina con un mensaje de texto (conversar). false: debe terminar con una
 *                     herramienta que devuelva `fin` (presentar_rutas).
 * @returns { texto } o { fin }, más las métricas
 */
export async function ejecutarBucle({ tarea, converse, system, mensajes, herramientas, maxTokens, temperature, aceptaTexto, ignorarTexto = false, registrar = () => {}, plazoMs = PLAZO_TOTAL_MS, ahora = Date.now }) {
  const m = { tarea, llamadas: 0, herramientas: 0, tokensEntrada: 0, tokensSalida: 0, ms: 0, codigoError: null, errorProveedor: null, descartados: 0 };
  const inicio = Date.now();
  const t0 = ahora();
  const conversacion = [...mensajes];
  let correcciones = 0;

  const corregir = (instruccion) => {
    if (correcciones >= MAX_CORRECCIONES) throw new ErrorAgente('salida_invalida');
    correcciones++;
    conversacion.push({ role: 'user', content: [{ text: instruccion }] });
  };

  try {
    for (;;) {
      if (m.llamadas >= MAX_LLAMADAS) throw new ErrorAgente('limite');
      const restante = plazoMs - (ahora() - t0);
      if (restante <= 0) throw new ErrorAgente('plazo');
      m.llamadas++;
      let respuesta;
      try {
        respuesta = await converse({ system, messages: conversacion, toolConfig: herramientas.toolConfig(), maxTokens, temperature, timeoutMs: restante });
      } catch (e) {
        m.errorProveedor = nombreSeguroDeError(e);
        // Si el aviso de tiempo del cliente (AbortSignal.timeout) saltó, es el plazo; quien llama decide qué hacer (la API de rutas usa la plantilla).
        // El mensaje original puede traer ARN o datos de la cuenta: no se propaga.
        throw new ErrorAgente(m.errorProveedor === 'TimeoutError' || m.errorProveedor === 'AbortError' ? 'plazo' : 'modelo');
      }
      m.tokensEntrada += Number(respuesta?.usage?.inputTokens) || 0;
      m.tokensSalida += Number(respuesta?.usage?.outputTokens) || 0;

      const mensaje = respuesta?.output?.message;
      if (mensaje?.role !== 'assistant' || !Array.isArray(mensaje.content)) throw new ErrorAgente('salida_invalida');
      conversacion.push(mensaje);

      const usos = mensaje.content.filter((b) => b?.toolUse);
      if (usos.length) {
        const resultados = [];
        let fin = null;
        for (const { toolUse } of usos) {
          m.herramientas++;
          const r = herramientas.ejecutar(toolUse.name, toolUse.input);
          // Si en un mismo turno terminan varias herramientas, manda la más seria: riesgo > confirmar > pregunta > rutas.
          if (r.fin && (!fin || (PRIORIDAD_DE_FIN[r.fin.tipo] ?? 9) < (PRIORIDAD_DE_FIN[fin.tipo] ?? 9))) fin = r.fin;
          resultados.push({ toolResult: { toolUseId: toolUse.toolUseId, content: [{ text: JSON.stringify(r.datos) }], status: r.estado } });
        }
        if (fin) return { fin, metricas: m };
        conversacion.push({ role: 'user', content: resultados });
        continue;
      }

      const texto = textoDe(mensaje);
      if (respuesta.stopReason !== 'end_turn') {
        corregir('Tu respuesta se cortó o no terminó bien. Responde de nuevo, más corto.');
      } else if (ignorarTexto) {
        // Fase de conversación: el texto del modelo NO se usa (las preguntas salen del banco fijo). No se valida ni se reintenta: se devuelve y se ignora.
        return { texto: '', metricas: m };
      } else if (!aceptaTexto) {
        corregir('No uses texto suelto: termina llamando a la herramienta presentar_rutas con tres o más rutas válidas.');
      } else if (!texto || texto.length > MAX_TEXTO) {
        corregir(!texto ? 'Tu respuesta llegó vacía: escribe una pregunta o un texto.' : `Tu respuesta fue demasiado larga (máximo ${MAX_TEXTO} caracteres): hazla más corta.`);
      } else if (motivoDeTextoNoMostrable(texto)) {
        // Texto con marcas de herramienta, etiquetas o JSON: NUNCA se muestra. Se descarta, se reintenta UNA vez y, si vuelve a pasar,
        // se devuelve `descartado` (sin el texto) para que la API use la pregunta de respaldo o pase a "Esto entendí".
        m.descartados++;
        if (correcciones >= MAX_CORRECCIONES) return { descartado: motivoDeTextoNoMostrable(texto), metricas: m };
        corregir('Tu respuesta trajo marcas de herramienta o de etiquetas (por ejemplo "<functions…>" o llaves). No escribas llamadas a herramientas como texto: usa la función de herramientas, o escribe solo tu pregunta en texto simple.');
      } else {
        return { texto, metricas: m };
      }
    }
  } catch (e) {
    m.codigoError = e instanceof ErrorAgente ? e.codigo : 'interno';
    throw e instanceof ErrorAgente ? e : new ErrorAgente('salida_invalida');
  } finally {
    m.ms = Date.now() - inicio;
    registrar({ ...m });
  }
}
