// Voz en el navegador: habla SOLO con nuestro servidor (/api/voz/...). La clave de Sol nunca llega aquí.
// Escuchar: graba con el micrófono, envía el audio y devuelve el texto. NO lo envía al chat: el estudiante lo revisa.

export const MAX_GRABACION_MS = 30000; // 30 s por mensaje: alcanza para una respuesta y limita el audio que sale

export class ErrorVozCliente extends Error {}

async function pedir(ruta, opciones) {
  let r;
  try {
    r = await fetch(ruta, { ...opciones, signal: AbortSignal.timeout(30000) });
  } catch {
    throw new ErrorVozCliente('No pude conectarme con la voz. Puedes seguir escribiendo.');
  }
  return r;
}

const mensajeDe = async (r) => (await r.json().catch(() => null))?.mensaje ?? 'La voz falló. Puedes seguir escribiendo.';

/** ¿La voz está encendida en el servidor y el navegador puede grabar? */
export async function estadoVoz() {
  try {
    const r = await fetch('/api/voz');
    const c = await r.json();
    const puedeGrabar = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
    return { leer: c?.disponible === true, escuchar: c?.disponible === true && puedeGrabar };
  } catch {
    return { leer: false, escuchar: false };
  }
}

let audioActual = null;

/** Lee en voz alta un texto de Horizonte. Si ya sonaba otro, lo detiene. */
export async function leerEnVoz(texto) {
  detenerLectura();
  const r = await pedir('/api/voz/leer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texto }) });
  if (!r.ok) throw new ErrorVozCliente(await mensajeDe(r));
  const url = URL.createObjectURL(await r.blob());
  const audio = new Audio(url);
  audioActual = audio;
  audio.addEventListener('ended', () => URL.revokeObjectURL(url), { once: true });
  await audio.play();
  return audio;
}

export function detenerLectura() {
  if (audioActual) {
    audioActual.pause();
    audioActual = null;
  }
}

/** Envía un audio grabado y devuelve el texto. */
export async function transcribir(blob) {
  const tipo = (blob.type || 'audio/webm').split(';')[0];
  const r = await pedir('/api/voz/transcribir', { method: 'POST', headers: { 'content-type': tipo }, body: blob });
  if (!r.ok) throw new ErrorVozCliente(await mensajeDe(r));
  const c = await r.json();
  return typeof c?.texto === 'string' ? c.texto : '';
}

/**
 * Empieza a grabar. Devuelve { detener } : al detener, entrega el audio (Blob). Se detiene solo a los 30 s.
 * El micrófono se libera al terminar (el navegador deja de mostrar que está grabando).
 */
export async function empezarGrabacion() {
  let flujo;
  try {
    flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    throw new ErrorVozCliente('No pude usar el micrófono. Revisa el permiso del navegador o escribe tu respuesta.');
  }
  const tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported?.(t)) ?? '';
  const grabadora = new MediaRecorder(flujo, tipo ? { mimeType: tipo } : undefined);
  const partes = [];
  grabadora.addEventListener('dataavailable', (e) => e.data.size && partes.push(e.data));
  const terminado = new Promise((ok) => {
    grabadora.addEventListener('stop', () => {
      flujo.getTracks().forEach((t) => t.stop());
      ok(new Blob(partes, { type: grabadora.mimeType || tipo || 'audio/webm' }));
    }, { once: true });
  });
  grabadora.start();
  const reloj = setTimeout(() => grabadora.state === 'recording' && grabadora.stop(), MAX_GRABACION_MS);
  return {
    terminado,
    detener() {
      clearTimeout(reloj);
      if (grabadora.state === 'recording') grabadora.stop();
      return terminado;
    },
  };
}
