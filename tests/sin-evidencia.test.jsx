// Sin evidencia = variedad, no orden por id. Si el perfil no tiene ninguna etiqueta de interés, ningún curso fuerte (AD o A) ni fortalezas,
// aunque tenga texto libre ("música"), se usa el mismo camino que el perfil vacío: 3 rutas de 3 áreas distintas, texto fijo y porqué por área.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { perfilSinDatos } from '../backend/dominio/sinDatos.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso } from './ayudas-agente.js';

const conLibres = (libres, extra = {}) => ({ ...perfilVacio(), interesesLibres: libres, confirmado: true, ...extra });
const idsDe = (cat, perfil) => seleccionarRutas(cat, perfil).candidatas.map((c) => c.carrera.id);
const alReves = { ...catalogo, carreras: [...catalogo.carreras].reverse() };
const TEXTOS = [['música'], ['no sé qué me gusta'], ['música', 'videos', 'varias cosas'], ['animales y plantas']];

describe('qué cuenta como "sin evidencia"', () => {
  it('texto libre solo NO es evidencia', () => {
    for (const libres of TEXTOS) expect(perfilSinDatos(conLibres(libres)), libres.join()).toBe(true);
  });
  it('notas B o C tampoco (solo AD y A son un curso fuerte)', () => {
    expect(perfilSinDatos(conLibres(['música'], { notas: { Matemática: 'B', Inglés: 'C' } }))).toBe(true);
  });
  it('presupuesto, preferencia y preocupación tampoco', () => {
    expect(perfilSinDatos(conLibres(['música'], { presupuesto: 500, preferencia: 'universidad', preocupacion: 'el costo' }))).toBe(true);
  });
  it.each([
    ['una etiqueta de interés', { intereses: ['dibujar'] }],
    ['un curso con AD', { notas: { Matemática: 'AD' } }],
    ['un curso con A', { notas: { Inglés: 'A' } }],
    ['una fortaleza', { fortalezas: ['paciencia'] }],
  ])('con %s SÍ hay evidencia', (_n, extra) => expect(perfilSinDatos(conLibres(['música'], extra))).toBe(false));
  it('P01 a P10 tienen etiquetas o cursos fuertes: ninguno es "sin evidencia"', () => {
    for (const p of ejemplos) expect(perfilSinDatos(p.perfil), p.id).toBe(false);
  });
});

describe.each(TEXTOS)('solo texto libre: %j', (...libres) => {
  const perfil = conLibres(libres);
  const s = seleccionarRutas(catalogo, perfil);
  it('3 rutas de 3 áreas DISTINTAS: ninguna área concentra más de una', () => {
    expect(s.candidatas).toHaveLength(3);
    const areas = s.candidatas.map((c) => c.carrera.area);
    expect(new Set(areas).size).toBe(3);
    expect(s.sinDatos).toBe(true);
    expect(s.sinCoincidencias).toBe(true);
    for (const c of s.candidatas) expect(c.motivoExplorar).toBe('variedad');
  });
  it('determinista: siempre lo mismo, y no depende del orden del catálogo', () => {
    for (let i = 0; i < 3; i++) expect(idsDe(catalogo, perfil)).toEqual(idsDe(catalogo, perfil));
    expect(idsDe(alReves, perfil)).toEqual(idsDe(catalogo, perfil));
  });
  it('Tecnología no queda primera por defecto (y no son C01, C27, C02 del orden por id)', () => {
    expect(s.candidatas[0].carrera.area).not.toBe('Tecnología');
    expect(s.candidatas.map((c) => c.carrera.id)).not.toEqual(['C01', 'C27', 'C02']);
  });
  it('son las MISMAS 3 que para el perfil vacío (no cambia por lo que escribió: no hay nada con qué ordenar)', () => {
    expect(idsDe(catalogo, perfil)).toEqual(idsDe(catalogo, { ...perfilVacio(), confirmado: true }));
  });
});

describe('API y pantalla con solo texto libre', () => {
  it('200, sinDatos, porqué por área, 0 llamadas a la IA y la línea honesta con SUS palabras', async () => {
    const cliente = clienteFalso([]);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
    const r = await api.rutas({ perfil: conLibres(['música']) });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ sinDatos: true, sinCoincidencias: true });
    expect(new Set(r.cuerpo.rutas.map((x) => x.catalogo.area)).size).toBe(3);
    for (const x of r.cuerpo.rutas) expect(x.porque).toBe(`Es una idea para que veas cómo es el área de ${x.catalogo.area}.`);
    expect(cliente.solicitudes).toHaveLength(0);
    expect(r.cuerpo.antesDeElegir.filter((a) => a.startsWith('Dijiste que te interesan'))).toEqual(['Dijiste que te interesan «música». Horizonte todavía no tiene rutas ligadas a eso en su catálogo: pregunta en cada institución.']);
  });
  it('la pantalla "Esto entendí" dice "Ver ideas para explorar" también con solo texto libre, y no el texto de «no sé»', () => {
    const h = renderToStaticMarkup(<Confirmacion modo="bedrock" etiquetas={catalogo.etiquetas} perfil={conLibres(['música'], { confirmado: false })} ocupado={false} error={null} aviso={null} onCambiar={() => {}} onConfirmar={() => {}} onCorregir={() => {}} onReintentar={() => {}} />);
    expect(h).toContain('Ver ideas para explorar');
    expect(h).toContain('música');
  });
  it('con el modelo simulado también', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    const r = await api.rutas({ perfil: conLibres(['no sé qué me gusta']) });
    expect(r.cuerpo.sinDatos).toBe(true);
  });
});

describe('con evidencia sigue el camino de siempre', () => {
  it('una nota AD en un curso (aunque ninguna carrera lo relacione): no es "variedad"', () => {
    const s = seleccionarRutas(catalogo, conLibres(['música'], { notas: { 'Educación para el Trabajo': 'AD' } }));
    expect(s.sinDatos).not.toBe(true);
    expect(s.candidatas.some((c) => c.motivoExplorar === 'variedad')).toBe(false);
  });
  it('una fortaleza: no es "variedad"', () => {
    expect(seleccionarRutas(catalogo, conLibres(['música'], { fortalezas: ['paciencia'] })).sinDatos).not.toBe(true);
  });
  it('P10 (texto libre + Arte y Cultura A) conserva sus rutas C30, C19, C22', () => {
    expect(idsDe(catalogo, { ...ejemplo('P10'), confirmado: true })).toEqual(['C30', 'C19', 'C22']);
  });
});
