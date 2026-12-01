// Tope de preguntas de seguimiento: máximo 2 en toda la entrevista, garantizado por el CÓDIGO (no solo por el prompt).
// Una pregunta es "de seguimiento" si el modelo la declara así, si repite un tema ya preguntado, o si no declara tema (ante la duda, cuenta).
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { promptConversar } from '../backend/agente/prompt.js';
import { crearApi } from '../backend/api/manejadores.js';
import { MAX_SEGUIMIENTOS, TEMAS, contarSeguimientos } from '../backend/dominio/entrevista.js';
import { SALUDO_INICIAL } from '../backend/dominio/explicaciones.js';
import { perfilVacio, validarMensajes } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { estadoInicial, mensajesParaEnviar, reducir } from '../src/flujo.js';
import { catalogo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, usar } from './ayudas-agente.js';

const est = (texto) => ({ rol: 'estudiante', texto });
const asi = (texto, tema) => ({ rol: 'asistente', texto, ...(tema ? { tema } : {}) });

describe('contarSeguimientos (sobre lo que se mostró)', () => {
  it('cada tema nuevo es una pregunta base; no cuenta', () => {
    expect(contarSeguimientos([asi('a', 'intereses'), est('x'), asi('b', 'cursos'), est('y'), asi('c', 'fortalezas')]).seguimientos).toBe(0);
  });
  it('un tema repetido cuenta como seguimiento', () => {
    expect(contarSeguimientos([asi('a', 'intereses'), est('x'), asi('b', 'intereses'), est('y'), asi('c', 'intereses')]).seguimientos).toBe(2);
  });
  it('"seguimiento" declarado cuenta', () => {
    expect(contarSeguimientos([asi('a', 'intereses'), asi('b', 'seguimiento'), asi('c', 'seguimiento')]).seguimientos).toBe(2);
  });
  it('sin tema, o con un tema inventado, cuenta como seguimiento (ante la duda, cuenta)', () => {
    expect(contarSeguimientos([asi('a'), asi('b', 'chismes')]).seguimientos).toBe(2);
  });
  it('lo que dijo el estudiante no cuenta', () => {
    expect(contarSeguimientos([est('a'), est('b')]).seguimientos).toBe(0);
  });
  it('el máximo es 2 y hay 7 temas posibles más "seguimiento"', () => {
    expect(MAX_SEGUIMIENTOS).toBe(2);
    expect(TEMAS).toEqual(['intereses', 'cursos', 'fortalezas', 'presupuesto', 'preferencia', 'preocupacion', 'seguimiento']);
  });
});

describe('el tema viaja con el mensaje del asistente y no con el del estudiante', () => {
  it('validarMensajes conserva un tema válido en mensajes del asistente y descarta el resto', () => {
    const r = validarMensajes([
      { rol: 'asistente', texto: 'a', tema: 'cursos' },
      { rol: 'asistente', texto: 'b', tema: 'inventado' },
      { rol: 'estudiante', texto: 'c', tema: 'cursos' },
      { rol: 'estudiante', texto: 'd' },
    ]);
    expect(r.ok).toBe(true);
    expect(r.valor).toEqual([{ rol: 'asistente', texto: 'a', tema: 'cursos' }, { rol: 'asistente', texto: 'b' }, { rol: 'estudiante', texto: 'c' }, { rol: 'estudiante', texto: 'd' }]);
  });
  it('el navegador guarda el tema de lo que muestra y lo devuelve al servidor', () => {
    let e = reducir({ ...estadoInicial, paso: 'chat' }, { tipo: 'chat_ok', respuesta: { tipo: 'pregunta', texto: SALUDO_INICIAL, origen: 'fijo', tema: 'intereses', perfil: perfilVacio() } });
    e = reducir(e, { tipo: 'estudiante_dice', texto: 'dibujar' });
    expect(mensajesParaEnviar(e)).toEqual([{ rol: 'asistente', texto: SALUDO_INICIAL, tema: 'intereses' }, { rol: 'estudiante', texto: 'dibujar' }]);
  });
  it('el saludo fijo llega marcado como tema "intereses"', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    expect((await api.chat({ mensajes: [], perfil: perfilVacio() })).cuerpo.tema).toBe('intereses');
  });
});

