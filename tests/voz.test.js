// Voz con Sol: se prueba con un fetch falso (sin red ni saldo). Lo importante: la clave no sale del servidor,
// no se inventa audio ni texto, los límites se respetan y los errores son honestos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { crearServidor } from '../backend/server.js';
import { MAX_AUDIO_BYTES, MAX_CARACTERES_LEER, VOZ_POR_DEFECTO, claveDelEntorno, crearVoz, tipoAudio } from '../backend/voz/sol.js';
import { catalogo, ejemplos } from './ayudas.js';

const CLAVE = 'clave-de-prueba-123';

function fetchFalso(respuesta = {}) {
  const llamadas = [];
  const f = async (url, opciones) => {
    llamadas.push({ url, opciones });
    if (respuesta.lanza) throw respuesta.lanza;
    const status = respuesta.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      arrayBuffer: async () => (respuesta.audio ?? new Uint8Array([1, 2, 3])).buffer,
      json: async () => respuesta.json ?? { text: '  me gusta   dibujar ' },
    };
  };
  return { f, llamadas };
}

describe('crearVoz: leer en voz alta', () => {
  it('llama a Sol con la clave en el servidor, la voz colombiana y mp3', async () => {
    const { f, llamadas } = fetchFalso();
    const r = await crearVoz({ clave: CLAVE, fetch: f }).leer('  ¿Qué   te gusta hacer? ');
    expect(r.tipo).toBe('audio/mpeg');
    expect(r.audio.length).toBe(3);
    const { url, opciones } = llamadas[0];
    expect(url).toBe('https://api.buildsol.ai/v1/text-to-speech');
    expect(opciones.headers.authorization).toBe(`Bearer ${CLAVE}`);
    expect(JSON.parse(opciones.body)).toEqual({ text: '¿Qué te gusta hacer?', voice_id: VOZ_POR_DEFECTO, output_format: 'mp3', speed: 1 });
    expect(VOZ_POR_DEFECTO).toBe('v_bm7q8x87psagdn');
  });

  it('rechaza texto vacío o demasiado largo SIN llamar a Sol (no gasta saldo)', async () => {
    const { f, llamadas } = fetchFalso();
    const voz = crearVoz({ clave: CLAVE, fetch: f });
    await expect(voz.leer('   ')).rejects.toMatchObject({ status: 400 });
    await expect(voz.leer('a'.repeat(MAX_CARACTERES_LEER + 1))).rejects.toMatchObject({ status: 413 });
    expect(llamadas).toHaveLength(0);
  });

  it('sin clave la voz está apagada y no llama a nadie', async () => {
    const { f, llamadas } = fetchFalso();
    const voz = crearVoz({ clave: '  ', fetch: f });
    expect(voz.disponible).toBe(false);
    await expect(voz.leer('hola')).rejects.toMatchObject({ status: 503 });
    expect(llamadas).toHaveLength(0);
  });

  it.each([
    [401, 503, /no está disponible/],
    [402, 503, /saldo/],
    [429, 503, /muchos pedidos/],
    [500, 502, /falló/],
  ])('error %i de Sol → %i con mensaje honesto en español', async (deSol, nuestro, mensaje) => {
    const { f } = fetchFalso({ status: deSol });
    const e = await crearVoz({ clave: CLAVE, fetch: f }).leer('hola').catch((x) => x);
    expect(e.status).toBe(nuestro);
    expect(e.message).toMatch(mensaje);
    expect(e.message).not.toContain(CLAVE);
  });

  it('si Sol tarda demasiado, error de tiempo (no se cuelga)', async () => {
    const { f } = fetchFalso({ lanza: Object.assign(new Error('t'), { name: 'TimeoutError' }) });
    await expect(crearVoz({ clave: CLAVE, fetch: f }).leer('hola')).rejects.toMatchObject({ status: 504 });
  });
});

