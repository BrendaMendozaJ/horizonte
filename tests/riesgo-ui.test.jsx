// Pantalla y flujo ante riesgo: texto fijo (de src/textos.js) rotulado como regla fija, sin IA, que no se borra y no deja seguir la entrevista.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Riesgo from '../src/componentes/Riesgo.jsx';
import { crearControlador } from '../src/controlador.js';
import { estadoInicial, perfilVacio, reducir } from '../src/flujo.js';
import { ROTULO_REGLA_FIJA, TEXTO_AYUDA_RIESGO } from '../src/textos.js';

// Copia literal del texto que entregó el equipo: si alguien lo cambia sin querer, esta prueba falla.
const TEXTO_ENTREGADO =
  'Lo que acabas de contar es importante y no tienes que pasarlo a solas. Horizonte solo orienta sobre estudios y no puede darte la ayuda que necesitas. Habla hoy con una persona adulta de confianza, como alguien de tu familia, tu tutor o un docente. También puedes llamar gratis al 113 y elegir la opción 5, de salud mental del Minsa. Si corres peligro ahora, busca a un adulto que esté cerca y pidan atención de emergencia.';
const nada = () => {};

describe('texto fijo', () => {
  it('es EXACTAMENTE el texto entregado, y vive en src/textos.js', () => {
    expect(TEXTO_AYUDA_RIESGO).toBe(TEXTO_ENTREGADO);
  });
  it('está rotulado como regla fija, no como IA, y no se marca como revisado por el equipo', () => {
    expect(ROTULO_REGLA_FIJA).toMatch(/Regla fija de Horizonte \(no es de la IA\)/);
    const fuente = readFileSync('src/textos.js', 'utf8');
    expect(fuente).toMatch(/NO está marcado como revisado/);
    expect(fuente).not.toMatch(/revisado por el equipo:?\s*sí|revisado:\s*true/i);
  });
  it('el servidor no tiene copia del texto de ayuda (solo manda la señal)', () => {
    for (const f of ['backend/api/manejadores.js', 'backend/agente/prompt.js', 'backend/agente/herramientas.js', 'backend/agente/agente.js']) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/Minsa|opción 5|113/);
    }
  });
});

describe('pantalla de ayuda', () => {
  const h = renderToStaticMarkup(<Riesgo onReiniciar={nada} />);
  it('muestra el texto exacto en un solo párrafo, con el rótulo de regla fija', () => {
    expect(h).toContain(`<p class="texto-ayuda">${TEXTO_ENTREGADO}</p>`);
    expect(h).toContain('Regla fija de Horizonte (no es de la IA)');
  });
  it('se anuncia como alerta, no dice IA ni texto de prueba, y no ofrece continuar la entrevista', () => {
    expect(h).toContain('role="alert"');
    expect(h).not.toMatch(/Interpretación de la IA|Texto de prueba|Enviar|Tu respuesta/);
    expect(h).toContain('Empezar de nuevo');
    expect(h).not.toMatch(/textarea|<form/);
  });
});

describe('flujo: la ayuda sustituye a todo y no deja datos', () => {
  const conDatos = {
    ...estadoInicial,
    paso: 'chat',
    modo: 'bedrock',
    mensajes: [{ rol: 'asistente', texto: 'Hola' }, { rol: 'estudiante', texto: 'me quiero morir' }],
    perfil: { ...perfilVacio(), intereses: ['dibujar'], preocupacion: 'ya no quiero vivir' },
    sugerencias: ['x'],
    rutas: [{ id: 'C01' }],
    antesDeElegir: ['y'],
    ocupado: true,
    error: { mensaje: 'e', reintento: 'chat' },
    aviso: 'a',
  };

  it.each(['chat', 'confirmar', 'rutas', 'como_llego', 'casa'])('desde «%s»: pasa a "riesgo" y borra mensajes, perfil, rutas y avisos', (paso) => {
    const e = reducir({ ...conDatos, paso }, { tipo: 'riesgo' });
    expect(e.paso).toBe('riesgo');
    expect(e.mensajes).toEqual([]);
    expect(e.perfil).toEqual(perfilVacio());
    expect(e.rutas).toEqual([]);
    expect(e.sugerencias).toEqual([]);
    expect(e.antesDeElegir).toEqual([]);
    expect(e).toMatchObject({ ocupado: false, error: null, aviso: null });
    expect(JSON.stringify(e)).not.toMatch(/morir|vivir/);
  });

  it('una respuesta que llega tarde NO saca de la pantalla de ayuda', () => {
    const e = reducir(conDatos, { tipo: 'riesgo' });
    for (const a of [
      { tipo: 'chat_ok', respuesta: { tipo: 'pregunta', texto: 'Siguiente pregunta', perfil: perfilVacio() } },
      { tipo: 'rutas_ok', rutas: [{ id: 'C01' }] },
      { tipo: 'rutas_pregunta', respuesta: { texto: 'x', perfil: perfilVacio() } },
      { tipo: 'falla', mensaje: 'x', reintento: 'chat' },
      { tipo: 'privacidad', texto: 'x', descartar: [0] },
    ]) {
      expect(reducir(e, a).paso, a.tipo).toBe('riesgo');
    }
  });

  it('solo "Empezar de nuevo" sale de la ayuda, y deja todo en blanco', () => {
    const e = reducir(reducir(conDatos, { tipo: 'riesgo' }), { tipo: 'reiniciar' });
    expect(e.paso).toBe('portada');
    expect(e.mensajes).toEqual([]);
  });
});

