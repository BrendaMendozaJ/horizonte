// GET /api/catalogo («Explorar qué hay»): el catálogo para mirar, sin modelo, sin datos del estudiante y sin datos internos.
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { crearServidor } from '../backend/server.js';
import { catalogo, ejemplos, leerCsv } from './ayudas.js';

// Un modelo que falla si se le pide CUALQUIER cosa (salvo decir su modo): la vista no puede gastar una llamada.
const llamadasAlModelo = [];
const modeloProhibido = new Proxy({}, {
  get(_, nombre) {
    if (nombre === 'modo') return 'simulado';
    return () => {
      llamadasAlModelo.push(String(nombre));
      throw new Error('«Explorar qué hay» no debe llamar al modelo');
    };
  },
});
const registros = [];
const api = crearApi({ catalogo, ejemplos, modelo: modeloProhibido, log: (x) => registros.push(x) });

const filas = leerCsv('data/carreras.csv'); // la respuesta correcta, leída sin pasar por el código del producto
const alfabetico = (a, b) => a.localeCompare(b, 'es');
const lista = (t) => t.split(';').map((x) => x.trim()).filter(Boolean);
let cuerpo;
beforeAll(async () => {
  const r = await api.catalogo();
  expect(r.status).toBe(200);
  cuerpo = r.cuerpo;
});

describe('las áreas', () => {
  it('salen de la columna «area» del CSV: las 8, con su nombre exacto y cuántas rutas tiene cada una', () => {
    const esperado = new Map();
    for (const f of filas) esperado.set(f.area, (esperado.get(f.area) ?? 0) + 1);
    expect(esperado.size).toBe(8);
    expect(cuerpo.areas).toHaveLength(8);
    expect(new Map(cuerpo.areas.map((a) => [a.nombre, a.cantidad]))).toEqual(esperado);
    expect(cuerpo.areas.reduce((s, a) => s + a.cantidad, 0)).toBe(40);
  });
  it('en orden alfabético (localeCompare «es»), sin ranking: ni por cantidad ni por orden del catálogo', () => {
    const nombres = cuerpo.areas.map((a) => a.nombre);
    expect(nombres).toEqual([...nombres].sort(alfabetico));
    expect(nombres[0]).toBe('Arte y diseño');
    expect(nombres.at(-1)).toBe('Tecnología');
  });
});

describe('las rutas', () => {
  it('cada ruta del CSV aparece UNA sola vez (ni de más ni de menos)', () => {
    const ids = cuerpo.rutas.map((r) => r.id);
    expect(ids).toHaveLength(filas.length);
    expect(new Set(ids).size).toBe(filas.length);
    expect([...ids].sort()).toEqual(filas.map((f) => f.id).sort());
  });
  it('los datos son los del CSV, tal cual (nombre, tipo, área, duración, costo, requisitos y salidas)', () => {
    for (const f of filas) {
      const r = cuerpo.rutas.find((x) => x.id === f.id);
      expect(r.catalogo, f.id).toEqual({
        nombre: f.nombre,
        tipo: f.tipo,
        area: f.area,
        duracionAnios: Number(f.duracion_anios),
        costoMin: Number(f.pension_mensual_min_soles_ref),
        costoMax: Number(f.pension_mensual_max_soles_ref),
        requisitos: lista(f.requisitos),
        salidas: lista(f.salidas_laborales),
      });
    }
  });
  it('en orden alfabético por nombre (localeCompare «es»)', () => {
    const nombres = cuerpo.rutas.map((r) => r.catalogo.nombre);
    expect(nombres).toEqual([...nombres].sort(alfabetico));
  });
  it('la cantidad de cada área coincide con las rutas que trae de esa área', () => {
    for (const a of cuerpo.areas) expect(cuerpo.rutas.filter((r) => r.catalogo.area === a.nombre)).toHaveLength(a.cantidad);
  });
});

