// «Explorar qué hay» en la máquina de estados: se entra y se vuelve al MISMO paso sin tocar nada de lo conversado, y una respuesta tardía no saca de la vista.
import { describe, expect, it } from 'vitest';
import { estadoInicial, reducir } from '../src/flujo.js';

const perfil = { intereses: ['dibujar', 'diseño'], interesesLibres: ['pintar'], fortalezas: ['creatividad'], notas: { 'Arte y Cultura': 'A' }, presupuesto: 600, preferencia: 'universidad', preocupacion: 'el costo', confirmado: false };
const mensajes = [
  { rol: 'asistente', texto: '¡Hola! ¿Qué actividades disfrutas?', origen: 'fijo', tema: 'intereses' },
  { rol: 'estudiante', texto: 'dibujar y pintar' },
  { rol: 'asistente', texto: '¿Y en el colegio?', tema: 'cursos' },
];
const rutas = [{ id: 'C01', catalogo: { nombre: 'x' }, evidencia: { nivel: 'con evidencia' } }];
const base = { ...estadoInicial, modo: 'simulado', etiquetas: ['dibujar'], mensajes, sugerencias: ['música'], perfil, glosario: [{ termino: 't' }] };
const en = {
  portada: { ...estadoInicial, paso: 'portada', modo: 'simulado', etiquetas: ['dibujar'] },
  chat: { ...base, paso: 'chat' },
  confirmar: { ...base, paso: 'confirmar' },
  rutas: { ...base, paso: 'rutas', perfil: { ...perfil, confirmado: true }, rutas, antesDeElegir: ['aviso'], sinCoincidencias: true, sinDatos: true },
};
const explorar = { tipo: 'explorar' };
const salir = { tipo: 'salir_explorar' };

describe('entrar', () => {
  it.each(Object.keys(en))('desde «%s»: pasa a «explorar», recuerda de dónde viene y no cambia nada más', (paso) => {
    const e = reducir(en[paso], explorar);
    expect(e.paso).toBe('explorar');
    expect(e.explorarDesde).toBe(paso);
    expect(e).toEqual({ ...en[paso], paso: 'explorar', explorarDesde: paso });
  });
  it.each(['cargando', 'sin_servidor', 'riesgo', 'como_llego', 'casa', 'explorar'])('no se entra desde «%s» (el estado queda igual)', (paso) => {
    const e = { ...base, paso };
    expect(reducir(e, explorar)).toBe(e);
  });
  it('no se entra mientras hay una petición en curso (ocupado)', () => {
    const e = { ...en.chat, ocupado: true };
    expect(reducir(e, explorar)).toBe(e);
  });
});

describe('volver restaura EXACTAMENTE paso, mensajes y perfil (explorarDesde)', () => {
  it.each(Object.keys(en))('ida y vuelta desde «%s»: el estado queda igual al de antes', (paso) => {
    const antes = en[paso];
    const despues = reducir(reducir(antes, explorar), salir);
    expect(despues.paso).toBe(paso);
    expect(despues).toEqual(antes);
    expect(despues.explorarDesde).toBe(null);
  });
  it('son los MISMOS mensajes, perfil, sugerencias y rutas (ni siquiera copias): no se borró ni se reescribió nada', () => {
    const antes = en.rutas;
    const d = reducir(reducir(antes, explorar), salir);
    for (const campo of ['mensajes', 'perfil', 'sugerencias', 'rutas', 'antesDeElegir', 'etiquetas', 'glosario']) expect(d[campo], campo).toBe(antes[campo]);
  });
  it('mientras explora no se guarda nada de lo que mira: el estado solo suma «explorarDesde»', () => {
    const e = reducir(en.chat, explorar);
    expect(Object.keys(e).sort()).toEqual(Object.keys(en.chat).sort());
  });
  it('«salir_explorar» fuera de la vista no hace nada', () => {
    expect(reducir(en.chat, salir)).toBe(en.chat);
  });
  it('si por alguna razón no recuerda de dónde vino, vuelve a la portada (nunca a un callejón)', () => {
    const e = { ...base, paso: 'explorar', explorarDesde: null };
    expect(reducir(e, salir).paso).toBe('portada');
  });
});

