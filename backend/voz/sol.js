// Voz con Sol (https://www.buildsol.ai/docs): leer en voz alta (texto → voz) y escuchar (voz → texto).
// Reglas:
//  - La clave vive SOLO en el servidor (SOL_API_KEY, o SOL_STUDIO_API_KEY). Nunca llega al navegador.
//  - No se guarda ni se registra el audio ni el texto: solo se reenvía a Sol y se devuelve la respuesta.
//  - Leer en voz alta solo recibe textos de Horizonte; escuchar devuelve el texto al cuadro de respuesta SIN enviarlo:
//    el estudiante lo revisa y, al enviarlo, pasa por los mismos filtros (datos personales y riesgo) que lo escrito.
//  - Sin clave, la voz queda apagada (la pantalla no muestra los botones). No hay voz "simulada": no se inventa audio.

const BASE = 'https://api.buildsol.ai';
// Voz pedida por el equipo: «Colombia · Female · Middle-aged» (GET /v1/voices?country=CO&gender=female&age=middle_aged).
export const VOZ_POR_DEFECTO = 'v_bm7q8x87psagdn';
export const MODELO_TRANSCRIPCION = 'sol-transcribe-v1';
export const MAX_CARACTERES_LEER = 1500; // Sol acepta hasta 3000 por pedido; cada carácter consume saldo
export const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // ~1 minuto de voz del navegador sobra; Sol acepta hasta 25 MB
export const MAX_TEXTO_TRANSCRITO = 1000; // igual que el cuadro de respuesta del chat
export const ESPERA_MS = 20000;
export const TIPOS_AUDIO = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/flac'];

const EXTENSION = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/flac': 'flac' };

export class ErrorVoz extends Error {
  constructor(status, mensaje, codigo = 'voz') {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }
}

/** Tipo de audio sin parámetros ("audio/webm;codecs=opus" → "audio/webm"), o null si no es uno aceptado. */
export function tipoAudio(cabecera) {
  const t = String(cabecera ?? '').split(';')[0].trim().toLowerCase();
  return TIPOS_AUDIO.includes(t) ? t : null;
}

/** Mensaje honesto en español según el error de Sol. Nunca se muestra el detalle técnico al estudiante. */
function errorDesdeSol(status) {
  if (status === 401 || status === 403) return new ErrorVoz(503, 'La voz no está disponible ahora. Puedes seguir escribiendo.', 'acceso');
  if (status === 402) return new ErrorVoz(503, 'La voz no está disponible ahora (se acabó el saldo). Puedes seguir escribiendo.', 'saldo');
  if (status === 413) return new ErrorVoz(413, 'El audio es demasiado largo. Intenta con un mensaje más corto.', 'largo');
  if (status === 429) return new ErrorVoz(503, 'Hay muchos pedidos de voz ahora. Espera un momento e inténtalo de nuevo.', 'limite');
  if (status === 400) return new ErrorVoz(400, 'No pude procesar ese audio. Inténtalo de nuevo o escribe tu respuesta.', 'invalido');
  return new ErrorVoz(502, 'La voz falló. Inténtalo de nuevo o escribe tu respuesta.', 'sol');
}

/**
 * @param {{ clave?: string, vozId?: string, fetch?: typeof fetch, esperaMs?: number }} opciones
 */
export function crearVoz({ clave, vozId = VOZ_POR_DEFECTO, fetch: pedir = globalThis.fetch, esperaMs = ESPERA_MS } = {}) {
  const disponible = typeof clave === 'string' && clave.trim().length > 0;
  const cabeceras = disponible ? { authorization: `Bearer ${clave.trim()}` } : {};

  async function llamar(ruta, opciones) {
    if (!disponible) throw new ErrorVoz(503, 'La voz no está disponible. Puedes seguir escribiendo.', 'apagada');
    let r;
    try {
      r = await pedir(BASE + ruta, { ...opciones, headers: { ...cabeceras, ...opciones.headers }, signal: AbortSignal.timeout(esperaMs) });
    } catch (e) {
      if (e?.name === 'TimeoutError' || e?.name === 'AbortError') throw new ErrorVoz(504, 'La voz tardó demasiado. Inténtalo de nuevo o escribe tu respuesta.', 'tiempo');
      throw new ErrorVoz(502, 'No pude conectarme con el servicio de voz. Puedes seguir escribiendo.', 'red');
    }
    if (!r.ok) throw errorDesdeSol(r.status);
    return r;
  }

  return {
    disponible,

    /** Texto de Horizonte → audio mp3 (Buffer). */
    async leer(texto) {
      const limpio = typeof texto === 'string' ? texto.replace(/\s+/g, ' ').trim() : '';
      if (!limpio) throw new ErrorVoz(400, 'No hay texto para leer.', 'vacio');
      if (limpio.length > MAX_CARACTERES_LEER) throw new ErrorVoz(413, 'El texto es demasiado largo para leerlo en voz alta.', 'largo');
      const r = await llamar('/v1/text-to-speech', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: limpio, voice_id: vozId, output_format: 'mp3', speed: 1.0 }),
      });
      const audio = Buffer.from(await r.arrayBuffer());
      if (audio.length === 0) throw new ErrorVoz(502, 'La voz falló. Inténtalo de nuevo o escribe tu respuesta.', 'vacio');
      return { audio, tipo: 'audio/mpeg' };
    },

    /** Audio del estudiante (Buffer) → texto en español. El audio no se guarda en ningún lado. */
    async transcribir(audio, tipo) {
      const t = tipoAudio(tipo);
      if (!t) throw new ErrorVoz(415, 'Ese formato de audio no se puede usar.', 'formato');
      if (!audio?.length) throw new ErrorVoz(400, 'No llegó audio. Inténtalo de nuevo.', 'vacio');
      if (audio.length > MAX_AUDIO_BYTES) throw new ErrorVoz(413, 'El audio es demasiado largo. Intenta con un mensaje más corto.', 'largo');
      const form = new FormData();
      form.append('file', new Blob([audio], { type: t }), `voz.${EXTENSION[t]}`);
      form.append('model', MODELO_TRANSCRIPCION);
      form.append('language', 'es');
      form.append('transcription_style', 'clean');
      const r = await llamar('/v1/audio/transcriptions', { method: 'POST', body: form, headers: {} });
      const cuerpo = await r.json().catch(() => null);
      const texto = typeof cuerpo?.text === 'string' ? cuerpo.text.replace(/\s+/g, ' ').trim() : null;
      if (texto === null) throw new ErrorVoz(502, 'La voz falló. Inténtalo de nuevo o escribe tu respuesta.', 'respuesta');
      return { texto: texto.slice(0, MAX_TEXTO_TRANSCRITO) };
    },
  };
}

/** Clave desde el entorno: SOL_API_KEY (nombre de la documentación) o SOL_STUDIO_API_KEY. */
export const claveDelEntorno = (env = process.env) => env.SOL_API_KEY || env.SOL_STUDIO_API_KEY || '';
