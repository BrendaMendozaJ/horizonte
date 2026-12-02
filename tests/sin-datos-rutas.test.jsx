// Rutas con el perfil VACÍO (sin intereses, notas ni fortalezas): nunca error ni lista vacía; 3 ideas muy distintas, de áreas distintas,
// de forma determinista y sin inclinarse hacia un área. El porqué lo escribe el código.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { plantillaPorque, plantillaPorqueHoja } from '../backend/dominio/explicaciones.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import ListaRutas from '../src/componentes/ListaRutas.jsx';
import { reducir } from '../src/flujo.js';
import { TEXTO_SIN_COINCIDENCIAS, TEXTO_SIN_DATOS } from '../src/textos.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso } from './ayudas-agente.js';

const vacio = () => ({ ...perfilVacio(), confirmado: true });
const idsDe = (cat, perfil = vacio()) => seleccionarRutas(cat, perfil).candidatas.map((c) => c.carrera.id);
const alReves = { ...catalogo, carreras: [...catalogo.carreras].reverse() };

describe('seleccionarRutas con el perfil vacío', () => {
  const s = seleccionarRutas(catalogo, vacio());
  it('devuelve 3 rutas "para explorar", con las señales sinCoincidencias y sinDatos', () => {
    expect(s.candidatas).toHaveLength(3);
    expect(s.sinCoincidencias).toBe(true);
    expect(s.sinDatos).toBe(true);
    for (const c of s.candidatas) {
      expect(c.evidencia.nivel).toBe('para explorar');
      expect(c.evidencia.interesesCoinciden).toEqual([]);
      expect(c.motivoExplorar).toBe('variedad');
    }
  });
  it('son de 3 ÁREAS DISTINTAS', () => {
    expect(new Set(s.candidatas.map((c) => c.carrera.area)).size).toBe(3);
  });
  it('mezcla carrera universitaria y programa técnico', () => {
    expect(new Set(s.candidatas.map((c) => c.carrera.tipo)).size).toBe(2);
  });
  it('es DETERMINISTA: mismo resultado cada vez, y no depende del orden en que venga el catálogo', () => {
    for (let i = 0; i < 5; i++) expect(idsDe(catalogo)).toEqual(idsDe(catalogo));
    expect(idsDe(alReves)).toEqual(idsDe(catalogo));
  });
  it('no toma partido por un área: no son las 3 de Tecnología (el orden por id las habría puesto primero)', () => {
    expect(s.candidatas.every((c) => c.carrera.area === 'Tecnología')).toBe(false);
    expect(s.candidatas.map((c) => c.carrera.id)).not.toEqual(['C01', 'C27', 'C02']);
  });
  it('las áreas elegidas son las más distintas entre sí según el catálogo (se calcula, no se escribe a mano)', () => {
    const intereses = (area) => new Set(catalogo.carreras.filter((c) => c.area === area).flatMap((c) => c.intereses));
    const parecido = (a, b) => [...a].filter((x) => b.has(x)).length / new Set([...a, ...b]).size;
    const dist = (areas) => {
      const ps = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => 1 - parecido(intereses(areas[i]), intereses(areas[j])));
      return ps.reduce((a, b) => a + b, 0) / 3;
    };
    const elegidas = s.candidatas.map((c) => c.carrera.area);
    const todas = [...new Set(catalogo.carreras.map((c) => c.area))].sort();
    let mejor = 0;
    for (let i = 0; i < todas.length; i++) for (let j = i + 1; j < todas.length; j++) for (let k = j + 1; k < todas.length; k++) mejor = Math.max(mejor, dist([todas[i], todas[j], todas[k]]));
    expect(dist(elegidas)).toBeCloseTo(mejor, 9);
  });
  it('con presupuesto bajo prefiere, dentro de cada área, una ruta que no lo supera cuando la hay; las áreas no cambian', () => {
    const conPresupuesto = seleccionarRutas(catalogo, { ...vacio(), presupuesto: 100 });
    expect(conPresupuesto.candidatas.map((c) => c.carrera.area).sort()).toEqual(s.candidatas.map((c) => c.carrera.area).sort());
    for (const c of conPresupuesto.candidatas) {
      const hermanas = catalogo.carreras.filter((x) => x.area === c.carrera.area && x.tipo === c.carrera.tipo);
      const algunaNoSupera = hermanas.some((x) => x.costoMin <= 100);
      if (algunaNoSupera) expect(c.presupuesto).not.toBe('supera');
    }
  });
  it('si TODAS las áreas tienen los dos tipos, igual reparte: no sale todo universitario (ni todo técnico)', () => {
    const conAmbos = { ...catalogo, carreras: catalogo.carreras.filter((c) => ['Arte y diseño', 'Negocios', 'Salud', 'Tecnología'].includes(c.area)) };
    const r = seleccionarRutas(conAmbos, vacio());
    expect(new Set(r.candidatas.map((c) => c.carrera.area)).size).toBe(3);
    expect(new Set(r.candidatas.map((c) => c.carrera.tipo)).size).toBe(2);
  });
  it('un catálogo con menos de 3 áreas igual devuelve 3 rutas (completa con otras)', () => {
    const pocas = { ...catalogo, carreras: catalogo.carreras.filter((c) => ['Tecnología', 'Salud'].includes(c.area)) };
    const r = seleccionarRutas(pocas, vacio());
    expect(r.candidatas).toHaveLength(3);
    expect(new Set(r.candidatas.map((c) => c.carrera.id)).size).toBe(3);
  });
});

