// Adaptador HTTP delgado (Node `http`, sin librerías). Escucha SOLO en 127.0.0.1.
// Reglas: sin CORS (solo mismo origen, vía el proxy de Vite), JSON obligatorio, tamaño limitado,
// y el registro guarda método, ruta, estado y duración; nunca el contenido de las conversaciones.
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { crearApi } from './api/manejadores.js';
import { cargarCatalogo } from './dominio/catalogo.js';
import { cargarPerfilesEjemplo } from './dominio/perfiles.js';
import { crearModelo } from './modelo/index.js';
import { ErrorVoz, MAX_AUDIO_BYTES, claveDelEntorno, crearVoz } from './voz/sol.js';

export const PUERTO_POR_DEFECTO = 8787;
const MAX_CUERPO_BYTES = 64 * 1024;
const HOSTS_PERMITIDOS = new Set(['127.0.0.1', 'localhost', '[::1]']);

export const RUTAS = {
  'GET /api/salud': (api) => api.salud(),
  'GET /api/inicio': (api) => api.inicio(),
  'GET /api/catalogo': (api) => api.catalogo(), // «Explorar qué hay»: el catálogo, sin modelo y sin datos del estudiante
  'GET /api/universidades': (api) => api.universidades(), // «Dónde estudiar»: universidades licenciadas, igual de simple
  'POST /api/chat': (api, cuerpo) => api.chat(cuerpo),
  'POST /api/rutas': (api, cuerpo) => api.rutas(cuerpo),
};
// Voz (Sol): rutas aparte porque no son JSON de ida y vuelta (una devuelve audio y la otra recibe audio).
const RUTAS_VOZ = new Set(['GET /api/voz', 'POST /api/voz/leer', 'POST /api/voz/transcribir']);
const RUTAS_CONOCIDAS = new Set([...Object.keys(RUTAS), ...RUTAS_VOZ].map((k) => k.split(' ')[1]));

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
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', () => fallo(new ErrorHttp(400, 'No pude leer el mensaje.')));
  });
}

export function crearServidor(api, { log = (x) => console.log(JSON.stringify(x)), maxCuerpoBytes = MAX_CUERPO_BYTES, voz = crearVoz() } = {}) {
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

    const tipoCuerpo = String(req.headers['content-type'] ?? '').toLowerCase();
    const leerJson = async () => {
      if (!tipoCuerpo.startsWith('application/json')) throw new ErrorHttp(415, 'El mensaje debe enviarse como JSON.');
      try {
        return JSON.parse((await leerCuerpo(req, maxCuerpoBytes)).toString('utf8'));
      } catch (e) {
        if (e instanceof ErrorHttp) throw e;
        throw new ErrorHttp(400, 'El mensaje no tiene un formato válido.');
      }
    };

    try {
      if (!HOSTS_PERMITIDOS.has(hostDe(req.headers.host))) return fallar(403, 'Acceso no permitido.');
      const clave = `${req.method} ${ruta}`;
      if (RUTAS_VOZ.has(clave)) {
        if (clave === 'GET /api/voz') return responder(200, { tipo: 'voz', disponible: voz.disponible });
        if (clave === 'POST /api/voz/leer') {
          const cuerpo = await leerJson();
          const { audio, tipo } = await voz.leer(cuerpo?.texto);
          status = 200;
          res.writeHead(200, { 'content-type': tipo, 'content-length': audio.length, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
          return res.end(audio);
        }
        // POST /api/voz/transcribir: el cuerpo es el audio tal cual (audio/webm, audio/mp4…). No se guarda.
        if (!tipoCuerpo.startsWith('audio/')) return fallar(415, 'El audio debe enviarse como audio.');
        const audio = await leerCuerpo(req, MAX_AUDIO_BYTES);
        const { texto } = await voz.transcribir(audio, tipoCuerpo);
        return responder(200, { tipo: 'transcripcion', texto });
      }
      const manejador = RUTAS[clave];
      if (!manejador) {
        if (RUTAS_CONOCIDAS.has(ruta)) return fallar(405, 'Ese método no está permitido aquí.');
        return fallar(404, 'No encontré lo que buscas.');
      }
      const cuerpo = req.method === 'POST' ? await leerJson() : undefined;
      const r = await manejador(api, cuerpo);
      responder(r.status, r.cuerpo);
    } catch (e) {
      if (e instanceof ErrorHttp || e instanceof ErrorVoz) fallar(e.status, e.message);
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
  const voz = crearVoz({ clave: claveDelEntorno() });
  const servidor = crearServidor(api, { voz });
  servidor.listen(puerto, '127.0.0.1', () => {
    console.log(`Horizonte API en http://127.0.0.1:${puerto} (modo ${modelo.modo}, voz ${voz.disponible ? 'encendida' : 'apagada'})`);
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
