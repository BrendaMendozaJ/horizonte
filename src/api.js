// Cliente de la API. Solo habla con el propio servidor (/api/...), nunca con otros.
// Si algo falla, lanza un error con un mensaje honesto en español: nunca se inventa una respuesta.

// Más que el plazo total del agente en el servidor (45 s): si no, el navegador se rinde mientras el servidor sigue gastando.
export const ESPERA_MAXIMA_MS = 60000;

export class ErrorApi extends Error {}

async function pedir(ruta, opciones = {}) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MAXIMA_MS);
  try {
    const respuesta = await fetch(ruta, { ...opciones, signal: control.signal });
    const cuerpo = await respuesta.json().catch(() => null);
    if (!respuesta.ok || !cuerpo || cuerpo.tipo === 'error') {
      throw new ErrorApi(cuerpo?.mensaje ?? 'No pude entender la respuesta. Inténtalo de nuevo.');
    }
    return cuerpo;
  } catch (e) {
    if (e instanceof ErrorApi) throw e;
    if (e?.name === 'AbortError') throw new ErrorApi('La respuesta tardó demasiado. Inténtalo de nuevo.');
    throw new ErrorApi('No pude conectarme. Revisa tu conexión a internet e inténtalo de nuevo.');
  } finally {
    clearTimeout(reloj);
  }
}

const enJson = (cuerpo) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });

export const obtenerInicio = () => pedir('/api/inicio');
export const obtenerCatalogo = () => pedir('/api/catalogo'); // solo al entrar a «Explorar qué hay»
export const obtenerUniversidades = () => pedir('/api/universidades'); // solo al entrar a «Dónde estudiar»
export const enviarChat = (mensajes, perfil) => pedir('/api/chat', enJson({ mensajes, perfil }));
export const pedirRutas = (perfil) => pedir('/api/rutas', enJson({ perfil }));