describe('solo lo que la tarjeta necesita: ningún dato interno', () => {
  it('claves exactas: tipo, áreas y rutas; cada ruta, solo id y catalogo', () => {
    expect(Object.keys(cuerpo).sort()).toEqual(['areas', 'rutas', 'tipo']);
    expect(cuerpo.tipo).toBe('catalogo');
    for (const r of cuerpo.rutas) {
      expect(Object.keys(r).sort()).toEqual(['catalogo', 'id']);
      expect(Object.keys(r.catalogo).sort()).toEqual(['area', 'costoMax', 'costoMin', 'duracionAnios', 'nombre', 'requisitos', 'salidas', 'tipo']);
    }
    for (const a of cuerpo.areas) expect(Object.keys(a).sort()).toEqual(['cantidad', 'nombre']);
  });
  it('no salen las columnas internas del CSV (cursos relacionados e intereses afines), ni evidencia, ni modo', () => {
    const texto = JSON.stringify(cuerpo);
    for (const clave of ['cursos', 'intereses', 'evidencia', 'porque', 'perfil', 'modo', 'ojo', 'origen']) expect(texto, clave).not.toContain(`"${clave}"`);
    expect(Object.keys(filas[0])).toContain('intereses_afines'); // existen en el CSV…
    expect(texto).not.toContain('intereses_afines'); // …y no viajan
  });
  it('el catálogo no tiene un campo de descripción: la vista no muestra ninguna (no se inventa)', () => {
    expect(Object.keys(filas[0]).filter((c) => /descrip|resumen|detalle|sobre/i.test(c))).toEqual([]);
  });
});

describe('sin modelo y sin datos del estudiante', () => {
  it('no llama al modelo ni deja nada en el registro', async () => {
    registros.length = 0;
    await api.catalogo();
    expect(llamadasAlModelo).toEqual([]);
    expect(registros).toEqual([]);
  });
  it('es determinista, no recibe nada y no cambia el catálogo', async () => {
    const antes = catalogo.carreras.map((c) => c.id).join(',');
    expect((await api.catalogo()).cuerpo).toEqual(cuerpo);
    expect(catalogo.carreras.map((c) => c.id).join(',')).toBe(antes);
    expect(api.catalogo.length).toBe(0);
  });
  it('/api/inicio no cambió: mismas claves de siempre', async () => {
    const r = await api.inicio();
    expect(Object.keys(r.cuerpo).sort()).toEqual(['ejemplos', 'etiquetas', 'glosario', 'glosarioPendiente', 'modo']);
  });
});

describe('por HTTP (127.0.0.1, puerto libre)', () => {
  const lineas = [];
  const servidor = crearServidor(api, { log: (x) => lineas.push(JSON.stringify(x)) });
  let base;
  beforeAll(async () => {
    await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${servidor.address().port}`;
  });
  afterAll(() => new Promise((ok) => servidor.close(ok)));

  it('GET /api/catalogo responde 200 con el mismo cuerpo, sin llamar al modelo', async () => {
    const antes = llamadasAlModelo.length;
    const r = await fetch(`${base}/api/catalogo?perfil=algo`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(cuerpo);
    expect(llamadasAlModelo.length).toBe(antes);
  });
  it('solo GET: otro método no está permitido', async () => {
    const r = await fetch(`${base}/api/catalogo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ perfil: { intereses: ['dibujar'] } }) });
    expect(r.status).toBe(405);
  });
  it('el registro del servidor guarda método, ruta, estado y duración; nada más (ni la consulta)', async () => {
    lineas.length = 0;
    await fetch(`${base}/api/catalogo?intereses=musica`);
    const l = JSON.parse(lineas.at(-1));
    expect(Object.keys(l).sort()).toEqual(['estado', 'metodo', 'ms', 'ruta']);
    expect(l.ruta).toBe('/api/catalogo');
    expect(lineas.join('')).not.toContain('musica');
  });
  it('rechaza un Host que no es local, como las demás rutas', async () => {
    const estado = await new Promise((ok, fallo) => {
      const req = http.request({ host: '127.0.0.1', port: servidor.address().port, path: '/api/catalogo', headers: { host: 'ejemplo.com' } }, (res) => { res.resume(); res.on('end', () => ok(res.statusCode)); });
      req.on('error', fallo);
      req.end();
    });
    expect(estado).toBeGreaterThanOrEqual(400);
  });
});

describe('el modelo simulado sigue sirviendo para lo demás', () => {
  it('crearApi con el modelo simulado responde igual el catálogo (no depende del modelo)', async () => {
    const otra = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    expect((await otra.catalogo()).cuerpo).toEqual(cuerpo);
  });
});