describe('crearVoz: escuchar (voz → texto)', () => {
  it('envía el audio como archivo, en español, y devuelve el texto limpio', async () => {
    const { f, llamadas } = fetchFalso();
    const r = await crearVoz({ clave: CLAVE, fetch: f }).transcribir(Buffer.from([1, 2, 3]), 'audio/webm;codecs=opus');
    expect(r).toEqual({ texto: 'me gusta dibujar' });
    const { url, opciones } = llamadas[0];
    expect(url).toBe('https://api.buildsol.ai/v1/audio/transcriptions');
    expect(opciones.body.get('model')).toBe('sol-transcribe-v1');
    expect(opciones.body.get('language')).toBe('es');
    expect(opciones.body.get('file').type).toBe('audio/webm');
  });

  it('rechaza formatos raros, audio vacío o enorme SIN llamar a Sol', async () => {
    const { f, llamadas } = fetchFalso();
    const voz = crearVoz({ clave: CLAVE, fetch: f });
    await expect(voz.transcribir(Buffer.from([1]), 'text/plain')).rejects.toMatchObject({ status: 415 });
    await expect(voz.transcribir(Buffer.alloc(0), 'audio/webm')).rejects.toMatchObject({ status: 400 });
    await expect(voz.transcribir(Buffer.alloc(MAX_AUDIO_BYTES + 1), 'audio/webm')).rejects.toMatchObject({ status: 413 });
    expect(llamadas).toHaveLength(0);
  });

  it('si Sol no devuelve texto, es un error (no se inventa una transcripción)', async () => {
    const { f } = fetchFalso({ json: { foo: 1 } });
    await expect(crearVoz({ clave: CLAVE, fetch: f }).transcribir(Buffer.from([1]), 'audio/webm')).rejects.toMatchObject({ status: 502 });
  });

  it('el texto transcrito se corta al tamaño del cuadro de respuesta', async () => {
    const { f } = fetchFalso({ json: { text: 'a'.repeat(5000) } });
    const r = await crearVoz({ clave: CLAVE, fetch: f }).transcribir(Buffer.from([1]), 'audio/mp4');
    expect(r.texto).toHaveLength(1000);
  });
});

describe('ayudas', () => {
  it('tipoAudio acepta los formatos del navegador y descarta el resto', () => {
    expect(tipoAudio('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(tipoAudio('audio/mp4')).toBe('audio/mp4');
    expect(tipoAudio('application/json')).toBe(null);
  });
  it('la clave sale de SOL_API_KEY o de SOL_STUDIO_API_KEY', () => {
    expect(claveDelEntorno({ SOL_API_KEY: 'a' })).toBe('a');
    expect(claveDelEntorno({ SOL_STUDIO_API_KEY: 'b' })).toBe('b');
    expect(claveDelEntorno({})).toBe('');
  });
});

describe('servidor: rutas de voz', () => {
  const lineas = [];
  const { f } = fetchFalso();
  const voz = crearVoz({ clave: CLAVE, fetch: f });
  const servidor = crearServidor(crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} }), { log: (x) => lineas.push(x), voz });
  const apagado = crearServidor(crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} }), { log: () => {}, voz: crearVoz({}) });
  let base;
  let baseApagado;
  beforeAll(async () => {
    await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
    await new Promise((ok) => apagado.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${servidor.address().port}`;
    baseApagado = `http://127.0.0.1:${apagado.address().port}`;
  });
  afterAll(async () => {
    await new Promise((ok) => servidor.close(ok));
    await new Promise((ok) => apagado.close(ok));
  });

  it('GET /api/voz dice si está disponible, sin exponer la clave', async () => {
    const r = await fetch(`${base}/api/voz`);
    const texto = await r.text();
    expect(JSON.parse(texto)).toEqual({ tipo: 'voz', disponible: true });
    expect(texto).not.toContain(CLAVE);
    expect(await (await fetch(`${baseApagado}/api/voz`)).json()).toEqual({ tipo: 'voz', disponible: false });
  });

  it('POST /api/voz/leer devuelve audio mp3', async () => {
    const r = await fetch(`${base}/api/voz/leer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texto: 'Hola' }) });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('audio/mpeg');
    expect((await r.arrayBuffer()).byteLength).toBe(3);
  });

  it('POST /api/voz/transcribir recibe audio y devuelve el texto; exige content-type de audio', async () => {
    const r = await fetch(`${base}/api/voz/transcribir`, { method: 'POST', headers: { 'content-type': 'audio/webm' }, body: new Uint8Array([1, 2, 3]) });
    expect(await r.json()).toEqual({ tipo: 'transcripcion', texto: 'me gusta dibujar' });
    const mal = await fetch(`${base}/api/voz/transcribir`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    expect(mal.status).toBe(415);
  });

  it('con la voz apagada responde 503 honesto, no un audio inventado', async () => {
    const r = await fetch(`${baseApagado}/api/voz/leer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texto: 'Hola' }) });
    expect(r.status).toBe(503);
    expect((await r.json()).tipo).toBe('error');
  });

  it('el registro guarda solo método, ruta, estado y tiempo: nunca el texto ni la transcripción', () => {
    const todo = JSON.stringify(lineas);
    expect(todo).not.toMatch(/Hola|dibujar/);
    expect(lineas.every((l) => Object.keys(l).sort().join() === 'estado,metodo,ms,ruta')).toBe(true);
  });

  it('GET a una ruta de voz que es POST da 405', async () => {
    expect((await fetch(`${base}/api/voz/leer`)).status).toBe(405);
  });
});
