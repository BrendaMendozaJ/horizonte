// bedrock.js solo llama al modelo. Aquí se prueba SIN red: con un cliente falso y sin variables de AWS.
import { describe, expect, it } from 'vitest';
import { crearClienteBedrock, describirErrorBedrock, leerConfiguracion } from '../backend/modelo/bedrock.js';
import { crearModelo } from '../backend/modelo/index.js';
import { catalogo } from './ayudas.js';

describe('leerConfiguracion', () => {
  it('exige región e ID de modelo: no inventa ninguno', () => {
    expect(() => leerConfiguracion({})).toThrow(/AWS_REGION/);
    expect(() => leerConfiguracion({})).toThrow(/BEDROCK_MODEL_ID/);
    expect(() => leerConfiguracion({ AWS_REGION: 'us-east-1' })).toThrow(/BEDROCK_MODEL_ID/);
    expect(() => leerConfiguracion({ AWS_REGION: '  ', BEDROCK_MODEL_ID: 'x' })).toThrow(/AWS_REGION/);
  });
  it('devuelve lo que hay en el entorno, sin tocar nada más', () => {
    expect(leerConfiguracion({ AWS_REGION: 'us-east-1', BEDROCK_MODEL_ID: 'modelo-x', AWS_SECRET_ACCESS_KEY: 'no-debe-salir' })).toEqual({ region: 'us-east-1', modelId: 'modelo-x' });
  });
  it('el mensaje de error no incluye valores del entorno', () => {
    try {
      leerConfiguracion({ AWS_SECRET_ACCESS_KEY: 'SECRETO123' });
    } catch (e) {
      expect(e.message).not.toContain('SECRETO123');
    }
  });
});

describe('crearClienteBedrock (con cliente falso)', () => {
  it('arma la solicitud Converse con el modelo, el system, los mensajes y maxTokens', async () => {
    const enviados = [];
    const cliente = { send: async (cmd) => (enviados.push(cmd), { output: { message: { role: 'assistant', content: [{ text: 'ok' }] } }, stopReason: 'end_turn' }) };
    const b = await crearClienteBedrock({ region: 'us-east-1', modelId: 'modelo-x', cliente });
    const r = await b.converse({
      system: 'Eres X',
      messages: [{ role: 'user', content: [{ text: 'hola' }] }],
      toolConfig: { tools: [] },
      maxTokens: 300,
      temperature: 0.2,
    });
    expect(r.stopReason).toBe('end_turn');
    expect(enviados).toHaveLength(1);
    expect(enviados[0].input).toEqual({
      modelId: 'modelo-x',
      system: [{ text: 'Eres X' }],
      messages: [{ role: 'user', content: [{ text: 'hola' }] }],
      toolConfig: { tools: [] },
      inferenceConfig: { maxTokens: 300, temperature: 0.2 },
    });
  });

  it('sin herramientas no manda toolConfig; los errores del cliente se propagan', async () => {
    const enviados = [];
    const cliente = { send: async (cmd) => (enviados.push(cmd), Promise.reject(new Error('fallo'))) };
    const b = await crearClienteBedrock({ region: 'r', modelId: 'm', cliente });
    await expect(b.converse({ system: 's', messages: [], maxTokens: 10 })).rejects.toThrow('fallo');
    expect(enviados[0].input).not.toHaveProperty('toolConfig');
  });
});

describe('crearModelo', () => {
  it('el modo simulado sigue funcionando', async () => {
    const m = await crearModelo({ modo: 'simulado', catalogo });
    expect(m.modo).toBe('simulado');
  });
  it('el modo bedrock sin configuración da un error claro, sin llamar a AWS', async () => {
    await expect(crearModelo({ modo: 'bedrock', catalogo, env: {} })).rejects.toThrow(/AWS_REGION/);
  });
  it('un modo desconocido es un error', async () => {
    await expect(crearModelo({ modo: 'otro', catalogo })).rejects.toThrow(/MODO_IA/);
  });
  it('el modo bedrock con cliente inyectado produce un agente con la misma interfaz que el simulado', async () => {
    const cliente = { send: async () => ({ output: { message: { role: 'assistant', content: [{ text: '¿Qué te gusta?' }] } }, stopReason: 'end_turn', usage: {} }) };
    const m = await crearModelo({ modo: 'bedrock', catalogo, env: { AWS_REGION: 'us-east-1', BEDROCK_MODEL_ID: 'm' }, cliente });
    expect(m.modo).toBe('bedrock');
    expect(typeof m.conversar).toBe('function');
    expect(typeof m.presentarRutas).toBe('function');
    const r = await m.conversar({ mensajes: [], perfil: { intereses: [], interesesLibres: [], fortalezas: [], notas: {}, presupuesto: null, preferencia: null, preocupacion: null, confirmado: false } });
    expect(r.accion).toBe('pregunta'); // el texto del modelo se ignora: la pregunta sale del banco fijo
    expect(r.texto).toBeUndefined();
  });
});

describe('describirErrorBedrock: solo datos permitidos, nunca el mensaje del proveedor', () => {
  it('devuelve nombre, código HTTP, requestId y una pista; descarta el mensaje con datos de la cuenta', () => {
    const e = Object.assign(new Error('User: arn:aws:iam::123456789012:user/ana is not authorized; AIDAEXAMPLE; https://miorg.awsapps.com/start'), {
      name: 'AccessDeniedException',
      $metadata: { httpStatusCode: 403, requestId: 'abc-123' },
    });
    const d = describirErrorBedrock(e);
    expect(d).toMatchObject({ nombre: 'AccessDeniedException', http: 403, requestId: 'abc-123' });
    expect(d.pista).toMatch(/permite|permiso/i);
    expect(JSON.stringify(d)).not.toMatch(/arn:|123456789012|AIDA|awsapps|ana/);
  });
  it('con un error raro no inventa nada ni revienta', () => {
    expect(describirErrorBedrock(null)).toMatchObject({ nombre: 'Error' });
    expect(describirErrorBedrock({ name: 'X'.repeat(500) }).nombre.length).toBeLessThanOrEqual(60);
    expect(describirErrorBedrock({ name: 'Raro', $metadata: { requestId: '<script>' } }).requestId).toBeNull();
  });
  it('el script de prueba usa esa función y no imprime el mensaje del error', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('scripts/probar-bedrock.mjs', 'utf8');
    expect(src).toContain('describirErrorBedrock');
    expect(src).not.toMatch(/e\??\.message\)/); // ni limpiado ni sin limpiar
  });
});
