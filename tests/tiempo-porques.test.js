// Tiempo máximo para los porqués de la IA (BLOQUE 3). Las rutas las elige el código; la IA solo escribe el porqué.
// Si la IA no llega a tiempo, las rutas salen igual con la plantilla del código (rotulada "Reglas de Horizonte"), sin error 502.
// Caso real: en la corrida de P10 la solicitud de rutas tardó 17,4 s (la de P03, 4,1 s) y el porqué de la IA se descartaba igual.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearAgente, PRESUPUESTO_PORQUES_MS } from '../backend/agente/agente.js';
import { ejecutarBucle } from '../backend/agente/bucle.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { crearApi } from '../backend/api/manejadores.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, textoRuta, usar } from './ayudas-agente.js';

const p03 = { ...ejemplo('P03'), confirmado: true };
const p10 = { ...ejemplo('P10'), confirmado: true };
const idsDe = (perfil) => seleccionarRutas(catalogo, perfil).candidatas.map((c) => c.carrera.id);

/** Cliente Converse que tarda `ms` por llamada y respeta `timeoutMs` como lo hace Bedrock (AbortSignal.timeout → TimeoutError). */
function clienteLento(guion, ms) {
  const llamadas = [];
  const converse = ({ timeoutMs }) =>
    new Promise((resolver, rechazar) => {
      const i = llamadas.length;
      llamadas.push({ timeoutMs, inicio: Date.now() });
      if (ms <= timeoutMs) setTimeout(() => resolver(guion[i]), ms);
      else setTimeout(() => rechazar(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })), timeoutMs);
    });
  return { converse, llamadas };
}
// Un porqué que SÍ pasa la validación (habla de un interés que coincide y del nombre de la carrera).
const porqueValido = (perfil, id) => {
  const c = seleccionarRutas(catalogo, perfil).candidatas.find((x) => x.carrera.id === id);
  return `Dijiste que te interesa ${c.evidencia.interesesCoinciden[0] ?? 'esto'}. ${c.carrera.nombre} tiene que ver con ese tema.`;
};
const guionRutas = (perfil) => [usar('buscar_carreras', {}), usar('presentar_rutas', { rutas: idsDe(perfil).map((id) => ({ ...textoRuta(id), porque: porqueValido(perfil, id) })) })];