/** Modelo falso que siempre pregunta con el tema que se le diga (o sin tema). */
function modeloQuePregunta(tema) {
  let llamadas = 0;
  return {
    modo: 'bedrock',
    get llamadas() {
      return llamadas;
    },
    conversar: async () => {
      llamadas++;
      return { accion: 'pregunta', texto: `Pregunta ${llamadas}`, ...(tema ? { tema } : {}), perfil: { ...perfilVacio(), intereses: ['dibujar'] } };
    },
  };
}

describe('la API garantiza máximo 2 preguntas de seguimiento', () => {
  /** Simula la conversación como el navegador: guarda lo mostrado (con su tema) y responde "no lo sé aún". */
  async function conversar(modelo, turnos = 8) {
    const api = crearApi({ catalogo, ejemplos, modelo, log: () => {} });
    const mensajes = [];
    const mostradas = [];
    let r = await api.chat({ mensajes, perfil: perfilVacio() });
    mensajes.push(asi(r.cuerpo.texto, r.cuerpo.tema));
    mostradas.push(r.cuerpo);
    for (let i = 0; i < turnos && r.cuerpo.tipo === 'pregunta'; i++) {
      mensajes.push(est('no lo sé aún'));
      r = await api.chat({ mensajes: mensajes.slice(-20), perfil: r.cuerpo.perfil });
      if (r.cuerpo.tipo === 'pregunta') {
        mensajes.push(asi(r.cuerpo.texto, r.cuerpo.tema));
        mostradas.push(r.cuerpo);
      }
    }
    return { final: r.cuerpo, mensajes, mostradas };
  }

  it('si el modelo declara "seguimiento" siempre, la 3.ª pregunta de seguimiento NO se muestra: se pasa a "Esto entendí"', async () => {
    const modelo = modeloQuePregunta('seguimiento');
    const { final, mensajes } = await conversar(modelo);
    expect(final.tipo).toBe('confirmar');
    expect(contarSeguimientos(mensajes).seguimientos).toBe(2);
    expect(modelo.llamadas).toBe(3); // 2 preguntas mostradas + la que se descartó
  });

  it('si repite el mismo tema, también cuenta (aunque lo declare como tema normal)', async () => {
    const { final, mensajes } = await conversar(modeloQuePregunta('cursos'));
    // 1.ª vez "cursos" es base; las siguientes repiten → seguimiento
    expect(final.tipo).toBe('confirmar');
    expect(contarSeguimientos(mensajes).seguimientos).toBeLessThanOrEqual(2);
  });

  it('si NO declara tema (un modelo que se olvida), cada pregunta cuenta como seguimiento', async () => {
    const { final, mensajes } = await conversar(modeloQuePregunta(undefined));
    expect(final.tipo).toBe('confirmar');
    expect(contarSeguimientos(mensajes).seguimientos).toBeLessThanOrEqual(2);
  });

  it('la 4.ª petición con modelo (caso del P03 real) no puede producir 3 seguimientos', async () => {
    const modelo = modeloQuePregunta('seguimiento');
    const { mostradas } = await conversar(modelo, 4);
    const seguimientos = mostradas.filter((m) => m.tema === 'seguimiento').length;
    expect(seguimientos).toBeLessThanOrEqual(2);
  });

  it('el tope también se cumple SIN ningún interés: se muestra "Esto entendí" y el estudiante agrega uno ahí', async () => {
    const sinInteres = { modo: 'bedrock', conversar: async () => ({ accion: 'pregunta', texto: '¿Y?', tema: 'seguimiento', perfil: perfilVacio() }) };
    const { final } = await conversar(sinInteres);
    expect(final.tipo).toBe('confirmar');
    expect(final.perfil.intereses).toEqual([]);
  });

  it('con temas distintos (el caso normal) no se corta antes de tiempo', async () => {
    const orden = ['cursos', 'fortalezas', 'presupuesto', 'preferencia', 'preocupacion'];
    let i = 0;
    const modelo = { modo: 'bedrock', conversar: async () => ({ accion: 'pregunta', texto: `P${i}`, tema: orden[i++ % orden.length], perfil: { ...perfilVacio(), intereses: ['dibujar'] } }) };
    const { mostradas } = await conversar(modelo, 5);
    expect(mostradas.map((m) => m.tema)).toEqual(['intereses', 'cursos', 'fortalezas', 'presupuesto', 'preferencia', 'preocupacion']);
  });

  it('un cliente que borra los temas del historial solo consigue que se corte antes', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: modeloQuePregunta('seguimiento'), log: () => {} });
    const sinTemas = [asi('uno'), est('a'), asi('dos'), est('b')]; // 2 asistentes sin tema = 2 seguimientos; la 3.ª no se muestra
    const r = await api.chat({ mensajes: sinTemas, perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('confirmar');
  });

  it('lo mostrado lleva su tema; el texto de "Esto entendí" no lo lleva', async () => {
    const { mostradas, final } = await conversar(modeloQuePregunta('seguimiento'));
    expect(mostradas.every((m) => TEMAS.includes(m.tema))).toBe(true);
    expect(final.tema).toBeUndefined();
  });
});

