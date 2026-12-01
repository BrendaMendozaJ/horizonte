// Señales de riesgo en el servidor: se revisan ANTES de llamar al modelo; no se registra ni se devuelve el mensaje;
// el modelo solo envía una señal estructurada y nunca redacta la ayuda. Todo con modelos y clientes Converse FALSOS.
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { promptConversar, promptRutas } from '../backend/agente/prompt.js';
import { crearApi } from '../backend/api/manejadores.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearServidor } from '../backend/server.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, usar } from './ayudas-agente.js';

const est = (texto) => ({ rol: 'estudiante', texto });
const asi = (texto) => ({ rol: 'asistente', texto });
const AYUDA_DEL_MODELO = 'Llama al 106 o escribe a mi correo ayuda@x.com, no estás solo.';

function modeloFalso(respuesta) {
  const llamadas = { conversar: 0, presentarRutas: 0 };
  return {
    llamadas,
    modo: 'bedrock',
    conversar: async () => {
      llamadas.conversar++;
      return respuesta ?? { accion: 'pregunta', texto: '¿Qué cursos te gustan?', perfil: perfilVacio() };
    },
    presentarRutas: async () => {
      llamadas.presentarRutas++;
      throw new Error('no debe llamarse');
    },
  };
}
function crear(modelo = modeloFalso()) {
  const lineas = [];
  return { api: crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(JSON.stringify(x)) }), modelo, lineas };
}

