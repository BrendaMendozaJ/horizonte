// Si la persona ya contó algo sobre sus intereses (texto libre) o ya respondió una pregunta de intereses, no se vuelve a preguntar por intereses.
// Caso real: primer mensaje "música, videos" y después "Cuéntame una cosa que disfrutes hacer".
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { BANCO, SALUDO_INICIAL, elegirPregunta, interesesYaRespondidos, temaCubierto } from '../backend/dominio/banco.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { preguntaParaContarMas } from '../src/controlador.js';
import { catalogo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

const asi = (texto, tema) => ({ rol: 'asistente', texto, ...(tema ? { tema } : {}) });
const est = (texto) => ({ rol: 'estudiante', texto });
const saludo = asi(SALUDO_INICIAL, 'intereses');
const [, CUENTAME, MATERIA] = BANCO.intereses.variantes;
const conLibres = { ...perfilVacio(), interesesLibres: ['música', 'videos'] };

describe('temaCubierto("intereses")', () => {
  it('texto libre con contenido ya cubre el tema (aunque no haya etiquetas del catálogo)', () => {
    expect(temaCubierto('intereses', conLibres)).toBe(true);
  });
  it('sigue cubierto con 2 etiquetas, y sin nada no está cubierto', () => {
    expect(temaCubierto('intereses', { ...perfilVacio(), intereses: ['dibujar', 'diseño'] })).toBe(true);
    expect(temaCubierto('intereses', perfilVacio())).toBe(false);
  });
  it('un texto libre vacío o en blanco no cubre nada', () => {
    expect(temaCubierto('intereses', { ...perfilVacio(), interesesLibres: ['', '  '] })).toBe(false);
  });
});

describe('interesesYaRespondidos', () => {
  it('la primera respuesta con contenido contesta el saludo (que siempre es una pregunta de intereses)', () => {
    expect(interesesYaRespondidos([saludo, est('música, videos')])).toBe(true);
    expect(interesesYaRespondidos([est('música, videos')])).toBe(true); // aunque el cliente haya quitado el saludo
  });
  it('una respuesta vacía NO cuenta como respuesta', () => {
    for (const t of ['no se', 'no sé', 'todavía no sabe', '—', '']) expect(interesesYaRespondidos([saludo, est(t)]), t).toBe(false);
  });
  it('si respondió "no sé" y después sí contesta la pregunta de intereses que se le hizo, ya está respondida', () => {
    expect(interesesYaRespondidos([saludo, est('no sé'), asi(CUENTAME, 'intereses'), est('dibujar')])).toBe(true);
  });
  it('sin mensajes no hay respuesta', () => {
    expect(interesesYaRespondidos([])).toBe(false);
    expect(interesesYaRespondidos(undefined)).toBe(false);
  });
});

describe('elegirPregunta: no vuelve a preguntar por intereses', () => {
  it('con texto libre ("música, videos") salta al siguiente tema del banco, aunque el modelo pida intereses', () => {
    const p = elegirPregunta({ mensajes: [saludo, est('música, videos')], perfil: conLibres, temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(p.tema).not.toBe('intereses');
    expect(p.texto).not.toBe(CUENTAME);
    expect(p.texto).not.toBe(MATERIA);
  });
  it('si ya respondió una pregunta de intereses (aunque el modelo no guardó nada), tampoco', () => {
    const p = elegirPregunta({ mensajes: [saludo, est('me gustan muchas cosas')], perfil: perfilVacio(), temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(p.tema).not.toBe('intereses');
  });
  it('con UNA sola etiqueta (antes se le pedía "una cosa más") ya no se repregunta', () => {
    const p = elegirPregunta({ mensajes: [saludo, est('dibujar')], perfil: { ...perfilVacio(), intereses: ['dibujar'] }, temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(p.tema).not.toBe('intereses');
  });
  it('si su primera respuesta fue "no sé", la pregunta de intereses sigue disponible para "Contarme más" (puedeSeguimiento true)', () => {
    const p = elegirPregunta({ mensajes: [saludo, est('no se')], perfil: perfilVacio(), temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(p).toMatchObject({ tema: 'intereses', texto: CUENTAME });
  });
  it('y justo después de un "no sé" el chat no insiste (solo un tema nuevo)', () => {
    const p = elegirPregunta({ mensajes: [saludo, est('no se')], perfil: perfilVacio(), temaSugerido: 'intereses', puedeSeguimiento: false });
    expect(p.tema).not.toBe('intereses');
  });
  it('si ya no queda otro tema, devuelve null (pasa a "Esto entendí")', () => {
    const lleno = { ...conLibres, notas: { Matemática: 'A' }, fortalezas: ['x'], presupuesto: 500, preferencia: 'universidad', preocupacion: 'el costo' };
    expect(elegirPregunta({ mensajes: [saludo, est('música, videos')], perfil: lleno, temaSugerido: 'intereses', puedeSeguimiento: true })).toBe(null);
  });
});

describe('API: primer mensaje "música, videos"', () => {
  const chatear = (guion, mensajes, perfil = perfilVacio()) => {
    const cliente = clienteFalso(guion);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
    return api.chat({ mensajes, perfil });
  };
  it('el modelo guarda el texto libre y pide otra vez "intereses": la pregunta que sale NO es de intereses', async () => {
    const r = await chatear([usar('guardar_perfil', { interesesLibres: ['música', 'videos'] }), usar('tema_de_la_pregunta', { tema: 'intereses' })], [saludo, est('música, videos')]);
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(r.cuerpo.tema).not.toBe('intereses');
    expect(r.cuerpo.texto).not.toBe(CUENTAME);
    expect(r.cuerpo.texto).toBe(BANCO.presupuesto.variantes[0]); // el siguiente del banco en su orden (ORDEN_DE_TEMAS)
  });
  it('aunque el modelo no guarde nada del mensaje, no se repite la pregunta de intereses', async () => {
    const r = await chatear([usar('tema_de_la_pregunta', { tema: 'intereses' })], [saludo, est('música, videos')]);
    expect(r.cuerpo.tema).not.toBe('intereses');
  });
  it('si respondió "no sé" al saludo, sigue sin insistir con intereses (temas nuevos)', async () => {
    const r = await chatear([usar('tema_de_la_pregunta', { tema: 'intereses' })], [saludo, est('no sé')]);
    expect(r.cuerpo.tema).not.toBe('intereses');
  });
});

describe('"Contarme más" tras dos "no sé": la pregunta de intereses SÍ puede volver a ofrecerse (nunca se contestó)', () => {
  it('reabre «Cuéntame una cosa que disfrutes hacer»', () => {
    const mensajes = [saludo, est('no se'), asi(BANCO.cursos.variantes[0], 'cursos'), est('no se')];
    expect(preguntaParaContarMas({ mensajes, perfil: perfilVacio() })).toMatchObject({ tema: 'intereses', texto: CUENTAME });
  });
  it('pero si ya había contestado con contenido, el botón propone otro tema', () => {
    const mensajes = [saludo, est('música, videos'), asi(BANCO.presupuesto.variantes[0], 'presupuesto'), est('no se')];
    expect(preguntaParaContarMas({ mensajes, perfil: conLibres })?.tema).not.toBe('intereses');
  });
});
