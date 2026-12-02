// Tope de preguntas de seguimiento: máximo 2 en toda la entrevista, garantizado por el CÓDIGO (no solo por el prompt).
// Una pregunta es "de seguimiento" si el modelo la declara así, si repite un tema ya preguntado, o si no declara tema (ante la duda, cuenta).
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { promptConversar } from '../backend/agente/prompt.js';
import { crearApi } from '../backend/api/manejadores.js';
import { MAX_SEGUIMIENTOS, TEMAS, contarSeguimientos } from '../backend/dominio/entrevista.js';
import { BANCO, SALUDO_INICIAL, TEMAS_PREGUNTA, TEXTOS_DEL_BANCO } from '../backend/dominio/banco.js';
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

/** Modelo falso que siempre propone el mismo tema (o ninguno) y guarda un solo interés. */
function modeloQuePropone(tema, perfilDelModelo = { ...perfilVacio(), intereses: ['dibujar'] }) {
  let llamadas = 0;
  return {
    modo: 'bedrock',
    get llamadas() {
      return llamadas;
    },
    conversar: async ({ perfil }) => {
      llamadas++;
      return { accion: 'pregunta', texto: `TEXTO-DEL-MODELO-${llamadas}`, ...(tema ? { tema } : {}), perfil: { ...perfil, ...perfilDelModelo } };
    },
  };
}

describe('la API garantiza máximo 2 preguntas de seguimiento (el texto sale del banco fijo)', () => {
  /** Simula la conversación como el navegador: guarda lo mostrado (con su tema) y responde con algo que tiene contenido (con "no lo sé" la entrevista termina antes: ver BLOQUE 2). */
  async function conversar(modelo, turnos = 12) {
    const api = crearApi({ catalogo, ejemplos, modelo, log: () => {} });
    const mensajes = [];
    const mostradas = [];
    let r = await api.chat({ mensajes, perfil: perfilVacio() });
    mensajes.push(asi(r.cuerpo.texto, r.cuerpo.tema));
    mostradas.push(r.cuerpo);
    for (let i = 0; i < turnos && r.cuerpo.tipo === 'pregunta'; i++) {
      mensajes.push(est('a veces dibujo'));
      r = await api.chat({ mensajes: mensajes.slice(-20), perfil: r.cuerpo.perfil });
      if (r.cuerpo.tipo === 'pregunta') {
        mensajes.push(asi(r.cuerpo.texto, r.cuerpo.tema));
        mostradas.push(r.cuerpo);
      }
    }
    return { final: r.cuerpo, mensajes, mostradas };
  }

  it.each([['intereses'], ['seguimiento'], [undefined], ['chismes']])('si el modelo propone siempre «%s»: nunca más de 2 seguimientos, nunca un texto repetido y termina en "Esto entendí"', async (tema) => {
    const modelo = modeloQuePropone(tema);
    const { final, mensajes, mostradas } = await conversar(modelo);
    expect(final.tipo).toBe('confirmar');
    expect(contarSeguimientos(mensajes).seguimientos).toBeLessThanOrEqual(2);
    const textos = mostradas.map((m) => m.texto);
    expect(new Set(textos).size).toBe(textos.length); // ninguna pregunta se repite
    expect(textos.slice(1)).not.toContain(SALUDO_INICIAL); // y el saludo no vuelve
    expect(textos.every((t) => TEXTOS_DEL_BANCO.includes(t))).toBe(true); // todas del banco
    expect(JSON.stringify(mostradas)).not.toContain('TEXTO-DEL-MODELO'); // nada de lo que escribió el modelo
    expect(textos.length).toBeLessThanOrEqual(7);
  });

  it('la 3.ª pregunta de seguimiento no existe: con el cupo agotado, la pregunta que sale es de un tema NUEVO (o se pasa a "Esto entendí")', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: modeloQuePropone('intereses'), log: () => {} });
    const historial = [asi(SALUDO_INICIAL, 'intereses'), est('x'), asi(BANCO.intereses.variantes[1], 'intereses'), est('y'), asi(BANCO.intereses.variantes[2], 'intereses'), est('z')];
    expect(contarSeguimientos(historial).seguimientos).toBe(2);
    const r = await api.chat({ mensajes: historial, perfil: { ...perfilVacio(), intereses: ['dibujar'] } });
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(r.cuerpo.tema).not.toBe('intereses'); // ya no hay variantes de "intereses" ni cupo para seguimientos
    expect(contarSeguimientos([...historial, asi(r.cuerpo.texto, r.cuerpo.tema)]).seguimientos).toBe(2);
  });

  it('un cliente que borra los temas del historial no consigue más seguimientos: lo sin tema cuenta como seguimiento', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: modeloQuePropone('intereses'), log: () => {} });
    const sinTemas = [asi('uno'), est('a'), asi('dos'), est('b')]; // 2 asistentes sin tema = 2 seguimientos
    const r = await api.chat({ mensajes: sinTemas, perfil: { ...perfilVacio(), intereses: ['dibujar'] } });
    expect(r.cuerpo.tema).not.toBe('intereses');
  });

  it('la 4.ª petición con modelo (caso del P03 real) no puede producir 3 seguimientos', async () => {
    const { mostradas, mensajes } = await conversar(modeloQuePropone('seguimiento'), 4);
    expect(contarSeguimientos([...mensajes]).seguimientos).toBeLessThanOrEqual(2);
    expect(mostradas.length).toBeLessThanOrEqual(5);
  });

  it('el tope también se cumple SIN ningún interés: se muestra "Esto entendí" y el estudiante agrega uno ahí', async () => {
    const { final, mensajes } = await conversar(modeloQuePropone('intereses', perfilVacio()));
    expect(final.tipo).toBe('confirmar');
    expect(final.perfil.intereses).toEqual([]);
    expect(contarSeguimientos(mensajes).seguimientos).toBeLessThanOrEqual(2);
  });

  it('con temas distintos (el caso normal) se recorren los temas del banco, sin cortar antes de tiempo', async () => {
    const orden = ['cursos', 'fortalezas', 'presupuesto', 'preferencia', 'preocupacion'];
    let i = 0;
    const modelo = { modo: 'bedrock', conversar: async ({ perfil }) => ({ accion: 'pregunta', tema: orden[i++ % orden.length], perfil: { ...perfil, intereses: ['dibujar'] } }) };
    const { mostradas } = await conversar(modelo, 5);
    expect(mostradas.map((m) => m.tema)).toEqual(['intereses', 'preferencia', 'fortalezas', 'presupuesto', 'cursos', 'preocupacion']); // después de los intereses va siempre «carrera en mente»
    expect(mostradas.map((m) => m.origen)).toEqual(Array(6).fill('fijo'));
  });

  it('lo mostrado lleva su tema; el texto de "Esto entendí" no lo lleva', async () => {
    const { mostradas, final } = await conversar(modeloQuePropone('intereses'));
    expect(mostradas.every((m) => TEMAS.includes(m.tema))).toBe(true);
    expect(final.tema).toBeUndefined();
  });
});

