// La lógica del cliente (api.js + controlador.js + flujo.js) contra el servidor HTTP REAL en 127.0.0.1.
// No dibuja pantallas: comprueba que cada paso del flujo del navegador funciona de punta a punta.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { diferenciasConCatalogo } from '../backend/dominio/rutas.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { crearServidor } from '../backend/server.js';
import { enviarChat, obtenerInicio, pedirRutas } from '../src/api.js';
import { crearControlador } from '../src/controlador.js';
import { estadoInicial, reducir } from '../src/flujo.js';
import { catalogo, ejemplos } from './ayudas.js';

const servidor = crearServidor(crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} }), { log: () => {} });
const fetchOriginal = globalThis.fetch;
let base;

beforeAll(async () => {
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
  // api.js usa rutas relativas (/api/...), como en el navegador; aquí se le pone el servidor de pruebas delante.
  globalThis.fetch = (ruta, opciones) => fetchOriginal(String(ruta).startsWith('/') ? base + ruta : ruta, opciones);
});
afterAll(async () => {
  globalThis.fetch = fetchOriginal;
  await new Promise((ok) => servidor.close(ok));
});

/** Un "navegador" sin pantalla: estado + controlador reales. */
function navegador(api) {
  const caja = { estado: estadoInicial };
  const dispatch = (a) => {
    caja.estado = reducir(caja.estado, a);
  };
  const c = crearControlador({ dispatch, leer: () => caja.estado, ...(api ? { api } : {}) });
  return { caja, dispatch, c, get e() { return caja.estado; } };
}

describe('flujo completo del navegador contra el servidor', () => {
  it('cargar → empezar → chat → "Esto entendí" → confirmar → 3 rutas con datos del CSV', async () => {
    const n = navegador();
    await n.c.cargar();
    expect(n.e.paso).toBe('portada');
    expect(n.e.modo).toBe('simulado');
    expect(n.e.etiquetas).toHaveLength(49);
    expect(n.e.ejemplos).toHaveLength(10);

    await n.c.empezar();
    expect(n.e.paso).toBe('chat');
    expect(n.e.mensajes).toHaveLength(1);
    for (const respuesta of ['programar y tecnología', 'Matemática AD', 'lógica', 'Hasta S/ 800', 'Programa técnico', 'El costo']) {
      if (n.e.paso !== 'chat') break; // con 2 intereses del catálogo y presupuesto la entrevista termina sola
      await n.c.enviar(respuesta);
    }
    expect(n.e.paso).toBe('confirmar');
    expect(n.e.perfil.confirmado).toBe(false);
    expect(n.e.rutas).toEqual([]); // todavía no hay rutas: falta que la persona confirme

    await n.c.confirmar();
    expect(n.e.paso).toBe('rutas');
    expect(n.e.rutas.length).toBeGreaterThanOrEqual(3);
    for (const r of n.e.rutas) expect(diferenciasConCatalogo(r, catalogo)).toEqual([]);
  });

  it('un perfil de ejemplo llega a las rutas solo después de confirmar', async () => {
    const n = navegador();
    await n.c.cargar();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: n.e.ejemplos[2].perfil }); // P03
    expect(n.e.paso).toBe('confirmar');
    expect(n.e.rutas).toEqual([]);
    await n.c.confirmar();
    expect(n.e.paso).toBe('rutas');
    expect(n.e.rutas.length).toBeGreaterThanOrEqual(3);
  });

  it('P10 (sin coincidencias): NO vuelve al chat con otra pregunta; ve 3 rutas "para explorar" con el texto fijo', async () => {
    const n = navegador();
    await n.c.cargar();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: n.e.ejemplos[9].perfil });
    await n.c.confirmar();
    expect(n.e.paso).toBe('rutas');
    expect(n.e.rutas).toHaveLength(3);
    expect(n.e.sinCoincidencias).toBe(true);
    expect(n.e.mensajes).toEqual([]); // no se agregó ninguna pregunta nueva
    expect(n.e.perfil.confirmado).toBe(true);
  });

  it('"Ninguna me convence" y luego una corrección vuelven a pedir confirmación', async () => {
    const n = navegador();
    await n.c.cargar();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: n.e.ejemplos[0].perfil });
    await n.c.confirmar();
    expect(n.e.paso).toBe('rutas');
    n.dispatch({ tipo: 'ninguna_convence' });
    expect(n.e.paso).toBe('chat');
    await n.c.enviar('También me gusta dibujar');
    expect(n.e.paso).toBe('confirmar');
    expect(n.e.perfil.intereses).toContain('dibujar');
    expect(n.e.perfil.confirmado).toBe(false);
  });
});

