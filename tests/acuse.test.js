// Lumi reacciona a lo que dijo la persona antes de la siguiente pregunta. El modelo lo propone; el código decide si se muestra.
import { describe, expect, it } from 'vitest';
import { ACUSE_DUDA, ACUSE_NO_SE, elegirAcuse, validarAcuse } from '../backend/dominio/acuse.js';
import { crearApi } from '../backend/api/manejadores.js';
import { cargarCatalogo } from '../backend/dominio/catalogo.js';

describe('validarAcuse', () => {
  it.each([
    'Importa un poco: las notas dan pistas de lo que se te hace fácil, pero no deciden tu camino.',
    '¡Qué bien que te guste dibujar! Eso dice mucho de tu creatividad.',
  ])('acepta: %s', (t) => expect(validarAcuse(t)).toBe(t));
  it.each([
    ['cifras', 'Un ingeniero gana 5000 soles al mes.'],
    ['preguntas', '¿Y qué más te gusta?'],
    ['decidir por la persona', 'Deberías estudiar ingeniería.'],
    ['sueldos', 'Esa carrera tiene buen sueldo.'],
    ['demanda', 'Hay mucha demanda de programadores.'],
    ['instituciones', 'Podrías ir a la PUCP o a Senati.'],
    ['herramientas como texto', 'tema_de_la_pregunta {"tema":"cursos"}'],
    ['muy largo', 'a'.repeat(300)],
    ['vacío', '  '],
  ])('rechaza %s', (_, t) => expect(validarAcuse(t)).toBeNull());
});

describe('lenguaje neutro', () => {
  it('cambia «cómodo/cómoda» por «a gusto»', () => {
    expect(validarAcuse('Las notas muestran dónde te sientes más cómodo, pero no son lo único.')).toBe('Las notas muestran dónde te sientes más a gusto, pero no son lo único.');
    expect(validarAcuse('Se nota que estás cómoda con el arte.')).toBe('Se nota que estás a gusto con el arte.');
  });
});

describe('elegirAcuse', () => {
  it('usa el del modelo si pasa las reglas', () => {
    expect(elegirAcuse({ propuesto: 'Me alegra que te guste Matemática.', ultimoDelEstudiante: 'Matemática' })).toEqual({ texto: 'Me alegra que te guste Matemática.', origen: 'ia' });
  });
  it('si el modelo falla y la persona preguntó algo, responde con la frase fija de duda', () => {
    expect(elegirAcuse({ propuesto: 'Gana 3000 al mes', ultimoDelEstudiante: 'En Mates, pero realmente eso importa?' })).toEqual({ texto: ACUSE_DUDA, origen: 'fijo' });
  });
  it('si dijo «no sé», lo acoge con la frase fija', () => {
    expect(elegirAcuse({ propuesto: undefined, ultimoDelEstudiante: 'no sé' })).toEqual({ texto: ACUSE_NO_SE, origen: 'fijo' });
  });
  it('si no hay nada que acoger, no inventa un acuse', () => {
    expect(elegirAcuse({ propuesto: undefined, ultimoDelEstudiante: 'Me gusta dibujar' })).toBeNull();
  });
});

describe('la API', () => {
  const catalogo = cargarCatalogo();
  const perfil = { intereses: [], interesesLibres: [], fortalezas: [], notas: {}, presupuesto: null, preferencia: null, preocupacion: null, confirmado: false };
  it('manda el acuse del modelo junto a la pregunta fija, y registra solo el origen', async () => {
    const eventos = [];
    const modelo = { modo: 'bedrock', conversar: async ({ perfil: p }) => ({ accion: 'pregunta', tema: 'cursos', perfil: { ...p, interesesLibres: ['dibujar'] }, acuse: 'Importa un poco, pero no decide tu camino.' }) };
    const api = crearApi({ catalogo, ejemplos: [], modelo, log: (e) => eventos.push(e) });
    const r = await api.chat({ mensajes: [{ rol: 'asistente', texto: 'Hola' }, { rol: 'estudiante', texto: 'dibujar, pero eso importa?' }], perfil });
    expect(r.cuerpo.acuse).toEqual({ texto: 'Importa un poco, pero no decide tu camino.', origen: 'ia' });
    expect(r.cuerpo.origen).toBe('fijo'); // la pregunta sigue saliendo del banco
    expect(JSON.stringify(eventos)).not.toContain('Importa un poco');
    expect(eventos).toContainEqual({ evento: 'acuse', origen: 'ia' });
  });
  it('con el perfil ya lleno por el recorrido inicial, la primera pregunta NO repite intereses ni carrera', async () => {
    const modelo = { modo: 'bedrock', conversar: async () => { throw new Error('no debe llamarse'); } };
    const api = crearApi({ catalogo, ejemplos: [], modelo });
    const r = await api.chat({ mensajes: [], perfil: { ...perfil, intereses: ['dibujar', 'diseño'], preferencia: 'Carrera universitaria' } });
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(r.cuerpo.tema).toBe('cursos');
  });
  it('sin nada en el perfil, sigue empezando por los intereses (saludo fijo)', async () => {
    const api = crearApi({ catalogo, ejemplos: [], modelo: { modo: 'bedrock' } });
    const r = await api.chat({ mensajes: [], perfil });
    expect(r.cuerpo.tema).toBe('intereses');
  });
});
