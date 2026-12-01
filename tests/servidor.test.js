// Prueba el adaptador HTTP real, solo en 127.0.0.1 y en un puerto libre.
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { crearServidor } from '../backend/server.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const lineas = [];
const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
const servidor = crearServidor(api, { log: (x) => lineas.push(JSON.stringify(x)), maxCuerpoBytes: 20000 });
let base;
let puerto;

beforeAll(async () => {
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  puerto = servidor.address().port;
  base = `http://127.0.0.1:${puerto}`;
});
afterAll(() => new Promise((ok) => servidor.close(ok)));

const json = (cuerpo) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });

/** fetch no deja cambiar "Host", así que para esa prueba se usa http.request. */
const conHost = (host) =>
  new Promise((ok, fallo) => {
    const req = http.request({ host: '127.0.0.1', port: puerto, path: '/api/salud', headers: { host } }, (res) => {
      res.resume();
      res.on('end', () => ok(res.statusCode));
    });
    req.on('error', fallo);
    req.end();
  });

describe('servidor HTTP', () => {
  it('escucha solo en 127.0.0.1', () => {
    expect(servidor.address().address).toBe('127.0.0.1');
  });

  it('GET /api/salud responde ok', async () => {
    const r = await fetch(`${base}/api/salud`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ estado: 'ok', modo: 'simulado' });
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('access-control-allow-origin')).toBeNull(); // sin CORS: solo el mismo origen
  });

  it('POST /api/chat y /api/rutas funcionan de punta a punta por HTTP', async () => {
    const chat = await fetch(`${base}/api/chat`, json({ mensajes: [], perfil: {} }));
    expect(chat.status).toBe(200);
    expect((await chat.json()).tipo).toBe('pregunta');

    const sin = await fetch(`${base}/api/rutas`, json({ perfil: ejemplo('P03') }));
    expect(sin.status).toBe(400);

    const rutas = await fetch(`${base}/api/rutas`, json({ perfil: { ...ejemplo('P03'), confirmado: true } }));
    const cuerpo = await rutas.json();
    expect(rutas.status).toBe(200);
    expect(cuerpo.rutas.length).toBeGreaterThanOrEqual(3);
  });

  it('rutas desconocidas dan 404 y métodos equivocados 405', async () => {
    expect((await fetch(`${base}/api/otra`)).status).toBe(404);
    expect((await fetch(`${base}/api/chat`)).status).toBe(405);
    expect((await fetch(`${base}/api/salud`, { method: 'POST' })).status).toBe(405);
  });

  it('exige JSON: sin content-type correcto responde 415', async () => {
    const r = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' });
    expect(r.status).toBe(415);
    expect((await r.json()).tipo).toBe('error');
  });

  it('un JSON roto da 400 con un mensaje claro', async () => {
    const r = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{no es json' });
    expect(r.status).toBe(400);
    expect((await r.json()).tipo).toBe('error');
  });

  it('un cuerpo demasiado grande da 413', async () => {
    const r = await fetch(`${base}/api/chat`, json({ mensajes: [], perfil: {}, relleno: 'x'.repeat(30000) }));
    expect(r.status).toBe(413);
  });

  it('rechaza un Host que no sea local (protección contra DNS rebinding)', async () => {
    expect(await conHost('evil.example.com')).toBe(403);
    expect(await conHost(`localhost:${puerto}`)).toBe(200);
    expect(await conHost(`127.0.0.1:${puerto}`)).toBe(200);
  });

  it('el registro guarda método, ruta, estado y duración, y nada de lo que escribe el estudiante', async () => {
    await fetch(`${base}/api/chat`, json({ mensajes: [{ rol: 'estudiante', texto: 'mi clave es MANGO99' }], perfil: {} }));
    const todo = lineas.join('\n');
    expect(todo).toContain('/api/chat');
    expect(todo).not.toContain('MANGO99');
    expect(JSON.parse(lineas.at(-1))).toEqual({ metodo: 'POST', ruta: '/api/chat', estado: 200, ms: expect.any(Number) });
  });
});
