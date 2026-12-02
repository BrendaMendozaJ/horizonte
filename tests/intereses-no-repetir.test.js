// Si la persona ya contó algo sobre sus intereses (texto libre) o ya respondió una pregunta de intereses, no se vuelve a preguntar por intereses.
// Caso real: primer mensaje "música, videos" y después "Cuéntame una cosa que disfrutes hacer".
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { BANCO, SALUDO_INICIAL, elegirPregunta, interesesYaRespondidos, temaCubierto, tieneContenidoDeIntereses } from '../backend/dominio/banco.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { TARJETAS } from '../src/tarjetas.js';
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
    const p = elegirPregunta({ mensajes: [saludo, est('me gustan los animales')], perfil: perfilVacio(), temaSugerido: 'intereses', puedeSeguimiento: true });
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
    expect(r.cuerpo.texto).toBe(BANCO.preferencia.variantes[0]); // después de los intereses va siempre «carrera en mente»
  });
  it('aunque el modelo no guarde nada del mensaje, no se repite la pregunta de intereses', async () => {
    const r = await chatear([usar('tema_de_la_pregunta', { tema: 'intereses' })], [saludo, est('música, videos')]);
    expect(r.cuerpo.tema).not.toBe('intereses');
  });
  it('si respondió solo "hola", NO contestó la pregunta de intereses: se le vuelve a preguntar (otra variante)', async () => {
    const r = await chatear([usar('tema_de_la_pregunta', { tema: 'intereses' })], [saludo, est('hola')]);
    expect(r.cuerpo.tema).toBe('intereses');
    expect(r.cuerpo.texto).toBe(CUENTAME);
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

// ---------------------------------------------------------------------------------------------------------------
// Qué cuenta como respuesta de intereses: una palabra con contenido, no un saludo ni un relleno
// ---------------------------------------------------------------------------------------------------------------
const SIN_CONTENIDO = ['hola', 'Hola!', '¡Hola!', 'holaa', 'buenas', 'Buenas tardes', 'buenos días', 'ok', 'OK.', 'okay', 'no sé', 'No sé…', 'no se', 'nada', 'Nada.', 'varias cosas', 'Varias cosas', 'muchas cosas', 'hola, buenas', 'ok, no sé', 'no sé, varias cosas', 'nada, varias cosas', 'hola ok', 'no sé qué estudiar', 'no sé qué me gusta', 'me gustan varias cosas', 'de todo un poco', 'gracias', 'sí', 'no', '12', '??', 'prefiero no decirlo', 'no aplica', 'sin respuesta', 'n/a', 'ni idea', 'no tengo idea', 'todavía no sabe', '—'];
const CON_CONTENIDO = ['dibujar', 'Dibujar!', 'música', 'música, videos', 'hola, me gusta dibujar', 'ok música', 'no sé, pero me gusta cocinar', 'varias cosas como dibujar', 'varias cosas y música', 'me gustan los videojuegos', 'las plantas', 'ayudar a personas', 'redes sociales', 'diseno', 'idiomas', 'hacer videos'];

describe('tieneContenidoDeIntereses', () => {
  it.each(SIN_CONTENIDO)('«%s» NO cuenta como respuesta de intereses', (t) => {
    expect(tieneContenidoDeIntereses(t), t).toBe(false);
  });
  it.each(CON_CONTENIDO)('«%s» SÍ cuenta (tiene una palabra con contenido)', (t) => {
    expect(tieneContenidoDeIntereses(t), t).toBe(true);
  });
  it('lo que no es texto no cuenta', () => {
    for (const x of [null, undefined, 5, {}, [], '', '   ']) expect(tieneContenidoDeIntereses(x)).toBe(false);
  });
  it('TODA etiqueta del catálogo, y toda tarjeta de actividades, cuentan (así "al menos una etiqueta anclada" siempre se cumple)', () => {
    for (const e of catalogo.etiquetas) expect(tieneContenidoDeIntereses(e), e).toBe(true);
    for (const e of catalogo.etiquetas) expect(tieneContenidoDeIntereses(`me gusta ${e}`), e).toBe(true);
    for (const t of TARJETAS) expect(tieneContenidoDeIntereses(t.texto), t.id).toBe(true);
  });
  it('mayúsculas, tildes y puntuación no cambian el resultado', () => {
    expect(tieneContenidoDeIntereses('¡¡HOLA!! ¿OK?')).toBe(false);
    expect(tieneContenidoDeIntereses('¡¡HOLA!! ¿DIBUJAR?')).toBe(true);
  });
});

describe('interesesYaRespondidos con saludos y rellenos', () => {
  it.each(SIN_CONTENIDO)('primera respuesta «%s»: la pregunta de intereses NO se omite', (t) => {
    expect(interesesYaRespondidos([saludo, est(t)]), t).toBe(false);
    const p = elegirPregunta({ mensajes: [saludo, est(t)], perfil: perfilVacio(), temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(p.tema, t).toBe('intereses');
    expect(p.texto, t).toBe(CUENTAME);
  });
  it.each(CON_CONTENIDO)('primera respuesta «%s»: ya contestó, se pasa a otro tema', (t) => {
    expect(interesesYaRespondidos([saludo, est(t)]), t).toBe(true);
    const p = elegirPregunta({ mensajes: [saludo, est(t)], perfil: perfilVacio(), temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(p.tema, t).not.toBe('intereses');
  });
  it('"hola" y después una respuesta de verdad a la pregunta de intereses que se le repitió: ya está respondida', () => {
    expect(interesesYaRespondidos([saludo, est('hola'), asi(CUENTAME, 'intereses'), est('dibujar')])).toBe(true);
  });
  it('"hola" dos veces seguidas: sigue sin responder', () => {
    expect(interesesYaRespondidos([saludo, est('hola'), asi(CUENTAME, 'intereses'), est('ok')])).toBe(false);
  });
  it('justo después de un relleno el chat no insiste de inmediato si no puede haber seguimiento', () => {
    const p = elegirPregunta({ mensajes: [saludo, est('ok')], perfil: perfilVacio(), temaSugerido: 'intereses', puedeSeguimiento: false });
    expect(p.tema).not.toBe('intereses');
  });
});
