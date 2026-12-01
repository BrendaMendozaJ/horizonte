// Adaptador HTTP delgado (Node `http`, sin librerías). Escucha SOLO en 127.0.0.1.
// Reglas: sin CORS (solo mismo origen, vía el proxy de Vite), JSON obligatorio, tamaño limitado,
// y el registro guarda método, ruta, estado y duración; nunca el contenido de las conversaciones.
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { crearApi } from './api/manejadores.js';
import { cargarCatalogo } from './dominio/catalogo.js';
import { cargarPerfilesEjemplo } from './dominio/perfiles.js';
import { crearModelo } from './modelo/index.js';

export const PUERTO_POR_DEFECTO = 8787;
const MAX_CUERPO_BYTES = 64 * 1024;
const HOSTS_PERMITIDOS = new Set(['127.0.0.1', 'localhost', '[::1]']);

const RUTAS = {
  'GET /api/salud': (api) => api.salud(),
  'GET /api/inicio': (api) => api.inicio(),
  'POST /api/chat': (api, cuerpo) => api.chat(cuerpo),
  'POST /api/rutas': (api, cuerpo) => api.rutas(cuerpo),
};
const RUTAS_CONOCIDAS = new Set(Object.keys(RUTAS).map((k) => k.split(' ')[1]));

const hostDe = (cabecera) => String(cabecera ?? '').replace(/:\d+$/, '').toLowerCase();

class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}

function leerCuerpo(req, limite) {
  return new Promise((ok, fallo) => {
    const partes = [];
    let total = 0;
    req.on('data', (parte) => {
      if (total > limite) return; // ya se rechazó: el resto se descarta sin guardarlo
      total += parte.length;
      if (total > limite) {
        partes.length = 0;
        fallo(new ErrorHttp(413, 'El mensaje es demasiado grande.'));
        return;
      }
      partes.push(parte);
    });
    req.on('end', () => ok(Buffer.concat(partes).toString('utf8')));
    req.on('error', () => fallo(new ErrorHttp(400, 'No pude leer el mensaje.')));
  });
}

export function crearServidor(api, { log = (x) => console.log(JSON.stringify(x)), maxCuerpoBytes = MAX_CUERPO_BYTES } = {}) {
  return http.createServer(async (req, res) => {
    const inicio = Date.now();
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const ruta = url.pathname;
    let status = 500;

    const responder = (codigo, cuerpo) => {
      status = codigo;
      const texto = JSON.stringify(cuerpo);
      res.writeHead(codigo, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        ...(codigo === 413 ? { connection: 'close' } : {}),
      });
      res.end(texto);
    };
    const fallar = (codigo, mensaje) => responder(codigo, { tipo: 'error', mensaje });

    try {
      if (!HOSTS_PERMITIDOS.has(hostDe(req.headers.host))) return fallar(403, 'Acceso no permitido.');
      const manejador = RUTAS[`${req.method} ${ruta}`];
      if (!manejador) {
        if (RUTAS_CONOCIDAS.has(ruta)) return fallar(405, 'Ese método no está permitido aquí.');
        return fallar(404, 'No encontré lo que buscas.');
      }
      let cuerpo;
      if (req.method === 'POST') {
        if (!String(req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')) {
          return fallar(415, 'El mensaje debe enviarse como JSON.');
        }
        const texto = await leerCuerpo(req, maxCuerpoBytes);
        try {
          cuerpo = JSON.parse(texto);
        } catch {
          return fallar(400, 'El mensaje no tiene un formato válido.');
        }
      }
      const r = await manejador(api, cuerpo);
      responder(r.status, r.cuerpo);
    } catch (e) {
      if (e instanceof ErrorHttp) fallar(e.status, e.message);
      else fallar(500, 'Algo salió mal de nuestro lado. Inténtalo de nuevo.');
    } finally {
      log({ metodo: req.method, ruta, estado: status, ms: Date.now() - inicio });
    }
  });
}

async function iniciar() {
  const puerto = Number(process.env.PUERTO) || PUERTO_POR_DEFECTO;
  const catalogo = cargarCatalogo();
  const modelo = await crearModelo({ modo: process.env.MODO_IA || 'simulado', catalogo, log: (x) => console.log(JSON.stringify(x)) });
  const api = crearApi({ catalogo, ejemplos: cargarPerfilesEjemplo(catalogo), modelo, log: (x) => console.log(JSON.stringify(x)) });
  const servidor = crearServidor(api);
  servidor.listen(puerto, '127.0.0.1', () => {
    console.log(`Horizonte API en http://127.0.0.1:${puerto} (modo ${modelo.modo})`);
  });
  const cerrar = () => servidor.close(() => process.exit(0));
  process.on('SIGINT', cerrar);
  process.on('SIGTERM', cerrar);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  iniciar().catch((e) => {
    console.error(`No se pudo iniciar el backend: ${e.message}`);
    process.exit(1);
  });
}