describe('NO cambia para los perfiles que sí tienen datos', () => {
  it.each(['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10'])('%s no es "sin datos" ni usa el motivo de variedad', (id) => {
    const s = seleccionarRutas(catalogo, { ...ejemplo(id), confirmado: true });
    expect(s.sinDatos).not.toBe(true);
    expect(s.candidatas.some((c) => c.motivoExplorar === 'variedad')).toBe(false);
  });
  it('solo texto libre (sin etiquetas, notas ni fortalezas) tampoco cuenta como vacío si dijo algo: sigue el camino de siempre', () => {
    const s = seleccionarRutas(catalogo, { ...vacio(), interesesLibres: ['música'] });
    expect(s.sinDatos).not.toBe(true);
  });
});

describe('el porqué lo escribe el código, con el área real del catálogo', () => {
  const { candidatas } = seleccionarRutas(catalogo, vacio());
  it('«Es una idea para que veas cómo es el área de X.»', () => {
    for (const c of candidatas) expect(plantillaPorque({ candidata: c })).toBe(`Es una idea para que veas cómo es el área de ${c.carrera.area}.`);
  });
  it('la hoja para casa también, en primera persona y sin inventar un interés', () => {
    for (const c of candidatas) {
      const t = plantillaPorqueHoja({ candidata: c });
      expect(t).toContain(c.carrera.area);
      expect(t).not.toMatch(/me interesa|me interesan|dijiste/i);
    }
  });
  it('no dice "te interesa", "dijiste" ni "sabemos poco de lo que te interesa" (no hay nada dicho)', () => {
    for (const c of candidatas) expect(plantillaPorque({ candidata: c })).not.toMatch(/te interesa|dijiste|sabemos poco|relacionad/i);
  });
});

