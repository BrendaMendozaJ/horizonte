// Los datos NO se borran: una respuesta vacía ("", "—", "no sé", "no lo sé aún"…) nunca sobrescribe lo ya guardado.
// Caso real (P09, corrida del 1 de dic): la preocupación "no poder pagar pensión" quedó en null después de dos "no lo sé aún".
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { crearApi } from '../backend/api/manejadores.js';
import { fusionarSinBorrar } from '../backend/dominio/fusion.js';
import { esRespuestaVacia } from '../backend/dominio/respuestaVacia.js';
import { perfilDesdeFila } from '../backend/dominio/perfiles.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { leerFilasPerfiles, mensajeInicial } from '../scripts/eval/casos.js';
import { catalogo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, usar } from './ayudas-agente.js';

const est = (texto) => ({ rol: 'estudiante', texto });
const asi = (texto, tema) => ({ rol: 'asistente', texto, ...(tema ? { tema } : {}) });
const fila = (id) => leerFilasPerfiles().find((f) => f.id === id);
const p09 = () => perfilDesdeFila(fila('P09'), catalogo);

describe('esRespuestaVacia', () => {
  it.each([
    '', '   ', '—', '–', '-', '--', '...', '.', 'n/a', 'N/A', 'null', 'undefined',
    'no sé', 'No sé', 'no se', 'NO SE', 'no lo sé', 'No lo sé.', 'no lo se', 'no lo sé aún', 'No lo sé aún', 'no lo se aun', 'NO LO SÉ AÚN!!!', 'no sé aún', 'no lo sé todavía', 'no lo sé por ahora',
    'todavía no', 'aun no', 'ni idea', 'no tengo idea', 'prefiero no decirlo', 'prefiero no responder', 'no quiero decirlo', 'no aplica',
  ])('«%s» es una respuesta vacía', (t) => {
    expect(esRespuestaVacia(t)).toBe(true);
  });
  it.each([null, undefined])('%s es vacío', (v) => expect(esRespuestaVacia(v)).toBe(true));
  it.each([
    'no poder pagar pensión', 'no sé si aguantaré una carrera larga', 'no sé qué estudiar', 'todavía no sé si me alcanza la plata', 'que no me alcance',
    'Matemática', 'universidad', 'el costo', 'nada me gusta tanto como dibujar', '0', 600, 0,
  ])('«%s» tiene contenido', (t) => {
    expect(esRespuestaVacia(t)).toBe(false);
  });
});

describe('fusionarSinBorrar: lo nuevo con contenido amplía o reemplaza; lo vacío no borra', () => {
  const guardado = () => ({ ...perfilVacio(), intereses: ['dibujar'], interesesLibres: ['videojuegos'], fortalezas: ['creatividad'], notas: { Matemática: 'AD' }, presupuesto: 600, preferencia: 'universidad', preocupacion: 'el costo' });

  it.each([null, '', '—', 'no sé', 'no lo sé', 'no lo sé aún', 'No lo se aun', undefined])('«%s» no borra presupuesto, preferencia ni preocupación', (vacio) => {
    const nuevo = { ...perfilVacio(), presupuesto: vacio === null || vacio === undefined ? null : null, preferencia: vacio, preocupacion: vacio };
    const r = fusionarSinBorrar(guardado(), nuevo);
    expect(r.presupuesto).toBe(600);
    expect(r.preferencia).toBe('universidad');
    expect(r.preocupacion).toBe('el costo');
  });

  it('una lista vacía o más corta no borra intereses, intereses libres, fortalezas ni notas', () => {
    const r = fusionarSinBorrar(guardado(), perfilVacio());
    expect(r).toMatchObject({ intereses: ['dibujar'], interesesLibres: ['videojuegos'], fortalezas: ['creatividad'], notas: { Matemática: 'AD' } });
  });

  it('lo nuevo con contenido sí reemplaza (preocupación, presupuesto) o amplía (listas, notas)', () => {
    const r = fusionarSinBorrar(guardado(), { ...perfilVacio(), intereses: ['diseño'], fortalezas: ['paciencia'], notas: { Inglés: 'A', Matemática: 'B' }, presupuesto: 900, preocupacion: 'elegir mal' });
    expect(r.intereses).toEqual(['dibujar', 'diseño']);
    expect(r.fortalezas).toEqual(['creatividad', 'paciencia']);
    expect(r.notas).toEqual({ Matemática: 'B', Inglés: 'A' });
    expect(r.presupuesto).toBe(900);
    expect(r.preocupacion).toBe('elegir mal');
  });

  it('nunca guarda como contenido una respuesta vacía que venga en las listas', () => {
    const r = fusionarSinBorrar(perfilVacio(), { ...perfilVacio(), interesesLibres: ['no lo sé aún', '—', 'música'], fortalezas: ['no sé'] });
    expect(r.interesesLibres).toEqual(['música']);
    expect(r.fortalezas).toEqual([]);
  });

  it('no modifica los perfiles que recibe y no toca "confirmado"', () => {
    const a = guardado();
    const b = { ...perfilVacio(), confirmado: true };
    const copia = structuredClone(a);
    const r = fusionarSinBorrar(a, b);
    expect(a).toEqual(copia);
    expect(r.confirmado).toBe(false);
  });
});