describe('controlador', () => {
  function crear(respuesta) {
    const caja = { estado: { ...estadoInicial, paso: 'chat', modo: 'bedrock' } };
    const llamadas = [];
    const api = {
      obtenerInicio: async () => ({}),
      enviarChat: async (...a) => {
        llamadas.push(['chat', ...a]);
        return respuesta ?? { tipo: 'pregunta', texto: '¿Y los cursos?', perfil: perfilVacio(), modo: 'bedrock' };
      },
      pedirRutas: async (...a) => {
        llamadas.push(['rutas', ...a]);
        return respuesta?.tipo === 'riesgo' ? respuesta : { tipo: 'rutas', rutas: [], modo: 'bedrock' };
      },
    };
    const dispatch = (a) => {
      caja.estado = reducir(caja.estado, a);
    };
    return { c: crearControlador({ dispatch, leer: () => caja.estado, api }), llamadas, dispatch, get e() { return caja.estado; } };
  }

  it('si la persona escribe una señal de riesgo, el mensaje ni sale del navegador: se muestra la ayuda', async () => {
    const n = crear();
    await n.c.enviar('me quiero morir');
    expect(n.llamadas).toEqual([]);
    expect(n.e.paso).toBe('riesgo');
    expect(n.e.mensajes).toEqual([]);
  });

  it('si el servidor responde "riesgo", se muestra la ayuda y no queda el mensaje en el historial', async () => {
    const n = crear({ tipo: 'riesgo', modo: 'bedrock' });
    await n.c.enviar('ya no puedo más con nada');
    expect(n.llamadas).toHaveLength(1);
    expect(n.e.paso).toBe('riesgo');
    expect(JSON.stringify(n.e)).not.toContain('ya no puedo');
  });

  it('el servidor puede responder "riesgo" también al pedir rutas', async () => {
    const n = crear({ tipo: 'riesgo', modo: 'bedrock' });
    n.dispatch({ tipo: 'usar_ejemplo', perfil: { ...perfilVacio(), intereses: ['dibujar'] } });
    await n.c.confirmar();
    expect(n.e.paso).toBe('riesgo');
  });

  it('en "Esto entendí", un campo de texto con señal de riesgo no se envía: se muestra la ayuda', async () => {
    const n = crear();
    n.dispatch({ tipo: 'usar_ejemplo', perfil: { ...perfilVacio(), intereses: ['dibujar'], preocupacion: 'odio mi vida' } });
    await n.c.confirmar();
    expect(n.llamadas).toEqual([]);
    expect(n.e.paso).toBe('riesgo');
    expect(n.e.perfil.preocupacion).toBe(null);
  });

  it('expresiones cotidianas pasan normal', async () => {
    const n = crear();
    await n.c.enviar('matemática me mata');
    expect(n.llamadas).toHaveLength(1);
    expect(n.e.paso).toBe('chat');
  });

  it('estando en la ayuda, enviar o confirmar no hacen nada', async () => {
    const n = crear();
    n.dispatch({ tipo: 'riesgo' });
    await n.c.enviar('dibujar');
    await n.c.confirmar();
    await n.c.reintentar();
    expect(n.llamadas).toEqual([]);
    expect(n.e.paso).toBe('riesgo');
  });
});