describe('API con el perfil vacío', () => {
  it('200, 3 rutas de áreas distintas, señales sinDatos y sinCoincidencias, porqué de plantilla y 0 llamadas al modelo', async () => {
    const cliente = clienteFalso([]); // si se le llamara, el guion vacío haría fallar la prueba
    const lineas = [];
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: (x) => lineas.push(x) });
    const r = await api.rutas({ perfil: vacio() });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ tipo: 'rutas', sinCoincidencias: true, sinDatos: true });
    expect(r.cuerpo.rutas).toHaveLength(3);
    expect(new Set(r.cuerpo.rutas.map((x) => x.catalogo.area)).size).toBe(3);
    for (const x of r.cuerpo.rutas) {
      expect(x.origen).toEqual({ porque: 'plantilla' });
      expect(x.porque).toBe(`Es una idea para que veas cómo es el área de ${x.catalogo.area}.`);
      expect(x.evidencia.interesesCoinciden).toEqual([]);
    }
    expect(cliente.solicitudes).toHaveLength(0);
    expect(JSON.stringify(r.cuerpo)).not.toMatch(/tecnolog[ií]a y|te interesa/i);
  });
  it('también con el modelo simulado, y los avisos no inventan ningún interés', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    const r = await api.rutas({ perfil: vacio() });
    expect(r.status).toBe(200);
    expect(r.cuerpo.sinDatos).toBe(true);
    expect(r.cuerpo.antesDeElegir.join(' ')).not.toMatch(/Dijiste que te interesan/);
  });
  it('con datos, la respuesta NO trae sinDatos', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    const r = await api.rutas({ perfil: { ...ejemplo('P03'), confirmado: true } });
    expect(r.cuerpo.sinDatos).toBe(false);
  });
});

describe('pantalla: texto fijo encima', () => {
  const mostrar = async (perfil, extra = {}) => {
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    const r = (await api.rutas({ perfil })).cuerpo;
    return renderToStaticMarkup(<ListaRutas rutas={r.rutas} antesDeElegir={r.antesDeElegir} sinCoincidencias={r.sinCoincidencias} sinDatos={r.sinDatos} modo="bedrock" presupuesto={null} {...extra} />);
  };
  it('con el perfil vacío: «Como todavía sé poco de ti, te muestro tres ideas muy distintas entre sí…» y no el texto de «sin coincidencias»', async () => {
    const h = await mostrar(vacio());
    expect(TEXTO_SIN_DATOS).toBe('Como todavía sé poco de ti, te muestro tres ideas muy distintas entre sí para que veas la variedad. No son recomendaciones.');
    expect(h).toContain(TEXTO_SIN_DATOS);
    expect(h).not.toContain(TEXTO_SIN_COINCIDENCIAS);
  });
  it('sin coincidencias pero con datos (P10) sigue con su texto de siempre', async () => {
    const h = await mostrar({ ...ejemplo('P10'), confirmado: true });
    expect(h).toContain(TEXTO_SIN_COINCIDENCIAS);
    expect(h).not.toContain(TEXTO_SIN_DATOS);
  });
  it('con datos y coincidencias no sale ninguno de los dos', async () => {
    const h = await mostrar({ ...ejemplo('P03'), confirmado: true });
    expect(h).not.toContain(TEXTO_SIN_DATOS);
    expect(h).not.toContain(TEXTO_SIN_COINCIDENCIAS);
  });
});

describe('estado de la pantalla (flujo)', () => {
  const base = { paso: 'confirmar', perfil: { ...perfilVacio(), confirmado: true }, rutas: [], antesDeElegir: [], sinCoincidencias: false, sinDatos: false, mensajes: [], ocupado: true, error: null };
  it('rutas_ok guarda sinDatos; si no viene, queda en false', () => {
    expect(reducir(base, { tipo: 'rutas_ok', rutas: [{ id: 'C01' }], antesDeElegir: [], sinCoincidencias: true, sinDatos: true }).sinDatos).toBe(true);
    expect(reducir(base, { tipo: 'rutas_ok', rutas: [{ id: 'C01' }], antesDeElegir: [] }).sinDatos).toBe(false);
  });
  it('al volver al chat o reiniciar se limpia', () => {
    const conRutas = { ...base, paso: 'rutas', sinDatos: true, sinCoincidencias: true, ocupado: false };
    expect(reducir(conRutas, { tipo: 'ninguna_convence' }).sinDatos).toBe(false);
    expect(reducir(conRutas, { tipo: 'reiniciar' }).sinDatos).toBe(false);
  });
});