describe('errores honestos', () => {
  it('si el servidor no está, lo dice y deja reintentar; al volver, sigue', async () => {
    const n = navegador();
    const roto = globalThis.fetch;
    globalThis.fetch = () => Promise.reject(new TypeError('fetch failed'));
    await n.c.cargar();
    expect(n.e.paso).toBe('sin_servidor');
    expect(n.e.error.mensaje).toMatch(/No pude conectarme/);
    globalThis.fetch = roto;
    await n.c.reintentar();
    expect(n.e.paso).toBe('portada');
    expect(n.e.error).toBeNull();
  });

  it('si la IA falla en el chat, muestra el error; reintentar no duplica el mensaje', async () => {
    let fallar = true;
    const real = { obtenerInicio, enviarChat, pedirRutas };
    const n = navegador({ ...real, enviarChat: (m, p) => (fallar ? Promise.reject(new Error('La IA no respondió.')) : real.enviarChat(m, p)) });
    await n.c.cargar();
    fallar = false;
    await n.c.empezar();
    fallar = true;
    await n.c.enviar('programar');
    expect(n.e.error).toEqual({ mensaje: 'La IA no respondió.', reintento: 'chat' });
    expect(n.e.ocupado).toBe(false);
    expect(n.e.mensajes.filter((m) => m.rol === 'estudiante')).toHaveLength(1);
    fallar = false;
    await n.c.reintentar();
    expect(n.e.error).toBeNull();
    expect(n.e.mensajes.filter((m) => m.rol === 'estudiante')).toHaveLength(1);
    expect(n.e.mensajes.at(-1).rol).toBe('asistente');
  });

  it('si fallan las rutas, no se muestran rutas inventadas y se puede reintentar', async () => {
    let fallar = true;
    const real = { obtenerInicio, enviarChat, pedirRutas };
    const n = navegador({ ...real, pedirRutas: (p) => (fallar ? Promise.reject(new Error('No pude generar la respuesta.')) : real.pedirRutas(p)) });
    await n.c.cargar();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: n.e.ejemplos[1].perfil });
    await n.c.confirmar();
    expect(n.e.paso).toBe('confirmar');
    expect(n.e.rutas).toEqual([]);
    expect(n.e.error.reintento).toBe('rutas');
    fallar = false;
    await n.c.reintentar();
    expect(n.e.paso).toBe('rutas');
    expect(n.e.rutas.length).toBeGreaterThanOrEqual(3);
  });

  it('el servidor rechaza un perfil sin confirmar aunque el cliente lo intente por su cuenta', async () => {
    await expect(pedirRutas({ ...ejemplos[0].perfil, confirmado: false })).rejects.toThrow(/Primero confirma/);
  });
});

describe('datos personales en el navegador', () => {
  it('no envía un mensaje con DNI: no llama a la API, no lo guarda en el historial y avisa', async () => {
    let llamadas = 0;
    const real = { obtenerInicio, enviarChat, pedirRutas };
    const n = navegador({ ...real, enviarChat: (m, p) => (llamadas++, real.enviarChat(m, p)) });
    await n.c.cargar();
    await n.c.empezar();
    const antes = llamadas;
    await n.c.enviar('mi DNI es 72345678');
    expect(llamadas).toBe(antes);
    expect(n.e.mensajes.filter((m) => m.rol === 'estudiante')).toHaveLength(0);
    expect(n.e.aviso).toMatch(/DNI/);
    expect(JSON.stringify(n.e)).not.toContain('72345678');
    await n.c.enviar('dibujar'); // luego sigue normal
    expect(n.e.aviso).toBeNull();
    expect(n.e.mensajes.filter((m) => m.rol === 'estudiante')).toHaveLength(1);
  });

  it('si algo se cuela y el servidor lo detecta, el navegador lo quita del historial', async () => {
    const real = { obtenerInicio, enviarChat, pedirRutas };
    // simula un detector local desactualizado: manda el texto tal cual y deja que el servidor responda
    const n = navegador({ ...real });
    await n.c.cargar();
    await n.c.empezar();
    n.dispatch({ tipo: 'estudiante_dice', texto: 'escríbeme a ana@gmail.com' });
    const total = n.e.mensajes.length;
    const r = await real.enviarChat(n.e.mensajes, n.e.perfil);
    expect(r.tipo).toBe('privacidad');
    n.dispatch({ tipo: 'privacidad', texto: r.texto, descartar: r.descartar.map((i) => i + (total - n.e.mensajes.length)) });
    expect(JSON.stringify(n.e)).not.toContain('ana@gmail.com');
    expect(n.e.aviso).toMatch(/correo/);
  });

  it('no pide rutas si un campo de texto del perfil trae datos personales', async () => {
    let llamadas = 0;
    const real = { obtenerInicio, enviarChat, pedirRutas };
    const n = navegador({ ...real, pedirRutas: (p) => (llamadas++, real.pedirRutas(p)) });
    await n.c.cargar();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: { ...n.e.ejemplos[0].perfil, preocupacion: 'llámame 987654321' } });
    await n.c.confirmar();
    expect(llamadas).toBe(0);
    expect(n.e.paso).toBe('confirmar');
    expect(n.e.perfil.confirmado).toBe(false);
    expect(n.e.aviso).toMatch(/celular/);
  });
});

describe('R4 en el navegador contra el servidor', () => {
  it('rutas → "Cómo llego" → hoja para casa → volver, con el glosario sin revisar oculto', async () => {
    const n = navegador();
    await n.c.cargar();
    expect(n.e.glosario).toEqual([]); // el borrador del repositorio no está revisado
    expect(n.e.glosarioPendiente).toBe(7);
    n.dispatch({ tipo: 'usar_ejemplo', perfil: n.e.ejemplos[2].perfil });
    await n.c.confirmar();
    const id = n.e.rutas[0].id;
    n.dispatch({ tipo: 'ver_como_llego', id });
    expect(n.e.paso).toBe('como_llego');
    expect(n.e.rutaId).toBe(id);
    n.dispatch({ tipo: 'ver_hoja' });
    expect(n.e.paso).toBe('casa');
    n.dispatch({ tipo: 'volver_rutas' });
    expect(n.e.paso).toBe('rutas');
  });
});
