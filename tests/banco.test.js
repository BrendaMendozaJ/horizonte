// El banco fijo de preguntas: el modelo solo propone un TEMA; el texto sale de aquí.
import { describe, expect, it } from 'vitest';
import { BANCO, ORDEN_DE_TEMAS, SALUDO_INICIAL, SUGERENCIAS_BASE, TEMAS_PREGUNTA, TEXTOS_DEL_BANCO, elegirPregunta, temaCubierto, textoYaPreguntado } from '../backend/dominio/banco.js';
import { esRespuestaVacia } from '../backend/dominio/respuestaVacia.js';
import { motivoDeTextoNoMostrable } from '../backend/dominio/textoVisible.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo } from './ayudas.js';

const asi = (texto, tema) => ({ rol: 'asistente', texto, ...(tema ? { tema } : {}) });
const est = (texto) => ({ rol: 'estudiante', texto });
const p = (extra = {}) => ({ ...perfilVacio(), ...extra });

describe('el banco', () => {
  it('tiene los 6 temas y las preguntas de ejemplo del equipo', () => {
    expect(TEMAS_PREGUNTA).toEqual(['intereses', 'cursos', 'fortalezas', 'presupuesto', 'preferencia', 'preocupacion']);
    expect(TEXTOS_DEL_BANCO).toContain('¿Hay alguna materia del colegio que te guste más que otras?');
    expect(TEXTOS_DEL_BANCO).toContain('¿Tienes alguna carrera en mente? Puede ser una carrera universitaria, un programa técnico o algo que todavía no sabes cómo se llama.');
    expect(TEXTOS_DEL_BANCO).toContain('Cuéntame una cosa que disfrutes hacer, aunque sea pequeña.');
    expect(BANCO.intereses.variantes[0]).toBe(SALUDO_INICIAL);
  });
  it('ningún texto se repite y todos son texto simple y seguro (sin marcas, sin cifras inventadas)', () => {
    expect(new Set(TEXTOS_DEL_BANCO.map((t) => t.toLowerCase())).size).toBe(TEXTOS_DEL_BANCO.length);
    for (const t of TEXTOS_DEL_BANCO) {
      expect(motivoDeTextoNoMostrable(t), t).toBe(null);
      expect(t.length, t).toBeLessThan(220);
      expect(t.trim().endsWith('?') || t.trim().endsWith('.'), t).toBe(true);
    }
  });
  it('sin tipos ni instituciones que no estén en el catálogo (solo "carrera universitaria" y "programa técnico")', () => {
    const todo = TEXTOS_DEL_BANCO.join(' ');
    expect(todo).not.toMatch(/escuela|instituto|academia|conservatorio|cursos cortos|universidad de|facultad|sede|colegio de|bachillerato/i);
    expect(todo).toMatch(/carrera universitaria/);
    expect(todo).toMatch(/programa técnico/);
  });
  it('no sugieren una respuesta concreta (solo la pregunta de tipo de estudio ofrece los 2 tipos del catálogo, más "todavía no lo sabes")', () => {
    for (const [tema, { variantes }] of Object.entries(BANCO)) {
      if (tema === 'preferencia') continue;
      for (const t of variantes) expect(t.replace(/\([^)]*\)/g, ''), t).not.toMatch(/\bo\b[^.?]*\bo\b|,\s*[^,?]+,\s*[^,?]+ o /); // nada de "¿A, B o C?" (la escala de notas entre paréntesis no es una opción sugerida)
    }
  });
  it('las sugerencias son botones de respuesta rápida del catálogo o respuestas vacías honestas', () => {
    for (const e of SUGERENCIAS_BASE) expect(catalogo.etiquetas).toContain(e);
    expect(BANCO.preferencia.sugerencias).toEqual(['Carrera universitaria', 'Programa técnico', 'Aún no lo sé']);
    for (const t of ['cursos', 'fortalezas', 'presupuesto', 'preocupacion']) expect(esRespuestaVacia(BANCO[t].sugerencias[0]), t).toBe(true); // "No lo sé aún" cuenta como vacía
    expect(esRespuestaVacia('Aún no lo sé')).toBe(true);
  });
  it('el orden de respaldo: intereses, carrera en mente y lo más fácil de contestar (cursos); el dinero va después', () => {
    expect(ORDEN_DE_TEMAS.slice(0, 3)).toEqual(['intereses', 'preferencia', 'cursos']);
    expect(ORDEN_DE_TEMAS.indexOf('presupuesto')).toBeGreaterThan(ORDEN_DE_TEMAS.indexOf('fortalezas'));
    expect([...ORDEN_DE_TEMAS].sort()).toEqual([...TEMAS_PREGUNTA].sort());
  });
});

describe('temaCubierto', () => {
  it('cada tema se da por cubierto con su dato', () => {
    expect(temaCubierto('intereses', p({ intereses: ['dibujar'] }))).toBe(false);
    expect(temaCubierto('intereses', p({ intereses: ['dibujar', 'diseño'] }))).toBe(true);
    expect(temaCubierto('cursos', p({ notas: { Matemática: 'AD' } }))).toBe(true);
    expect(temaCubierto('fortalezas', p({ fortalezas: ['paciencia'] }))).toBe(true);
    expect(temaCubierto('presupuesto', p({ presupuesto: 0 }))).toBe(true);
    expect(temaCubierto('preferencia', p({ preferencia: 'universidad' }))).toBe(true);
    expect(temaCubierto('preocupacion', p({ preocupacion: 'el costo' }))).toBe(true);
    for (const t of TEMAS_PREGUNTA) expect(temaCubierto(t, p()), t).toBe(false);
  });
});