describe('una respuesta tardía NO saca al usuario de la vista', () => {
  const respuesta = { texto: '¿Qué cursos te gustan?', tema: 'cursos', sugerencias: ['matemática'], perfil: { ...perfil, intereses: ['dibujar', 'diseño', 'arte'] } };
  const explorando = (desde) => ({ ...en[desde], paso: 'explorar', explorarDesde: desde, ocupado: true });

  it('«chat_ok»: sigue en «explorar»; el mensaje nuevo queda puesto y, al volver, está en el chat', () => {
    const e = reducir(explorando('chat'), { tipo: 'chat_ok', respuesta });
    expect(e.paso).toBe('explorar');
    expect(e.explorarDesde).toBe('chat');
    expect(e.mensajes).toHaveLength(mensajes.length + 1);
    expect(e.mensajes.at(-1)).toMatchObject({ rol: 'asistente', texto: respuesta.texto });
    expect(e.ocupado).toBe(false);
    const v = reducir(e, salir);
    expect(v.paso).toBe('chat');
    expect(v.mensajes.at(-1).texto).toBe(respuesta.texto);
    expect(v.perfil.intereses).toEqual(['dibujar', 'diseño', 'arte']);
  });
  it('si la respuesta termina la entrevista (tipo «confirmar»), sigue en «explorar» y al volver va a «Esto entendí»', () => {
    const e = reducir(explorando('chat'), { tipo: 'chat_ok', respuesta: { ...respuesta, tipo: 'confirmar' } });
    expect(e.paso).toBe('explorar');
    expect(e.explorarDesde).toBe('confirmar');
    const v = reducir(e, salir);
    expect(v.paso).toBe('confirmar');
    expect(v.mensajes.at(-1).texto).toBe(respuesta.texto);
  });
  it('«falla»: el error se guarda pero sigue en «explorar»', () => {
    const e = reducir(explorando('chat'), { tipo: 'falla', mensaje: 'No pude conectarme.', reintento: 'chat' });
    expect(e.paso).toBe('explorar');
    expect(e.explorarDesde).toBe('chat');
    expect(e.error).toEqual({ mensaje: 'No pude conectarme.', reintento: 'chat' });
    expect(e.ocupado).toBe(false);
  });
  it('«rutas_ok» (tarde): sigue en «explorar» y, al volver, están las rutas', () => {
    const e = reducir({ ...explorando('confirmar'), perfil: { ...perfil, confirmado: true } }, { tipo: 'rutas_ok', rutas, antesDeElegir: [] });
    expect(e.paso).toBe('explorar');
    expect(e.explorarDesde).toBe('rutas');
    expect(reducir(e, salir).rutas).toBe(rutas);
  });
  it('«rutas_pregunta» (tarde): sigue en «explorar» y vuelve al chat con la pregunta', () => {
    const e = reducir({ ...explorando('confirmar'), perfil: { ...perfil, confirmado: true } }, { tipo: 'rutas_pregunta', respuesta });
    expect(e.paso).toBe('explorar');
    expect(e.explorarDesde).toBe('chat');
    expect(reducir(e, salir).mensajes.at(-1).texto).toBe(respuesta.texto);
  });
  it('si venía de la portada (conversación nueva), lo que llegue tarde se ignora y sigue en «explorar»', () => {
    const e = reducir({ ...en.portada, paso: 'explorar', explorarDesde: 'portada' }, { tipo: 'chat_ok', respuesta });
    expect(e.paso).toBe('explorar');
    expect(e.explorarDesde).toBe('portada');
    expect(e.mensajes).toEqual([]);
  });
});

describe('lo que SÍ debe sacar de la vista', () => {
  it('la señal de riesgo lleva a la ayuda fija, aunque esté explorando', () => {
    const e = reducir({ ...en.chat, paso: 'explorar', explorarDesde: 'chat' }, { tipo: 'riesgo' });
    expect(e.paso).toBe('riesgo');
    expect(e.mensajes).toEqual([]);
  });
  it('«Empezar de nuevo» (reiniciar) también', () => {
    const e = reducir({ ...en.chat, paso: 'explorar', explorarDesde: 'chat' }, { tipo: 'reiniciar' });
    expect(e.paso).toBe('portada');
    expect(e.explorarDesde).toBe(null);
  });
});
