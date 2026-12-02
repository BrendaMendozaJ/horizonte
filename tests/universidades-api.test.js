// GET /api/universidades: como /api/catalogo. Sin parámetros, determinista, sin modelo y sin datos del estudiante.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { crearServidor } from '../backend/server.js';
import { catalogo, ejemplos, leerCsv } from './ayudas.js';

const llamadasAlModelo = [];
const modeloProhibido = new Proxy({}, {
  get(_, nombre) {
    if (nombre === 'modo') return 'simulado';
    return () => {
      llamadasAlModelo.push(String(nombre));
      throw new Error('«Dónde estudiar» no debe llamar al modelo');
    };
  },
});
const registros = [];
const api = crearApi({ catalogo, ejemplos, modelo: modeloProhibido, log: (x) => registros.push(x) });
const filas = leerCsv('data/universidades.csv');
let cuerpo;
beforeAll(async () => {
  const r = await api.universidades();
  expect(r.status).toBe(200);
  cuerpo = r.cuerpo;
});

describe('la respuesta', () => {
  it('trae fuente, corte, total y universidades; nada más', () => {
    expect(Object.keys(cuerpo).sort()).toEqual(['corte', 'fuente', 'total', 'universidades']);
    expect(cuerpo.fuente).toBe('https://www.sunedu.gob.pe/lista-de-universidades-licenciadas/');
    expect(cuerpo.corte).toBe('25/08/2026');
    expect(cuerpo.total).toBe(105);
    expect(cuerpo.universidades).toHaveLength(105);
  });
  it('ninguna clave interna: cada universidad, solo los cinco datos de la página', () => {
    for (const u of cuerpo.universidades) expect(Object.keys(u).sort()).toEqual(['departamento', 'fechaLicenciamiento', 'gestion', 'nombre', 'provincia']);
    const texto = JSON.stringify(cuerpo);
    for (const clave of ['modo', 'perfil', 'evidencia', 'intereses', 'cursos', 'resolucion', 'id', 'ruta']) expect(texto, clave).not.toContain(`"${clave}"`);
  });
  it('los datos son los del CSV y van ordenados por departamento y nombre (localeCompare «es»)', () => {
    expect(new Set(cuerpo.universidades.map((u) => u.nombre))).toEqual(new Set(filas.map((f) => f.nombre)));
    for (const f of filas) expect(cuerpo.universidades.find((u) => u.nombre === f.nombre)).toEqual({ nombre: f.nombre, departamento: f.departamento, provincia: f.provincia, gestion: f.gestion, fechaLicenciamiento: f.fecha_licenciamiento });
    const orden = [...cuerpo.universidades].sort((a, b) => a.departamento.localeCompare(b.departamento, 'es') || a.nombre.localeCompare(b.nombre, 'es'));
    expect(cuerpo.universidades).toEqual(orden);
  });
  it('es determinista y quien la recibe no puede cambiar lo que se sirve después', async () => {
    const primera = (await api.universidades()).cuerpo;
    primera.universidades[0].nombre = 'otra cosa';
    primera.universidades.length = 1;
    expect((await api.universidades()).cuerpo).toEqual(cuerpo);
    expect(api.universidades.length).toBe(0);
  });
  it('sin modelo y sin registrar nada', async () => {
    registros.length = 0;
    await api.universidades();
    expect(llamadasAlModelo).toEqual([]);
    expect(registros).toEqual([]);
  });
  it('/api/inicio no cambió', async () => {
    expect(Object.keys((await api.inicio()).cuerpo).sort()).toEqual(['ejemplos', 'etiquetas', 'glosario', 'glosarioPendiente', 'modo']);
  });
});

describe('por HTTP (127.0.0.1, puerto libre)', () => {
  const lineas = [];
  const servidor = crearServidor(api, { log: (x) => lineas.push(x) });
  let base;
  beforeAll(async () => {
    await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${servidor.address().port}`;
  });
  afterAll(() => new Promise((ok) => servidor.close(ok)));
  it('GET responde 200; los parámetros se ignoran y no se registran', async () => {
    const r = await fetch(`${base}/api/universidades?region=Piura`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(cuerpo);
    expect(Object.keys(lineas.at(-1)).sort()).toEqual(['estado', 'metodo', 'ms', 'ruta']);
    expect(lineas.at(-1).ruta).toBe('/api/universidades');
    expect(JSON.stringify(lineas)).not.toContain('Piura');
  });
  it('solo GET', async () => {
    const r = await fetch(`${base}/api/universidades`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    expect(r.status).toBe(405);
  });
});