describe('elegirPregunta', () => {
  // Respondió "no sé": eso NO cuenta como respuesta de intereses, así que la pregunta de intereses sigue disponible (una respuesta con contenido sí la cubre: ver tests/intereses-no-repetir.test.js).
  const saludo = [asi(SALUDO_INICIAL, 'intereses'), est('no sé')];

  it('usa el tema que propone el modelo y devuelve el texto del banco, con su tema y sus botones', () => {
    const r = elegirPregunta({ mensajes: saludo, perfil: p({ intereses: ['dibujar'] }), temaSugerido: 'cursos', puedeSeguimiento: true });
    expect(r).toMatchObject({ tema: 'cursos', texto: BANCO.cursos.variantes[0], esSeguimiento: false });
    expect(r.sugerencias).toEqual(BANCO.cursos.sugerencias);
  });
  it('sin tema, o con un tema inventado, sigue el orden de respaldo', () => {
    for (const temaSugerido of [undefined, 'seguimiento', 'chismes', null]) {
      const r = elegirPregunta({ mensajes: saludo, perfil: p({ intereses: ['dibujar'] }), temaSugerido, puedeSeguimiento: true });
      expect(r.tema, String(temaSugerido)).toBe('intereses'); // falta un 2.º interés: primero eso
      expect(r.texto).toBe(BANCO.intereses.variantes[1]);
      expect(r.esSeguimiento).toBe(true); // es la 2.ª variante de "intereses" (el saludo ya lo preguntó)
    }
  });
  it('NUNCA repite el saludo ni una pregunta ya hecha: pasa a la siguiente variante', () => {
    const r1 = elegirPregunta({ mensajes: saludo, perfil: p(), temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(r1.texto).not.toBe(SALUDO_INICIAL);
    const r2 = elegirPregunta({ mensajes: [...saludo, asi(r1.texto, 'intereses'), est('no sé')], perfil: p(), temaSugerido: 'intereses', puedeSeguimiento: true });
    expect([SALUDO_INICIAL, r1.texto]).not.toContain(r2.texto);
    expect(r2.texto).toBe(BANCO.intereses.variantes[2]);
  });
  it('no pregunta lo que el perfil ya sabe', () => {
    const perfil = p({ intereses: ['dibujar'], notas: { Matemática: 'A' }, preferencia: 'universidad', preocupacion: 'el costo' });
    expect(elegirPregunta({ mensajes: saludo, perfil, temaSugerido: 'cursos', puedeSeguimiento: false }).tema).toBe('fortalezas'); // cursos ya está (tiene notas)
  });
  it('si no puede haber seguimientos, se salta lo que sería seguimiento y busca un tema nuevo', () => {
    const r = elegirPregunta({ mensajes: saludo, perfil: p({ intereses: ['dibujar'], preferencia: 'Aún no lo sé' }), temaSugerido: 'intereses', puedeSeguimiento: false });
    expect(r.tema).toBe('cursos');
    expect(r.esSeguimiento).toBe(false);
  });
  it('después de los intereses, la segunda pregunta es SIEMPRE «carrera en mente», aunque el modelo proponga otro tema', () => {
    const r = elegirPregunta({ mensajes: [asi(SALUDO_INICIAL, 'intereses'), est('me gusta dibujar')], perfil: p({ intereses: ['dibujar'] }), temaSugerido: 'cursos', puedeSeguimiento: true });
    expect(r.tema).toBe('preferencia');
    expect(r.texto).toMatch(/carrera en mente/);
    expect(r.sugerencias).toContain('Aún no lo sé');
  });
  it('cuando ya no queda ninguna, devuelve null (la entrevista termina)', () => {
    const perfil = p({ intereses: ['dibujar', 'diseño'], notas: { Matemática: 'A' }, fortalezas: ['x'], presupuesto: 100, preferencia: 'a', preocupacion: 'b' });
    expect(elegirPregunta({ mensajes: saludo, perfil, temaSugerido: 'cursos', puedeSeguimiento: true })).toBe(null);
  });
  it('agotadas las variantes de un tema, ya no se pregunta más de ese tema', () => {
    const todas = BANCO.intereses.variantes.map((t) => asi(t, 'intereses'));
    const perfil = p({ intereses: ['dibujar'], notas: { Matemática: 'A' }, fortalezas: ['x'], presupuesto: 100, preferencia: 'a', preocupacion: 'b' });
    expect(elegirPregunta({ mensajes: [...todas, est('x')], perfil, temaSugerido: 'intereses', puedeSeguimiento: true })).toBe(null);
  });
  it('reconoce lo ya preguntado aunque cambien mayúsculas, tildes o espacios', () => {
    expect(textoYaPreguntado('  CUÉNTAME una cosa que disfrutes hacer,   aunque sea pequeña. ', [asi(BANCO.intereses.variantes[1])])).toBe(true);
    expect(textoYaPreguntado(BANCO.cursos.variantes[0], [est(BANCO.cursos.variantes[0])])).toBe(false); // lo dijo el estudiante, no se mostró
  });
  it('el saludo no se repite NUNCA, aunque el cliente lo quite del historial', () => {
    const r = elegirPregunta({ mensajes: [est('no sé')], perfil: p(), temaSugerido: 'intereses', puedeSeguimiento: true });
    expect(r.texto).not.toBe(SALUDO_INICIAL);
    expect(r.texto).toBe(BANCO.intereses.variantes[1]);
    expect(elegirPregunta({ mensajes: [], perfil: p(), temaSugerido: 'intereses', puedeSeguimiento: true }).texto).not.toBe(SALUDO_INICIAL);
  });
});
