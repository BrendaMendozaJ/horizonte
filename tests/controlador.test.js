// Peticiones repetidas o "huérfanas": el controlador manda UNA petición a la vez y una respuesta que llega tarde
// (después de "Empezar de nuevo") no se mezcla con la conversación nueva. Todo con una API falsa: sin red ni modelo.
import { describe, expect, it } from 'vitest';
import { ErrorApi } from '../src/api.js';
import { crearControlador } from '../src/controlador.js';
import { estadoInicial, perfilVacio, reducir } from '../src/flujo.js';

/** Una promesa que se resuelve o falla cuando el test lo decide. */
function diferida() {
  let ok;
  let fallo;
  const promesa = new Promise((a, b) => {
    ok = a;
    fallo = b;
  });
  return { promesa, ok, fallo };
}

const respuestaChat = (texto, perfil = perfilVacio(), tipo = 'pregunta') => ({ tipo, texto, perfil, modo: 'simulado', sugerencias: [] });

function crear() {
  const caja = { estado: { ...estadoInicial, paso: 'portada', modo: 'simulado' } };
  const chat = []; // cada llamada: { mensajes, perfil, d }
  const rutas = [];
  const api = {
    obtenerInicio: async () => ({ modo: 'simulado', etiquetas: [], ejemplos: [], glosario: [], glosarioPendiente: 0 }),
    enviarChat: (mensajes, perfil) => {
      const d = diferida();
      chat.push({ mensajes: structuredClone(mensajes), perfil: structuredClone(perfil), d });
      return d.promesa;
    },
    pedirRutas: (perfil) => {
      const d = diferida();
      rutas.push({ perfil: structuredClone(perfil), d });
      return d.promesa;
    },
  };
  const dispatch = (a) => {
    caja.estado = reducir(caja.estado, a);
  };
  const c = crearControlador({ dispatch, leer: () => caja.estado, api });
  return { caja, dispatch, c, chat, rutas, get e() { return caja.estado; } };
}
const soltar = () => new Promise((ok) => setTimeout(ok, 0));

describe('una sola petición a la vez', () => {
  it('"Empezar" manda UNA petición de chat (sin mensajes: es el saludo) aunque se pulse dos veces seguidas', async () => {
    const n = crear();
    const a = n.c.empezar();
    n.c.empezar();
    expect(n.chat).toHaveLength(1);
    expect(n.chat[0].mensajes).toEqual([]);
    n.chat[0].d.ok(respuestaChat('¿Qué te gusta?'));
    await a;
    expect(n.e.mensajes).toHaveLength(1);
  });

  it('enviar dos veces seguidas (doble toque en una sugerencia) manda UNA petición y guarda UN mensaje del estudiante', async () => {
    const n = crear();
    const e = n.c.empezar();
    n.chat[0].d.ok(respuestaChat('¿Qué te gusta?'));
    await e;
    const a = n.c.enviar('dibujar');
    n.c.enviar('dibujar');
    expect(n.chat).toHaveLength(2);
    expect(n.e.mensajes.filter((m) => m.rol === 'estudiante')).toHaveLength(1);
    n.chat[1].d.ok(respuestaChat('¿Y los cursos?'));
    await a;
  });

  it('cada petición de chat (menos el saludo) termina en un mensaje NUEVO del estudiante', async () => {
    const n = crear();
    const e = n.c.empezar();
    n.chat[0].d.ok(respuestaChat('¿Qué te gusta?'));
    await e;
    for (const t of ['dibujar', 'Matemática AD', 'creatividad']) {
      const p = n.c.enviar(t);
      const ultima = n.chat.at(-1);
      expect(ultima.mensajes.at(-1)).toEqual({ rol: 'estudiante', texto: t });
      ultima.d.ok(respuestaChat('Siguiente'));
      await p;
    }
    expect(n.chat).toHaveLength(4); // saludo + 3 respuestas
  });

  it('confirmar dos veces seguidas pide las rutas UNA vez', async () => {
    const n = crear();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: { ...perfilVacio(), intereses: ['dibujar'] } });
    const a = n.c.confirmar();
    n.c.confirmar();
    expect(n.rutas).toHaveLength(1);
    n.rutas[0].d.ok({ tipo: 'pregunta', texto: 'Cuéntame más', perfil: perfilVacio(), modo: 'simulado' });
    await a;
  });

  it('"Intentar de nuevo" pulsado dos veces repite la petición UNA vez', async () => {
    const n = crear();
    const e = n.c.empezar();
    n.chat[0].d.fallo(new ErrorApi('No pude conectarme.'));
    await e;
    expect(n.e.error?.reintento).toBe('chat');
    const a = n.c.reintentar();
    n.c.reintentar();
    expect(n.chat).toHaveLength(2);
    n.chat[1].d.ok(respuestaChat('¿Qué te gusta?'));
    await a;
  });

  it('después de un error se puede volver a intentar (la protección no se queda trabada)', async () => {
    const n = crear();
    const e = n.c.empezar();
    n.chat[0].d.fallo(new ErrorApi('Falló.'));
    await e;
    const a = n.c.reintentar();
    expect(n.chat).toHaveLength(2);
    n.chat[1].d.ok(respuestaChat('Hola'));
    await a;
    expect(n.e.error).toBe(null);
  });
});