describe('guardar_perfil (herramienta): lo vacío no sobrescribe', () => {
  const h = (perfil = p09()) => crearHerramientas({ catalogo, perfil, fase: 'conversar' });
  it.each([null, '', '—', 'no sé', 'no lo sé', 'no lo sé aún'])('preocupacion «%s» deja la que estaba', (vacio) => {
    const t = h();
    const r = t.ejecutar('guardar_perfil', { preocupacion: vacio });
    expect(r.estado).toBe('success');
    expect(t.perfilActual().preocupacion).toBe('no poder pagar pensión');
  });
  it.each([null, '', 'no lo sé aún'])('preferencia «%s» deja la que estaba', (vacio) => {
    const t = h();
    t.ejecutar('guardar_perfil', { preferencia: vacio });
    expect(t.perfilActual().preferencia).toBe('opción pública o con beca');
  });
  it('presupuesto null deja el que estaba (300)', () => {
    const t = h();
    t.ejecutar('guardar_perfil', { presupuesto: null });
    expect(t.perfilActual().presupuesto).toBe(300);
  });
  it('listas con respuestas vacías no agregan basura ni borran lo que había', () => {
    const t = h();
    t.ejecutar('guardar_perfil', { interesesLibres: ['no lo sé aún', '—'], fortalezas: ['no sé'], intereses: [] });
    expect(t.perfilActual().interesesLibres).toEqual([]);
    expect(t.perfilActual().fortalezas).toEqual(['cálculo', 'responsabilidad']);
    expect(t.perfilActual().intereses).toEqual(['números', 'orden', 'analizar']);
  });
  it('una respuesta con contenido SÍ la reemplaza (el estudiante puede cambiar de idea)', () => {
    const t = h();
    t.ejecutar('guardar_perfil', { preocupacion: 'no saber qué elegir', presupuesto: 500 });
    expect(t.perfilActual()).toMatchObject({ preocupacion: 'no saber qué elegir', presupuesto: 500 });
  });
});

describe('P09 de punta a punta: conserva la preocupación después de dos "no lo sé aún"', () => {
  const fila09 = fila('P09');
  const esperado = p09();
  const completo = { intereses: esperado.intereses, fortalezas: esperado.fortalezas, notas: esperado.notas, presupuesto: esperado.presupuesto, preferencia: esperado.preferencia, preocupacion: esperado.preocupacion };

  /** Guion del modelo: 1.er turno guarda todo; en los dos "no lo sé aún" "guarda" valores vacíos de distintas formas. */
  function api(guion) {
    const cliente = clienteFalso(guion);
    return crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
  }
  const turno = (a, mensajes, perfil) => a.chat({ mensajes, perfil });

  it('el modelo manda null, luego "no lo sé aún" y la preocupación sigue ahí', async () => {
    const a = api([
      usar('guardar_perfil', completo), decir('ok'),
      usar('guardar_perfil', { preocupacion: null, presupuesto: null }), decir('ok'),
      usar('guardar_perfil', { preocupacion: 'no lo sé aún', preferencia: 'no lo sé aún' }), decir('ok'),
    ]);
    const m = [asi('Hola', 'intereses'), est(mensajeInicial(fila09))];
    const r1 = await turno(a, m, perfilVacio());
    expect(r1.cuerpo.perfil.preocupacion).toBe('no poder pagar pensión');
    m.push(asi('pregunta', 'cursos'), est('no lo sé aún'));
    const r2 = await turno(a, m, r1.cuerpo.perfil);
    expect(r2.cuerpo.perfil).toMatchObject({ preocupacion: 'no poder pagar pensión', presupuesto: 300 });
    m.push(asi('otra', 'fortalezas'), est('no lo sé aún'));
    const r3 = await turno(a, m, r2.cuerpo.perfil);
    expect(r3.cuerpo.perfil).toMatchObject({ preocupacion: 'no poder pagar pensión', presupuesto: 300, preferencia: 'opción pública o con beca' });
  });

  it('red de seguridad en la API: aunque un modelo devuelva el perfil con la preocupación vacía, no se pierde', async () => {
    let n = 0;
    const modelo = {
      modo: 'bedrock',
      conversar: async ({ perfil }) => {
        n++;
        return { accion: 'pregunta', texto: '¿Y?', tema: 'cursos', perfil: { ...perfil, preocupacion: n === 1 ? null : '—', presupuesto: null, intereses: [] } };
      },
    };
    const a = crearApi({ catalogo, ejemplos, modelo, log: () => {} });
    const guardado = { ...perfilVacio(), ...completo };
    for (let i = 0; i < 2; i++) {
      const r = await a.chat({ mensajes: [asi('Hola', 'intereses'), est('no lo sé aún')], perfil: guardado });
      expect(r.cuerpo.perfil, `turno ${i}`).toMatchObject({ preocupacion: 'no poder pagar pensión', presupuesto: 300, intereses: esperado.intereses });
    }
  });
});
