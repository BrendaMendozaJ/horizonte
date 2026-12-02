// Adaptador de Lambda (despliegue): mismo contrato que el servidor local, con la voz apagada y el plazo de 25 s.
import { describe, expect, it } from 'vitest';
import { crearManejador, crearMedidor, PLAZO_LAMBDA_MS } from '../backend/lambda.js';
import { crearCuotaMemoria, claveDe, personaDe } from '../backend/api/cuota.js';
import { crearApi } from '../backend/api/manejadores.js';
import { crearModelo } from '../backend/modelo/index.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo, ejemplos } from './ayudas.js';

const evento = (metodo, ruta, cuerpo, cabeceras = { 'content-type': 'application/json' }) => ({
  rawPath: ruta,
  requestContext: { http: { method: metodo } },
  headers: cabeceras,
  ...(cuerpo === undefined ? {} : { body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) }),
});

function manejadorSimulado() {
  const lineas = [];
  const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }) });
  return { manejar: crearManejador({ crear: async () => api, log: (x) => lineas.push(JSON.stringify(x)) }), lineas };
}

describe('backend/lambda.js', () => {
  it('responde las mismas rutas que el servidor local (salud, catálogo, chat)', async () => {
    const { manejar } = manejadorSimulado();
    const salud = await manejar(evento('GET', '/api/salud'));
    expect(salud.statusCode).toBe(200);
    expect(JSON.parse(salud.body)).toMatchObject({ estado: 'ok' });
    expect(salud.headers['cache-control']).toBe('no-store');
    expect((await manejar(evento('GET', '/api/catalogo'))).statusCode).toBe(200);
    const chat = await manejar(evento('POST', '/api/chat', { mensajes: [], perfil: perfilVacio() }));
    expect(chat.statusCode).toBe(200);
    expect(JSON.parse(chat.body).tipo).toBe('pregunta');
  });

  it('acepta el cuerpo en base64 (API Gateway puede mandarlo así)', async () => {
    const { manejar } = manejadorSimulado();
    const e = { ...evento('POST', '/api/chat'), body: Buffer.from(JSON.stringify({ mensajes: [], perfil: perfilVacio() })).toString('base64'), isBase64Encoded: true };
    expect((await manejar(e)).statusCode).toBe(200);
  });

  it('la voz está apagada en el despliegue', async () => {
    const { manejar } = manejadorSimulado();
    const r = await manejar(evento('GET', '/api/voz'));
    expect(JSON.parse(r.body)).toEqual({ tipo: 'voz', disponible: false });
    expect((await manejar(evento('POST', '/api/voz/leer', { texto: 'hola' }))).statusCode).toBe(404);
  });

  it('rechaza lo mismo que el servidor local: método, ruta, tipo, tamaño y JSON roto', async () => {
    const { manejar } = manejadorSimulado();
    expect((await manejar(evento('GET', '/api/chat'))).statusCode).toBe(405);
    expect((await manejar(evento('GET', '/otra'))).statusCode).toBe(404);
    expect((await manejar(evento('POST', '/api/chat', '{}', { 'content-type': 'text/plain' }))).statusCode).toBe(415);
    expect((await manejar(evento('POST', '/api/chat', 'x'.repeat(70 * 1024)))).statusCode).toBe(413);
    expect((await manejar(evento('POST', '/api/chat', '{roto'))).statusCode).toBe(400);
  });

  it('el registro solo guarda método, ruta, estado y duración; nunca el texto del estudiante', async () => {
    const { manejar, lineas } = manejadorSimulado();
    await manejar(evento('POST', '/api/chat', { mensajes: [{ rol: 'estudiante', texto: 'me gusta PAPAYA77' }], perfil: perfilVacio() }));
    expect(lineas.join('\n')).not.toMatch(/PAPAYA77/);
    expect(Object.keys(JSON.parse(lineas.at(-1))).sort()).toEqual(['estado', 'metodo', 'ms', 'ruta']);
  });

  it('si algo se rompe adentro, 500 sin detalles', async () => {
    const manejar = crearManejador({ crear: async () => { throw new Error('arn:aws:iam::123456789012:role/x'); }, log: () => {} });
    const r = await manejar(evento('GET', '/api/salud'));
    expect(r.statusCode).toBe(500);
    expect(r.body).not.toMatch(/arn:/);
  });

  it('el plazo del agente en Lambda cabe en los 30 s de API Gateway', async () => {
    expect(PLAZO_LAMBDA_MS).toBeLessThanOrEqual(28000);
    // crearModelo pasa el plazo al agente: con un reloj que avanza 10 s por llamada, se corta antes de la 4.ª.
    let reloj = 0;
    const llamadas = [];
    const cliente = { send: async () => { reloj += 10000; llamadas.push(1); return { output: { message: { role: 'assistant', content: [{ toolUse: { toolUseId: 't' + llamadas.length, name: 'guardar_perfil', input: { campo_raro: 1 } } }] } }, stopReason: 'tool_use', usage: {} }; } };
    const realNow = Date.now;
    Date.now = () => reloj; // el agente toma su reloj al crearse
    try {
      const modelo = await crearModelo({ modo: 'bedrock', catalogo, env: { AWS_REGION: 'us-east-1', BEDROCK_MODEL_ID: 'x' }, cliente, plazoMs: PLAZO_LAMBDA_MS });
      await expect(modelo.conversar({ mensajes: [{ rol: 'estudiante', texto: 'hola' }], perfil: perfilVacio() })).rejects.toMatchObject({ codigo: 'plazo' });
    } finally {
      Date.now = realNow;
    }
    expect(llamadas.length).toBe(3);
  });

  it('límite de tokens por persona y por hora: al pasarlo responde 429 y no llama a la IA', async () => {
    let reloj = Date.UTC(2026, 11, 2, 15, 0, 0);
    const cuota = crearCuotaMemoria({ limite: 1000, ahora: () => reloj });
    const medidor = crearMedidor();
    let llamadas = 0;
    const api = { chat: async () => { llamadas++; medidor.anotar({ evento: 'modelo', tokensEntrada: 700, tokensSalida: 100 }); return { status: 200, cuerpo: { tipo: 'pregunta' } }; } };
    const manejar = crearManejador({ crear: async () => api, log: () => {}, cuota: async () => cuota, medidor });
    const de = (ip) => ({ ...evento('POST', '/api/chat', { mensajes: [] }), headers: { 'content-type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1, 130.176.0.1` } });
    expect((await manejar(de('1.1.1.1'))).statusCode).toBe(200); // 800 tokens
    expect((await manejar(de('1.1.1.1'))).statusCode).toBe(200); // 1600: ya pasó el límite
    const r = await manejar(de('1.1.1.1'));
    expect(r.statusCode).toBe(429);
    expect(JSON.parse(r.body).mensaje).toMatch(/límite/);
    expect(llamadas).toBe(2);
    expect((await manejar(de('2.2.2.2'))).statusCode).toBe(200); // otra persona no se ve afectada
    reloj += 3600000; // en la hora siguiente vuelve a poder
    expect((await manejar(de('1.1.1.1'))).statusCode).toBe(200);
  });

  it('las rutas sin IA (catálogo, salud) no cuentan para el límite', async () => {
    const cuota = { agotada: async () => true, sumar: async () => {} };
    const { manejar } = { manejar: crearManejador({ crear: async () => crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }) }), log: () => {}, cuota: async () => cuota }) };
    expect((await manejar(evento('GET', '/api/catalogo'))).statusCode).toBe(200);
    expect((await manejar(evento('POST', '/api/chat', { mensajes: [], perfil: perfilVacio() }))).statusCode).toBe(429);
  });

  it('la persona es la tercera IP desde el final de X-Forwarded-For (lo que agrega el navegador al inicio no cuenta) y la clave no guarda la IP', () => {
    expect(personaDe({ headers: { 'x-forwarded-for': '9.9.9.9, 1.1.1.1, 10.0.0.1, 130.176.0.1' } })).toBe('1.1.1.1');
    expect(personaDe({ headers: {}, requestContext: { http: { sourceIp: '5.5.5.5' } } })).toBe('5.5.5.5');
    const k = claveDe('1.1.1.1', 0, 'sal');
    expect(k).not.toMatch(/1\.1\.1\.1/);
    expect(k).toHaveLength(32);
    expect(claveDe('1.1.1.1', 0, 'otra')).not.toBe(k);
  });
});