describe('el agente declara el tema con una herramienta', () => {
  const h = () => crearHerramientas({ catalogo, perfil: perfilVacio(), fase: 'conversar' });
  it('existe al conversar, acepta solo los temas conocidos y guarda el último', () => {
    const t = h();
    expect(t.toolConfig().tools.map((x) => x.toolSpec.name)).toContain('tema_de_la_pregunta');
    expect(t.ejecutar('tema_de_la_pregunta', { tema: 'cursos' }).estado).toBe('success');
    expect(t.temaDeclarado()).toBe('cursos');
    expect(t.ejecutar('tema_de_la_pregunta', { tema: 'chismes' }).estado).toBe('error');
    expect(t.ejecutar('tema_de_la_pregunta', {}).estado).toBe('error');
    expect(t.temaDeclarado()).toBe('cursos');
  });
  it('no existe al presentar rutas', () => {
    expect(crearHerramientas({ catalogo, perfil: perfilVacio(), fase: 'rutas', candidatas: [] }).toolConfig().tools.map((x) => x.toolSpec.name)).not.toContain('tema_de_la_pregunta');
  });
  it('el agente devuelve el tema declarado junto con la pregunta; sin declarar, no devuelve tema', async () => {
    const con = clienteFalso([usar('tema_de_la_pregunta', { tema: 'cursos' }), decir('¿En qué cursos te va mejor?')]);
    const r1 = await crearAgente({ converse: con.converse, catalogo }).conversar({ mensajes: [est('dibujar')], perfil: perfilVacio() });
    expect(r1).toMatchObject({ accion: 'pregunta', tema: 'cursos' });
    const sin = clienteFalso([decir('¿En qué cursos te va mejor?')]);
    const r2 = await crearAgente({ converse: sin.converse, catalogo }).conversar({ mensajes: [est('dibujar')], perfil: perfilVacio() });
    expect(r2.tema).toBeUndefined();
  });
  it('el prompt pide declarar el tema y avisa que el sistema cuenta los seguimientos', () => {
    const p = promptConversar({ catalogo });
    expect(p).toContain('tema_de_la_pregunta');
    expect(p).toMatch(/máximo 2 en TODA la conversación/);
    expect(p).toMatch(/[Ee]l sistema (las |los )?cuenta/);
    expect(p).toMatch(/seguimiento/);
  });
  it('con agente y cliente Converse falso, 4 turnos que preguntan "seguimiento" no producen 3', async () => {
    const preguntar = (n) => [usar('tema_de_la_pregunta', { tema: 'seguimiento' }), decir(`Seguimiento ${n}`)];
    const cliente = clienteFalso([...preguntar(1), ...preguntar(2), ...preguntar(3), ...preguntar(4)]);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
    const mensajes = [asi(SALUDO_INICIAL, 'intereses')];
    let perfil = { ...perfilVacio(), intereses: ['dibujar'] };
    const mostradas = [];
    for (let i = 0; i < 4; i++) {
      mensajes.push(est('no lo sé aún'));
      const r = await api.chat({ mensajes, perfil });
      if (r.cuerpo.tipo !== 'pregunta') {
        mostradas.push(r.cuerpo.tipo);
        break;
      }
      mostradas.push(r.cuerpo.tema);
      mensajes.push(asi(r.cuerpo.texto, r.cuerpo.tema));
      perfil = r.cuerpo.perfil;
    }
    expect(mostradas).toEqual(['seguimiento', 'seguimiento', 'confirmar']);
  });
});