describe('una respuesta que llega tarde no se mezcla con la conversación nueva', () => {
  async function conPeticionPendiente() {
    const n = crear();
    const e = n.c.empezar();
    n.chat[0].d.ok(respuestaChat('¿Qué te gusta?'));
    await e;
    const vieja = n.c.enviar('mi respuesta de la conversación vieja');
    return { n, vieja, ultima: n.chat.at(-1) };
  }

  it('"Empezar de nuevo" mientras se espera una respuesta, y luego "Empezar": la respuesta vieja se descarta', async () => {
    const { n, ultima } = await conPeticionPendiente();
    n.c.reiniciar();
    const nueva = n.c.empezar(); // otra persona usa el mismo celular
    expect(n.chat).toHaveLength(3); // la protección NO bloquea la conversación nueva
    ultima.d.ok(respuestaChat('RESPUESTA-VIEJA', { ...perfilVacio(), intereses: ['dibujar'] }));
    await soltar();
    expect(JSON.stringify(n.e.mensajes)).not.toContain('RESPUESTA-VIEJA');
    expect(n.e.perfil.intereses).toEqual([]); // el perfil de la conversación vieja no pasa a la nueva
    n.chat[2].d.ok(respuestaChat('¿Qué te gusta?'));
    await nueva;
    expect(n.e.mensajes.map((m) => m.texto)).toEqual(['¿Qué te gusta?']);
  });

  it('un error que llega tarde tampoco aparece en la conversación nueva', async () => {
    const { n, ultima } = await conPeticionPendiente();
    n.c.reiniciar();
    const nueva = n.c.empezar();
    ultima.d.fallo(new ErrorApi('Error de la conversación vieja'));
    await soltar();
    expect(n.e.error).toBe(null);
    n.chat[2].d.ok(respuestaChat('Hola'));
    await nueva;
    expect(n.e.error).toBe(null);
  });

  it('unas rutas que llegan tarde tampoco se cuelan', async () => {
    const n = crear();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: { ...perfilVacio(), intereses: ['dibujar'] } });
    const vieja = n.c.confirmar();
    n.c.reiniciar();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: { ...perfilVacio(), intereses: ['programar'] } });
    n.rutas[0].d.ok({ tipo: 'rutas', rutas: [{ id: 'C01' }], modo: 'simulado' });
    await vieja;
    expect(n.e.paso).toBe('confirmar');
    expect(n.e.rutas).toEqual([]);
  });
});