describe('presupuesto de tiempo para los porqués (temporizadores falsos)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const correr = async (cliente, perfil = p03) => {
    const lineas = [];
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: (x) => lineas.push(x) });
    const inicio = Date.now();
    let fin = null;
    const promesa = api.rutas({ perfil }).then((x) => ((fin = Date.now()), x)); // cuándo respondió la API (reloj falso)
    await vi.advanceTimersByTimeAsync(PRESUPUESTO_PORQUES_MS + 5000);
    const r = await promesa;
    return { r, lineas, ms: fin - inicio };
  };

  it('el presupuesto es de 11 segundos', () => {
    expect(PRESUPUESTO_PORQUES_MS).toBe(11000);
  });

  it('si la IA es lenta (7 s por llamada), a los 11 s salen las 3 rutas con la plantilla y SIN error', async () => {
    const cliente = clienteLento(guionRutas(p03), 7000);
    const { r, lineas, ms } = await correr(cliente);
    expect(r.status).toBe(200);
    expect(r.cuerpo.tipo).toBe('rutas');
    expect(r.cuerpo.rutas).toHaveLength(3);
    expect(r.cuerpo.rutas.map((x) => x.id)).toEqual(idsDe(p03)); // las rutas las eligió el código, no cambian
    for (const x of r.cuerpo.rutas) expect(x.origen).toEqual({ porque: 'plantilla' }); // la pantalla las rotula como "Reglas de Horizonte"
    expect(ms).toBeLessThanOrEqual(PRESUPUESTO_PORQUES_MS);
    const eventos = lineas.filter((l) => l.evento === 'porque_origen');
    expect(eventos).toHaveLength(3);
    expect(eventos.every((e) => e.codigos.join() === 'tiempo')).toBe(true);
    // El tiempo agotado se cuenta aparte: no es una falla.
    expect(lineas.filter((l) => l.evento === 'porques_tiempo_agotado')).toHaveLength(1);
    expect(lineas.filter((l) => l.evento === 'falla')).toHaveLength(0);
  });

  it('cada llamada recibe como tope lo que queda del presupuesto (la 2.ª, 4 s)', async () => {
    const cliente = clienteLento(guionRutas(p03), 7000);
    await correr(cliente);
    expect(cliente.llamadas.map((l) => l.timeoutMs)).toEqual([11000, 4000]);
  });

  it('si la primera llamada nunca responde, se corta a los 11 s', async () => {
    const cliente = clienteLento(guionRutas(p03), 120000);
    const { r, ms } = await correr(cliente);
    expect(r.status).toBe(200);
    expect(r.cuerpo.rutas.every((x) => x.origen.porque === 'plantilla')).toBe(true);
    expect(ms).toBe(PRESUPUESTO_PORQUES_MS);
  });

  it('los datos de la ruta son los del catálogo aunque no haya IA (costo, requisitos, salidas)', async () => {
    const { r } = await correr(clienteLento(guionRutas(p03), 5000));
    for (const x of r.cuerpo.rutas) {
      const c = catalogo.porId.get(x.id);
      expect(x.catalogo.nombre).toBe(c.nombre);
      expect(x.catalogo.salidasLaborales).toEqual(c.salidasLaborales);
      expect(x.siguientePaso).toBeTruthy();
      expect(x.porque.length).toBeGreaterThan(20);
    }
  });

  it('si la IA responde a tiempo (rápido), el porqué sigue siendo de la IA', async () => {
    const { r, lineas } = await correr(clienteLento(guionRutas(p03), 200));
    expect(r.status).toBe(200);
    expect(r.cuerpo.rutas.some((x) => x.origen.porque === 'ia')).toBe(true);
    expect(lineas.filter((l) => l.evento === 'porque_origen').some((e) => e.codigos.includes('tiempo'))).toBe(false);
  });

  it('una falla que NO es de tiempo sigue siendo un error honesto (502), no un respaldo silencioso', async () => {
    const converse = async () => {
      throw Object.assign(new Error('x'), { name: 'AccessDeniedException' });
    };
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse, catalogo }), log: () => {} });
    const r = await api.rutas({ perfil: p03 });
    expect(r.status).toBe(502);
  });

  it('el bucle traduce el TimeoutError / AbortError del proveedor a "plazo", y guarda solo el nombre del error', async () => {
    for (const name of ['TimeoutError', 'AbortError']) {
      const metricas = [];
      const converse = async () => {
        throw Object.assign(new Error('arn:aws:... secreto'), { name });
      };
      const herramientas = crearHerramientas({ catalogo, perfil: perfilVacio(), fase: 'conversar' });
      const e = await ejecutarBucle({ tarea: 't', converse, system: 's', mensajes: [{ role: 'user', content: [{ text: 'x' }] }], herramientas, maxTokens: 10, aceptaTexto: true, registrar: (m) => metricas.push(m) }).catch((x) => x);
      expect(e.codigo, name).toBe('plazo');
      expect(e.message).not.toContain('arn');
      expect(metricas[0]).toMatchObject({ codigoError: 'plazo', errorProveedor: name });
    }
  });

  it('el presupuesto de 11 s es solo para las rutas: la conversación sigue con su plazo largo (una llamada más larga no se corta)', async () => {
    const cliente = clienteLento([decir('hola')], 15000); // más que el presupuesto de las rutas
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    const promesa = agente.conversar({ mensajes: [{ rol: 'asistente', texto: 'Hola', tema: 'intereses' }, { rol: 'estudiante', texto: 'dibujar' }], perfil: perfilVacio() });
    await vi.advanceTimersByTimeAsync(16000);
    await expect(promesa).resolves.toMatchObject({ accion: 'pregunta' });
    expect(cliente.llamadas[0].timeoutMs).toBeGreaterThan(PRESUPUESTO_PORQUES_MS);
  });
});

describe('no se llama a la IA cuando su porqué no se usaría', () => {
  it('con 3 rutas "para explorar" (P10) no hay ninguna llamada al modelo: las rutas salen al instante con la plantilla', async () => {
    const cliente = clienteFalso([]); // si el agente llamara, el guion vacío haría fallar la prueba
    const lineas = [];
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: (x) => lineas.push(x) });
    const r = await api.rutas({ perfil: p10 });
    expect(r.status).toBe(200);
    expect(r.cuerpo.sinCoincidencias).toBe(true);
    expect(r.cuerpo.rutas).toHaveLength(3);
    expect(cliente.solicitudes).toHaveLength(0);
    for (const x of r.cuerpo.rutas) expect(x.origen).toEqual({ porque: 'plantilla' });
    expect(lineas.filter((l) => l.evento === 'porque_origen').every((e) => e.codigos.join() === 'para_explorar')).toBe(true);
  });

  it('si al menos una ruta tiene evidencia (P08, mezcla), SÍ se llama a la IA', async () => {
    const llamadas = [];
    const modelo = { modo: 'bedrock', presentarRutas: async ({ candidatas }) => { llamadas.push(1); return { rutas: candidatas.map((c) => ({ id: c.carrera.id, porque: 'x' })) }; } };
    await crearApi({ catalogo, ejemplos, modelo, log: () => {} }).rutas({ perfil: { ...ejemplo('P08'), confirmado: true } });
    expect(llamadas).toHaveLength(1);
  });

  it('si la IA fallaba antes con rutas "para explorar", ya no hay 502: no se la necesita', async () => {
    const modelo = { modo: 'bedrock', presentarRutas: async () => { throw new Error('falla'); } };
    const r = await crearApi({ catalogo, ejemplos, modelo, log: () => {} }).rutas({ perfil: p10 });
    expect(r.status).toBe(200);
  });
});