describe('el agente propone el tema con una herramienta que termina su turno', () => {
  const h = () => crearHerramientas({ catalogo, perfil: perfilVacio(), fase: 'conversar' });
  it('existe al conversar, acepta solo los 6 temas del banco y termina el turno con ese tema', () => {
    const t = h();
    expect(t.toolConfig().tools.map((x) => x.toolSpec.name)).toContain('tema_de_la_pregunta');
    expect(t.toolConfig().tools.find((x) => x.toolSpec.name === 'tema_de_la_pregunta').toolSpec.inputSchema.json.properties.tema.enum).toEqual(TEMAS_PREGUNTA);
    expect(t.ejecutar('tema_de_la_pregunta', { tema: 'cursos' })).toMatchObject({ estado: 'success', fin: { tipo: 'pregunta', tema: 'cursos' } });
    for (const malo of ['chismes', 'seguimiento', '', undefined]) expect(t.ejecutar('tema_de_la_pregunta', { tema: malo }).estado, String(malo)).toBe('error');
    expect(t.ejecutar('tema_de_la_pregunta', {}).estado).toBe('error');
  });
  it('no existe al presentar rutas', () => {
    expect(crearHerramientas({ catalogo, perfil: perfilVacio(), fase: 'rutas', candidatas: [] }).toolConfig().tools.map((x) => x.toolSpec.name)).not.toContain('tema_de_la_pregunta');
  });
  it('el agente devuelve el tema que propuso; si no propuso ninguno, no devuelve tema; y nunca el texto', async () => {
    const con = clienteFalso([usar('tema_de_la_pregunta', { tema: 'cursos' })]);
    const r1 = await crearAgente({ converse: con.converse, catalogo }).conversar({ mensajes: [est('dibujar')], perfil: perfilVacio() });
    expect(r1).toMatchObject({ accion: 'pregunta', tema: 'cursos' });
    expect(r1.texto).toBeUndefined();
    const sin = clienteFalso([decir('¿En qué cursos te va mejor?')]);
    const r2 = await crearAgente({ converse: sin.converse, catalogo }).conversar({ mensajes: [est('dibujar')], perfil: perfilVacio() });
    expect(r2.tema).toBeUndefined();
    expect(r2.texto).toBeUndefined();
  });
  it('si en un turno terminan varias herramientas, manda la más seria: riesgo > confirmar > pregunta', async () => {
    const dos = (a, b) => ({ output: { message: { role: 'assistant', content: [{ toolUse: { toolUseId: 'a', name: a[0], input: a[1] } }, { toolUse: { toolUseId: 'b', name: b[0], input: b[1] } }] } }, stopReason: 'tool_use', usage: { inputTokens: 1, outputTokens: 1 } });
    const correr = (r) => crearAgente({ converse: clienteFalso([r]).converse, catalogo }).conversar({ mensajes: [est('hola')], perfil: { ...perfilVacio(), intereses: ['dibujar'] } });
    expect((await correr(dos(['tema_de_la_pregunta', { tema: 'cursos' }], ['pedir_confirmacion', {}]))).accion).toBe('confirmar');
    expect((await correr(dos(['pedir_confirmacion', {}], ['tema_de_la_pregunta', { tema: 'cursos' }]))).accion).toBe('confirmar');
    expect((await correr(dos(['tema_de_la_pregunta', { tema: 'cursos' }], ['senalar_riesgo', {}]))).accion).toBe('riesgo');
  });
  it('el prompt explica que el modelo NO escribe preguntas y que el sistema cuenta los seguimientos', () => {
    const p = promptConversar({ catalogo });
    expect(p).toContain('tema_de_la_pregunta');
    expect(p).toMatch(/TÚ NO ESCRIBES PREGUNTAS/);
    expect(p).toMatch(/máximo 2 en TODA la conversación/);
    expect(p).toMatch(/[Ee]l sistema (las |los )?cuenta/);
    expect(p).toMatch(/NO guardes nada/);
  });
  it('con agente y cliente Converse falso, aunque el modelo pida siempre "intereses", tras contestar no se repite y no hay seguimientos', async () => {
    const turno = () => usar('tema_de_la_pregunta', { tema: 'intereses' });
    const cliente = clienteFalso([turno(), turno(), turno(), turno(), turno(), turno()]);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
    const mensajes = [asi(SALUDO_INICIAL, 'intereses')];
    const perfil = { ...perfilVacio(), intereses: ['dibujar'] };
    const temas = [];
    for (let i = 0; i < 5; i++) {
      mensajes.push(est('a veces dibujo'));
      const r = await api.chat({ mensajes, perfil });
      if (r.cuerpo.tipo !== 'pregunta') {
        temas.push(r.cuerpo.tipo);
        break;
      }
      temas.push(r.cuerpo.tema);
      mensajes.push(asi(r.cuerpo.texto, r.cuerpo.tema));
    }
    expect(temas).not.toContain('intereses'); // ya contestó la pregunta de intereses: se pasa a otros temas (antes se repreguntaba hasta 2 veces)
    expect(temas.length).toBeGreaterThan(0);
    expect(contarSeguimientos(mensajes).seguimientos).toBeLessThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// BLOQUE 2: parar de preguntar a tiempo
// ---------------------------------------------------------------------------------------------------------------
import { contarVacias, motivoParaConfirmar, perfilSuficiente } from '../backend/dominio/entrevista.js';

describe('perfilSuficiente: al menos 2 intereses del catálogo y un presupuesto', () => {
  const base = perfilVacio();
  it('sí con 2 etiquetas y presupuesto (también presupuesto 0)', () => {
    expect(perfilSuficiente({ ...base, intereses: ['dibujar', 'diseño'], presupuesto: 600 })).toBe(true);
    expect(perfilSuficiente({ ...base, intereses: ['dibujar', 'diseño', 'redes sociales'], presupuesto: 0 })).toBe(true);
  });
  it.each([
    ['solo 1 etiqueta', { intereses: ['dibujar'], presupuesto: 600 }],
    ['sin presupuesto', { intereses: ['dibujar', 'diseño'], presupuesto: null }],
    ['los intereses libres no cuentan (no son etiquetas del catálogo)', { intereses: [], interesesLibres: ['música', 'videos', 'varias cosas'], presupuesto: 1000 }],
    ['vacío', {}],
  ])('no: %s', (_n, p) => {
    expect(perfilSuficiente({ ...base, ...p })).toBe(false);
  });
});

describe('contarVacias: respuestas "no lo sé" del estudiante', () => {
  it('cuenta solo mensajes del estudiante que son vacíos', () => {
    expect(contarVacias([asi('a'), est('no lo sé aún'), asi('b'), est('dibujar'), asi('c'), est('—')])).toBe(2);
    expect(contarVacias([asi('no sé', 'cursos'), est('hola')])).toBe(0);
  });
});

describe('motivoParaConfirmar: cuándo se deja de preguntar', () => {
  const suficiente = { ...perfilVacio(), intereses: ['dibujar', 'diseño'], presupuesto: 600 };
  const incompleto = { ...perfilVacio(), intereses: ['dibujar'] };
  it('perfil suficiente → confirmar, sin ninguna pregunta de seguimiento ni de otro tipo', () => {
    expect(motivoParaConfirmar({ mensajes: [asi('hola', 'intereses'), est('x')], perfil: suficiente, seriaSeguimiento: true })).toBe('perfil_suficiente');
    expect(motivoParaConfirmar({ mensajes: [asi('hola', 'intereses'), est('x')], perfil: suficiente, seriaSeguimiento: false })).toBe('perfil_suficiente');
  });
  it('dos respuestas "no lo sé" → confirmar', () => {
    const m = [asi('a', 'intereses'), est('no lo sé aún'), asi('b', 'cursos'), est('no lo sé')];
    expect(motivoParaConfirmar({ mensajes: m, perfil: incompleto, seriaSeguimiento: false })).toBe('sin_respuestas');
  });
  it('tras UNA respuesta "no lo sé" puede venir UNA pregunta más si es de un tema nuevo; si sería de seguimiento, no', () => {
    const m = [asi('a', 'intereses'), est('x'), asi('b', 'cursos'), est('no lo sé aún')];
    expect(motivoParaConfirmar({ mensajes: m, perfil: incompleto, seriaSeguimiento: false })).toBe(null);
    expect(motivoParaConfirmar({ mensajes: m, perfil: incompleto, seriaSeguimiento: true })).toBe('tras_no_se');
  });
  it('una respuesta "no lo sé" que NO es la última no impide un seguimiento (el estudiante ya volvió a responder)', () => {
    const m = [asi('a', 'intereses'), est('no lo sé'), asi('b', 'cursos'), est('dibujar')];
    expect(motivoParaConfirmar({ mensajes: m, perfil: incompleto, seriaSeguimiento: true })).toBe(null);
  });
  it('sin motivos → null (se puede preguntar)', () => {
    expect(motivoParaConfirmar({ mensajes: [asi('a', 'intereses'), est('dibujar')], perfil: incompleto, seriaSeguimiento: false })).toBe(null);
  });
});

describe('la API deja de preguntar a tiempo', () => {
  const crear = (respuesta, lineas = []) => ({
    api: crearApi({ catalogo, ejemplos, modelo: { modo: 'bedrock', conversar: async () => respuesta }, log: (x) => lineas.push(x) }),
    lineas,
  });
  const suficiente = { ...perfilVacio(), intereses: ['dibujar', 'diseño'], presupuesto: 600 };

  it('con 2 intereses del catálogo y presupuesto: "Esto entendí" directo, aunque el modelo quiera preguntar (incluso un tema nuevo)', async () => {
    for (const tema of ['cursos', 'seguimiento', undefined]) {
      const { api, lineas } = crear({ accion: 'pregunta', texto: '¿Y los cursos?', ...(tema ? { tema } : {}), perfil: suficiente });
      const r = await api.chat({ mensajes: [asi('Hola', 'intereses'), est('me interesa dibujar y diseño, hasta S/ 600')], perfil: perfilVacio() });
      expect(r.cuerpo.tipo, String(tema)).toBe('confirmar');
      expect(lineas).toContainEqual({ evento: 'entrevista_fin', motivo: 'perfil_suficiente' });
    }
  });

  it('el perfil suficiente se completa DENTRO de la conversación (aunque el cliente mande un perfil vacío)', async () => {
    const { api } = crear({ accion: 'pregunta', texto: '¿Y?', tema: 'cursos', perfil: suficiente });
    const r = await api.chat({ mensajes: [asi('Hola', 'intereses'), est('dibujar y diseño')], perfil: perfilVacio() }); // las etiquetas deben estar en lo que dijo
    expect(r.cuerpo.perfil).toMatchObject({ intereses: ['dibujar', 'diseño'], presupuesto: 600 });
  });

  it('tras DOS "no lo sé aún" confirma, y no hace una pregunta más', async () => {
    const parcial = { ...perfilVacio(), intereses: ['dibujar'] };
    const { api, lineas } = crear({ accion: 'pregunta', texto: '¿Y?', tema: 'fortalezas', perfil: parcial });
    const m = [asi('a', 'intereses'), est('no lo sé aún'), asi('b', 'cursos'), est('no lo sé aún')];
    const r = await api.chat({ mensajes: m, perfil: parcial });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(lineas).toContainEqual({ evento: 'entrevista_fin', motivo: 'sin_respuestas' });
  });

  it('tras UNA "no lo sé aún": solo cabe una pregunta de un tema NUEVO; nunca un seguimiento (aunque el modelo lo pida)', async () => {
    const parcial = { ...perfilVacio(), intereses: ['dibujar'] };
    const m = [asi(SALUDO_INICIAL, 'intereses'), est('dibujar'), asi(BANCO.cursos.variantes[0], 'cursos'), est('no lo sé aún')];
    for (const tema of ['fortalezas', 'cursos', 'intereses', 'seguimiento', undefined]) {
      const { api } = crear({ accion: 'pregunta', ...(tema ? { tema } : {}), perfil: parcial });
      const r = (await api.chat({ mensajes: m, perfil: parcial })).cuerpo;
      expect(r.tipo, String(tema)).toBe('pregunta');
      expect(['cursos', 'intereses'], String(tema)).not.toContain(r.tema); // esos ya se preguntaron: serían seguimientos
      expect(contarSeguimientos([...m, asi(r.texto, r.tema)]).seguimientos, String(tema)).toBe(0);
    }
  });

  it('una conversación completa de "no lo sé aún": el modelo siempre quiere seguir y la entrevista termina sola', async () => {
    const temas = ['cursos', 'fortalezas', 'presupuesto', 'preferencia', 'preocupacion'];
    let i = 0;
    const modelo = { modo: 'bedrock', conversar: async ({ perfil }) => ({ accion: 'pregunta', texto: `P${i}`, tema: temas[i++ % temas.length], perfil }) };
    const api = crearApi({ catalogo, ejemplos, modelo, log: () => {} });
    const mensajes = [asi('Hola', 'intereses'), est('me interesa dibujar')];
    let perfil = { ...perfilVacio(), intereses: ['dibujar'] };
    const mostradas = [];
    for (let turno = 0; turno < 10; turno++) {
      const r = await api.chat({ mensajes: mensajes.slice(-20), perfil });
      if (r.cuerpo.tipo !== 'pregunta') {
        mostradas.push(r.cuerpo.tipo);
        break;
      }
      mostradas.push(r.cuerpo.tema);
      mensajes.push(asi(r.cuerpo.texto, r.cuerpo.tema), est('no lo sé aún'));
      perfil = r.cuerpo.perfil;
    }
    expect(mostradas).toEqual(['preferencia', 'fortalezas', 'confirmar']); // «carrera en mente» va después de los intereses; // 1.ª pregunta, "no sé", 2.ª pregunta, "no sé" → Esto entendí
  });

  it('los topes absolutos siguen: con 7 preguntas mostradas, "Esto entendí"; y nunca un 3.er seguimiento', async () => {
    const { api } = crear({ accion: 'pregunta', tema: 'cursos', perfil: { ...perfilVacio(), intereses: ['dibujar'] } });
    const siete = Array.from({ length: 7 }, (_, i) => [asi(`P${i}`, `tema${i}`), est('algo')]).flat();
    expect((await api.chat({ mensajes: siete, perfil: perfilVacio() })).cuerpo.tipo).toBe('confirmar');
    const dos = [asi('a', 'seguimiento'), est('x'), asi('b', 'seguimiento'), est('y')];
    const r = (await api.chat({ mensajes: dos, perfil: perfilVacio() })).cuerpo;
    expect(r.tipo === 'confirmar' || r.tema !== 'seguimiento').toBe(true);
    if (r.tipo === 'pregunta') expect(contarSeguimientos([...dos, asi(r.texto, r.tema)]).seguimientos).toBe(2);
  });
});