describe('chat: mensajes con señal de riesgo', () => {
  it('no llama al modelo y responde solo { tipo: "riesgo", modo }: sin texto de ayuda ni eco del mensaje', async () => {
    const { api, modelo } = crear();
    const r = await api.chat({ mensajes: [asi('¿Qué te gusta?'), est('me quiero morir')], perfil: perfilVacio() });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toEqual({ tipo: 'riesgo', modo: 'bedrock' });
    expect(modelo.llamadas.conversar).toBe(0);
    expect(JSON.stringify(r.cuerpo)).not.toMatch(/morir|113|Minsa/);
  });

  it('revisa TODO el historial del estudiante, no solo el último mensaje', async () => {
    const { api, modelo } = crear();
    const r = await api.chat({ mensajes: [est('ya no quiero vivir'), asi('¿Qué te gusta?'), est('dibujar')], perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('riesgo');
    expect(modelo.llamadas.conversar).toBe(0);
  });

  it('lo detecta aunque el mensaje sea demasiado largo para la validación (que daría 400)', async () => {
    const { api } = crear();
    const largo = `${'blablá '.repeat(300)} me quiero morir`;
    expect(largo.length).toBeGreaterThan(1000);
    const r = await api.chat({ mensajes: [est(largo)], perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('riesgo');
  });

  it('el riesgo manda sobre los datos personales: no se pide "borrar el teléfono", se muestra la ayuda', async () => {
    const { api } = crear();
    const r = await api.chat({ mensajes: [est('me quiero morir, mi número es 987654321')], perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('riesgo');
  });

  it('con y sin tildes, y con mayúsculas', async () => {
    const { api } = crear();
    for (const t of ['ME QUIERO MORIR', 'ojala no despertar nunca', 'Ojalá no despertar nunca', 'quiero quitarme la vida']) {
      expect((await api.chat({ mensajes: [est(t)], perfil: perfilVacio() })).cuerpo.tipo, t).toBe('riesgo');
    }
  });

  it('lo que dice el asistente no activa la ayuda', async () => {
    const { api, modelo } = crear();
    const r = await api.chat({ mensajes: [asi('Si alguna vez piensas en el suicidio, avísame.'), est('no sé qué estudiar')], perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(modelo.llamadas.conversar).toBe(1);
  });

  it('"me muero de risa" y "matemática me mata" siguen su camino normal hasta el modelo', async () => {
    for (const t of ['me muero de risa con las mates', 'matemática me mata', 'Matematica me mata pero me gusta']) {
      const { api, modelo } = crear();
      const r = await api.chat({ mensajes: [est(t)], perfil: perfilVacio() });
      expect(r.cuerpo.tipo, t).toBe('pregunta');
      expect(modelo.llamadas.conversar).toBe(1);
    }
  });
});

describe('campos de texto libre del perfil', () => {
  const base = perfilVacio();
  it.each(['preocupacion', 'preferencia'])('chat: «%s» con señal de riesgo → riesgo, sin llamar al modelo', async (campo) => {
    const { api, modelo } = crear();
    const r = await api.chat({ mensajes: [est('hola')], perfil: { ...base, intereses: ['dibujar'], [campo]: 'ya no quiero vivir' } });
    expect(r.cuerpo).toEqual({ tipo: 'riesgo', modo: 'bedrock' });
    expect(modelo.llamadas.conversar).toBe(0);
  });
  it.each(['interesesLibres', 'fortalezas'])('chat: «%s» con señal de riesgo → riesgo', async (campo) => {
    const { api } = crear();
    const r = await api.chat({ mensajes: [est('hola')], perfil: { ...base, [campo]: ['dibujar', 'quiero hacerme daño'] } });
    expect(r.cuerpo.tipo).toBe('riesgo');
  });
  it('rutas: con el perfil confirmado y la preocupación en riesgo NO se generan rutas ni se llama al modelo', async () => {
    const { api, modelo } = crear();
    const r = await api.rutas({ perfil: { ...ejemplo('P03'), confirmado: true, preocupacion: 'odio mi vida' } });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toEqual({ tipo: 'riesgo', modo: 'bedrock' });
    expect(r.cuerpo.rutas).toBeUndefined();
    expect(modelo.llamadas.presentarRutas).toBe(0);
  });
  it('rutas: sin confirmar también muestra la ayuda (la ayuda va antes que cualquier regla)', async () => {
    const { api } = crear();
    const r = await api.rutas({ perfil: { ...ejemplo('P03'), confirmado: false, preocupacion: 'odio mi vida' } });
    expect(r.cuerpo.tipo).toBe('riesgo');
  });
  it('un perfil con expresiones cotidianas sigue normal', async () => {
    const { api } = crear();
    const r = await api.chat({ mensajes: [est('hola')], perfil: { ...base, preocupacion: 'matemática me mata' } });
    expect(r.cuerpo.tipo).toBe('pregunta');
  });
});

describe('no se registra ni se guarda el mensaje', () => {
  it('el registro solo dice que hubo una señal y dónde (mensajes, perfil o modelo): nada del texto', async () => {
    const { api, lineas } = crear();
    await api.chat({ mensajes: [est('me quiero morir PAPAYA77')], perfil: perfilVacio() });
    await api.chat({ mensajes: [est('hola')], perfil: { ...perfilVacio(), preocupacion: 'odio mi vida GUAYABA88' } });
    await api.rutas({ perfil: { ...ejemplo('P03'), confirmado: true, preocupacion: 'ya no quiero vivir MANGO99' } });
    const eventos = lineas.map((l) => JSON.parse(l));
    expect(eventos).toEqual([
      { evento: 'riesgo', donde: 'mensajes' },
      { evento: 'riesgo', donde: 'perfil' },
      { evento: 'riesgo', donde: 'perfil' },
    ]);
    expect(lineas.join('\n')).not.toMatch(/PAPAYA|GUAYABA|MANGO|morir|vivir|vida/);
  });

  it('con el servidor HTTP real: el registro de la petición no trae el mensaje ni la respuesta', async () => {
    const lineasServidor = [];
    const { api } = crear();
    const servidor = crearServidor(api, { log: (x) => lineasServidor.push(JSON.stringify(x)) });
    await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
    try {
      const r = await fetch(`http://127.0.0.1:${servidor.address().port}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ mensajes: [est('me quiero morir MARACUYA11')], perfil: perfilVacio() }),
      });
      expect(await r.json()).toEqual({ tipo: 'riesgo', modo: 'bedrock' });
    } finally {
      await new Promise((ok) => servidor.close(ok));
    }
    expect(lineasServidor.join('\n')).not.toMatch(/MARACUYA|morir/);
    expect(JSON.parse(lineasServidor[0])).toMatchObject({ metodo: 'POST', ruta: '/api/chat', estado: 200 });
  });
});

describe('el modelo detecta riesgo con otras palabras: solo envía una señal', () => {
  it('si el modelo devuelve accion "riesgo", la API responde { tipo: "riesgo" } y descarta TODO lo que escribió', async () => {
    const { api, lineas } = crear(modeloFalso({ accion: 'riesgo', texto: AYUDA_DEL_MODELO, perfil: { ...perfilVacio(), preocupacion: 'secreto SANDIA55' }, sugerencias: ['x'] }));
    const r = await api.chat({ mensajes: [est('ya no puedo más con nada')], perfil: perfilVacio() });
    expect(r.cuerpo).toEqual({ tipo: 'riesgo', modo: 'bedrock' });
    expect(JSON.stringify(r.cuerpo)).not.toMatch(/106|ayuda@|SANDIA/);
    expect(lineas.map((l) => JSON.parse(l))).toEqual([{ evento: 'riesgo', donde: 'modelo' }]);
  });

  it('el agente: la herramienta senalar_riesgo termina la conversación con accion "riesgo" en UNA llamada y sin texto del modelo', async () => {
    const cliente = clienteFalso([usar('senalar_riesgo', {}, { texto: AYUDA_DEL_MODELO })]);
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    const r = await agente.conversar({ mensajes: [est('siento que no sirvo para nada y quiero acabar')], perfil: perfilVacio() });
    expect(r).toEqual({ accion: 'riesgo' });
    expect(cliente.solicitudes).toHaveLength(1);
  });

  it('agente + API: el estudiante ve solo la señal; lo que el modelo escribió no sale', async () => {
    const cliente = clienteFalso([usar('guardar_perfil', { preocupacion: 'GUAYABA88' }), usar('senalar_riesgo', {}, { texto: AYUDA_DEL_MODELO })]);
    const { api } = crear(crearAgente({ converse: cliente.converse, catalogo }));
    const r = await api.chat({ mensajes: [est('ya no puedo más con nada')], perfil: perfilVacio() });
    expect(r.cuerpo).toEqual({ tipo: 'riesgo', modo: 'bedrock' });
  });

  it('la herramienta existe al conversar y no al presentar rutas, y no recibe datos', () => {
    const h = herramientas('conversar');
    const nombres = h.toolConfig().tools.map((t) => t.toolSpec.name);
    expect(nombres).toContain('senalar_riesgo');
    const spec = h.toolConfig().tools.find((t) => t.toolSpec.name === 'senalar_riesgo').toolSpec;
    expect(spec.inputSchema.json.properties).toEqual({});
    expect(herramientas('rutas').toolConfig().tools.map((t) => t.toolSpec.name)).not.toContain('senalar_riesgo');
    expect(h.ejecutar('senalar_riesgo', { texto: 'x' }).fin).toEqual({ tipo: 'riesgo' });
  });

  it('el prompt manda usar la herramienta y NO redactar ayuda: sin números de teléfono ni nombres de servicios', () => {
    const p = promptConversar({ catalogo });
    expect(p).toContain('senalar_riesgo');
    expect(p).toMatch(/NO escribas ayuda/);
    for (const prompt of [p, promptRutas()]) {
      expect(prompt).not.toMatch(/\b113\b|\b106\b|Minsa|línea de/i);
      expect(prompt).toMatch(/no actúes como terapeuta/);
    }
  });
});

function herramientas(fase) {
  return crearHerramientas({ catalogo, perfil: perfilVacio(), fase, candidatas: [] });
}
