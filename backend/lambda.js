// Adaptador para AWS Lambda detrás de API Gateway (HTTP API, formato 2.0). Es el mismo contrato que backend/server.js:
// mismas rutas (RUTAS), JSON obligatorio, tamaño limitado y un registro solo con método, ruta, estado y duración.
// Diferencias con el servidor local:
//  - El agente tiene un plazo de 25 s (API Gateway corta la integración a los 30 s; en local son 45 s).
//  - La voz queda apagada: /api/voz responde { disponible: false } y las demás rutas de voz no existen.
//  - Las credenciales de AWS son las del rol de la Lambda (mínimo privilegio); no hay claves en el código ni en el paquete.
import { crearApi } from './api/manejadores.js';
import { cargarCatalogo } from './dominio/catalogo.js';
import { cargarPerfilesEjemplo } from './dominio/perfiles.js';
import { crearModelo } from './modelo/index.js';
import { RUTAS } from './server.js';

export const PLAZO_LAMBDA_MS = 25000;
const MAX_CUERPO_BYTES = 64 * 1024;
const RUTAS_CONOCIDAS = new Set([...Object.keys(RUTAS).map((k) => k.split(' ')[1]), '/api/voz']);

const registrar = (x) => console.log(JSON.stringify(x));
const respuesta = (statusCode, cuerpo) => ({
  statusCode,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  body: JSON.stringify(cuerpo),
});
const falla = (statusCode, mensaje) => respuesta(statusCode, { tipo: 'error', mensaje });

/** Arma la API una sola vez por contenedor (el catálogo y el cliente de Bedrock se reutilizan entre pedidos). */
let apiLista;
async function apiPorDefecto(env = process.env) {
  apiLista ??= (async () => {
    const catalogo = cargarCatalogo();
    const modelo = await crearModelo({ modo: env.MODO_IA || 'simulado', catalogo, env, log: registrar, plazoMs: PLAZO_LAMBDA_MS });
    return crearApi({ catalogo, ejemplos: cargarPerfilesEjemplo(catalogo), modelo, log: registrar });
  })();
  return apiLista;
}

/** @param crear (solo para pruebas) devuelve la API a usar. */
export function crearManejador({ crear = apiPorDefecto, log = registrar } = {}) {
  return async (evento) => {
    const inicio = Date.now();
    const metodo = String(evento?.requestContext?.http?.method ?? 'GET').toUpperCase();
    const ruta = String(evento?.rawPath ?? '/');
    let r;
    try {
      const clave = `${metodo} ${ruta}`;
      if (clave === 'GET /api/voz') r = respuesta(200, { tipo: 'voz', disponible: false });
      else if (!RUTAS[clave]) r = RUTAS_CONOCIDAS.has(ruta) ? falla(405, 'Ese método no está permitido aquí.') : falla(404, 'No encontré lo que buscas.');
      else {
        let cuerpo;
        if (metodo === 'POST') {
          const tipo = String(evento?.headers?.['content-type'] ?? '').toLowerCase();
          if (!tipo.startsWith('application/json')) r = falla(415, 'El mensaje debe enviarse como JSON.');
          else {
            const crudo = evento?.isBase64Encoded ? Buffer.from(String(evento.body ?? ''), 'base64') : Buffer.from(String(evento?.body ?? ''), 'utf8');
            if (crudo.length > MAX_CUERPO_BYTES) r = falla(413, 'El mensaje es demasiado grande.');
            else {
              try {
                cuerpo = JSON.parse(crudo.toString('utf8'));
              } catch {
                r = falla(400, 'El mensaje no tiene un formato válido.');
              }
            }
          }
        }
        if (!r) {
          const api = await crear();
          const salida = await RUTAS[clave](api, cuerpo);
          r = respuesta(salida.status, salida.cuerpo);
        }
      }
    } catch {
      r = falla(500, 'Algo salió mal de nuestro lado. Inténtalo de nuevo.');
    }
    log({ metodo, ruta, estado: r.statusCode, ms: Date.now() - inicio });
    return r;
  };
}

export const handler = crearManejador();
