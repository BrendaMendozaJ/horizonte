// Adaptador para AWS Lambda detrás de API Gateway (HTTP API, formato 2.0). Es el mismo contrato que backend/server.js:
// mismas rutas (RUTAS), JSON obligatorio, tamaño limitado y un registro solo con método, ruta, estado y duración.
// Diferencias con el servidor local:
//  - El agente tiene un plazo de 25 s (API Gateway corta la integración a los 30 s; en local son 45 s).
//  - La voz queda apagada: /api/voz responde { disponible: false } y las demás rutas de voz no existen.
//  - Las credenciales de AWS son las del rol de la Lambda (mínimo privilegio); no hay claves en el código ni en el paquete.
//  - Límite de tokens por persona y por hora en /api/chat y /api/rutas (backend/api/cuota.js), guardado en DynamoDB sin la IP.
import { crearApi } from './api/manejadores.js';
import { cargarCatalogo } from './dominio/catalogo.js';
import { cargarPerfilesEjemplo } from './dominio/perfiles.js';
import { crearModelo } from './modelo/index.js';
import { RUTAS } from './server.js';
import { TEXTO_LIMITE, crearCuotaDynamo, personaDe } from './api/cuota.js';

export const PLAZO_LAMBDA_MS = 25000;
const MAX_CUERPO_BYTES = 64 * 1024;
const RUTAS_CONOCIDAS = new Set([...Object.keys(RUTAS).map((k) => k.split(' ')[1]), '/api/voz']);
const RUTAS_CON_IA = new Set(['POST /api/chat', 'POST /api/rutas']);

/** Suma los tokens del pedido en curso (una Lambda atiende un pedido a la vez, así que alcanza con un contador por contenedor). */
export function crearMedidor() {
  let total = 0;
  return {
    reiniciar: () => (total = 0),
    total: () => total,
    anotar: (x) => {
      if (x?.evento === 'modelo') total += (Number(x.tokensEntrada) || 0) + (Number(x.tokensSalida) || 0);
    },
  };
}
const medidorGlobal = crearMedidor();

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
    const conMedidor = (x) => {
      medidorGlobal.anotar(x);
      registrar(x);
    };
    const modelo = await crearModelo({ modo: env.MODO_IA || 'simulado', catalogo, env, log: conMedidor, plazoMs: PLAZO_LAMBDA_MS });
    return crearApi({ catalogo, ejemplos: cargarPerfilesEjemplo(catalogo), modelo, log: registrar });
  })();
  return apiLista;
}

/** Cuota en DynamoDB si hay tabla configurada (CUOTA_TABLA y CUOTA_SAL); si no, sin límite por persona (desarrollo). */
let cuotaLista;
async function cuotaPorDefecto(env = process.env) {
  if (!env.CUOTA_TABLA) return null;
  cuotaLista ??= (async () => {
    const sdk = await import('@aws-sdk/client-dynamodb');
    return crearCuotaDynamo({ tabla: env.CUOTA_TABLA, sal: env.CUOTA_SAL, cliente: new sdk.DynamoDBClient({}), comandos: sdk, log: registrar });
  })();
  return cuotaLista;
}

/** @param crear, cuota, medidor (solo para pruebas) la API, el límite por persona y el contador de tokens a usar. */
export function crearManejador({ crear = apiPorDefecto, log = registrar, cuota = cuotaPorDefecto, medidor = medidorGlobal } = {}) {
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
          const limite = RUTAS_CON_IA.has(clave) ? await cuota() : null;
          const persona = limite ? personaDe(evento) : null;
          if (limite && (await limite.agotada(persona))) {
            r = falla(429, TEXTO_LIMITE);
            log({ evento: 'cuota_agotada' });
          } else {
            medidor.reiniciar();
            const salida = await RUTAS[clave](api, cuerpo);
            if (limite) await limite.sumar(persona, medidor.total());
            r = respuesta(salida.status, salida.cuerpo);
          }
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
