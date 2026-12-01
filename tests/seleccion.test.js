// Selección de las 3 rutas: la hace el CÓDIGO (determinista, sin IA). La IA solo escribe el porqué de las 3 elegidas.
// Orden: coincidencias de intereses → (empate) la que cumple la preferencia → la que cabe en el presupuesto → un tipo distinto de los ya elegidos
// → notas de cursos relacionados → id. Una ruta que SUPERA el presupuesto solo entra si no hay otras con coincidencia que no superen; va al final y conserva su aviso.
import { describe, expect, it } from 'vitest';
import { buscarCandidatas, seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { cargarCatalogo } from '../backend/dominio/catalogo.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const ENCABEZADO = 'id,nombre,tipo,area,duracion_anios,pension_mensual_min_soles_ref,pension_mensual_max_soles_ref,requisitos,cursos_relacionados,intereses_afines,salidas_laborales';
const UNI = 'Carrera universitaria';
const TEC = 'Programa técnico';
/** Un catálogo pequeño a la medida: [id, tipo, min, max, intereses]. */
const mini = (filas) =>
  cargarCatalogo({
    texto: `${ENCABEZADO}\n${filas.map(([id, tipo, min, max, intereses]) => `${id},Carrera ${id},${tipo},Area,${tipo === UNI ? 5 : 3},${min},${max},Secundaria completa,Matemática,${intereses},Salida ${id}`).join('\n')}\n`,
  });
const perfil = (extra = {}) => ({ ...perfilVacio(), intereses: ['dibujar'], presupuesto: 500, ...extra });
const ids = (r) => r.candidatas.map((c) => c.carrera.id);

describe('P03 (el caso real): con S/ 600 la ruta que supera ya no desplaza a la que no', () => {
  const p03 = ejemplo('P03');
  it('antes salía C26, C25, C19 (C19 supera); ahora sale C26, C25, C39', () => {
    expect(buscarCandidatas(catalogo, p03).candidatas.slice(0, 3).map((c) => c.carrera.id)).toEqual(['C26', 'C25', 'C19']); // la regla anterior (sigue existiendo para otras cosas)
    const r = seleccionarRutas(catalogo, p03);
    expect(ids(r)).toEqual(['C26', 'C25', 'C39']);
    expect(r.candidatas.map((c) => c.presupuesto)).toEqual(['algunas opciones', 'algunas opciones', 'algunas opciones']);
  });
  it('la tercera ya no es otra carrera universitaria de 5 años: se prefiere un tipo distinto (programa técnico)', () => {
    const tipos = seleccionarRutas(catalogo, p03).candidatas.map((c) => c.carrera.tipo);
    expect(tipos).toEqual([UNI, UNI, TEC]);
  });
  it('siempre son exactamente 3, distintas, y con evidencia', () => {
    const r = seleccionarRutas(catalogo, p03);
    expect(new Set(ids(r)).size).toBe(3);
    expect(r.evidenciaSuficiente).toBe(true);
    expect(r.candidatas.every((c) => c.evidencia.nivel === 'con evidencia')).toBe(true);
  });
});

describe('regla de selección (catálogo a la medida)', () => {
  it('"supera" no ocupa un lugar si hay otras con coincidencia que no superan, aunque coincida en MÁS intereses', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'dibujar'], // entra
      ['B', UNI, 0, 900, 'dibujar'], // algunas opciones
      ['C', TEC, 0, 900, 'dibujar'], // algunas opciones
      ['D', UNI, 800, 1000, 'dibujar; diseño'], // supera, y con 2 coincidencias
    ]);
    const r = seleccionarRutas(c, perfil({ intereses: ['dibujar', 'diseño'] }));
    expect(ids(r)).toEqual(['A', 'C', 'B']); // D (supera) queda fuera
    expect(r.candidatas.some((x) => x.presupuesto === 'supera')).toBe(false);
  });

  it('si no hay otras con coincidencia para completar las 3, la que supera entra, va AL FINAL y conserva su aviso', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'dibujar'],
      ['B', TEC, 0, 900, 'dibujar'],
      ['D', UNI, 800, 1000, 'dibujar'],
      ['E', TEC, 600, 900, 'dibujar'],
    ]);
    const r = seleccionarRutas(c, perfil());
    expect(r.candidatas).toHaveLength(3);
    expect(ids(r).slice(0, 2)).toEqual(['A', 'B']);
    expect(r.candidatas[2].presupuesto).toBe('supera');
    expect(['D', 'E']).toContain(ids(r)[2]);
  });

  it('si TODAS las opciones superan el presupuesto, se muestran 3 con "supera" (el presupuesto nunca oculta rutas) y cada una conserva su estado', () => {
    const c = mini([
      ['A', UNI, 700, 1000, 'dibujar'],
      ['B', TEC, 600, 900, 'dibujar'],
      ['C', UNI, 800, 2000, 'dibujar'],
      ['D', TEC, 900, 1200, 'dibujar'],
    ]);
    const r = seleccionarRutas(c, perfil({ presupuesto: 100 }));
    expect(r.candidatas).toHaveLength(3);
    expect(r.candidatas.every((x) => x.presupuesto === 'supera')).toBe(true);
    expect(r.evidenciaSuficiente).toBe(true);
  });

  it('una que supera y una con MENOS coincidencias que no supera: gana la que no supera (no se rellena con "supera" teniendo alternativas)', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'dibujar; diseño'],
      ['B', UNI, 0, 900, 'dibujar'],
      ['C', TEC, 0, 900, 'diseño'],
      ['D', UNI, 800, 1000, 'dibujar; diseño'],
    ]);
    const r = seleccionarRutas(c, perfil({ intereses: ['dibujar', 'diseño'] }));
    expect(ids(r)).toEqual(['A', 'C', 'B']);
  });

  it('en un empate de coincidencias, la que CABE en el presupuesto va primero ("entra" antes que "algunas opciones")', () => {
    const c = mini([
      ['A', UNI, 0, 900, 'dibujar'],
      ['B', UNI, 0, 400, 'dibujar'],
      ['C', UNI, 0, 450, 'dibujar'],
      ['D', UNI, 0, 800, 'dibujar'],
    ]);
    expect(ids(seleccionarRutas(c, perfil())).slice(0, 2)).toEqual(['B', 'C']);
  });

  it('más coincidencias siempre va antes que el presupuesto', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'dibujar'], // entra, 1 coincidencia
      ['B', UNI, 0, 900, 'dibujar; diseño'], // algunas opciones, 2 coincidencias
      ['C', UNI, 0, 450, 'dibujar'],
      ['D', UNI, 0, 460, 'dibujar'],
    ]);
    expect(ids(seleccionarRutas(c, perfil({ intereses: ['dibujar', 'diseño'] })))[0]).toBe('B');
  });

  it('si sigue el empate, prefiere un tipo distinto de los ya elegidos', () => {
    const c = mini([
      ['A', UNI, 0, 900, 'dibujar'],
      ['B', UNI, 0, 900, 'dibujar'],
      ['C', UNI, 0, 900, 'dibujar'],
      ['D', TEC, 0, 900, 'dibujar'],
    ]);
    const r = seleccionarRutas(c, perfil());
    expect(ids(r)).toEqual(['A', 'D', 'B']); // A (por id), luego D (tipo distinto a A), luego B (por id)
  });

  it('si sigue el empate, ordena por id', () => {
    const c = mini([
      ['C', UNI, 0, 900, 'dibujar'],
      ['A', UNI, 0, 900, 'dibujar'],
      ['B', UNI, 0, 900, 'dibujar'],
    ]);
    expect(ids(seleccionarRutas(c, perfil()))).toEqual(['A', 'B', 'C']);
  });

  it('la preferencia sigue pesando por encima de la diversidad de tipo (ESPEC)', () => {
    const c = mini([
      ['A', UNI, 0, 900, 'dibujar'],
      ['B', UNI, 0, 900, 'dibujar'],
      ['C', TEC, 0, 900, 'dibujar'],
      ['D', UNI, 0, 900, 'dibujar'],
    ]);
    const r = seleccionarRutas(c, perfil({ preferencia: 'universidad' }));
    expect(ids(r)).toEqual(['A', 'B', 'D']); // C (técnico) no cumple lo que prefiere: no la adelanta la diversidad
    expect(r.candidatas.every((x) => x.cumplePreferencia === true)).toBe(true);
  });

  it('la preferencia pesa MÁS que el presupuesto en un empate: un técnico que "entra" no adelanta a una universitaria cuando prefiere universidad (caso P02)', () => {
    const c = mini([
      ['A', UNI, 0, 900, 'dibujar'], // algunas opciones, cumple "universidad"
      ['B', TEC, 0, 400, 'dibujar'], // entra, pero es técnico
      ['C', UNI, 0, 900, 'dibujar'],
      ['D', UNI, 0, 900, 'dibujar'],
    ]);
    expect(ids(seleccionarRutas(c, perfil({ preferencia: 'universidad' })))).toEqual(['A', 'C', 'D']);
    expect(ids(seleccionarRutas(c, perfil()))[0]).toBe('B'); // sin preferencia, la que entra va primero
  });

  it('con P02 (universidad, S/ 1500) las 3 rutas son universitarias', () => {
    const r = seleccionarRutas(catalogo, ejemplo('P02'));
    expect(r.candidatas.map((x) => x.carrera.tipo)).toEqual([UNI, UNI, UNI]);
    expect(r.candidatas.every((x) => x.cumplePreferencia === true)).toBe(true);
  });

  it('sin presupuesto no existe "supera": se ordena por las demás reglas', () => {
    const c = mini([
      ['A', UNI, 5000, 9000, 'dibujar'],
      ['B', TEC, 0, 900, 'dibujar'],
      ['C', UNI, 0, 900, 'dibujar'],
      ['D', UNI, 0, 900, 'dibujar'],
    ]);
    const r = seleccionarRutas(c, perfil({ presupuesto: null }));
    expect(r.candidatas.every((x) => x.presupuesto === null)).toBe(true);
    expect(ids(r)).toEqual(['A', 'B', 'C']);
  });

  it('con menos de 3 coincidencias, completa con rutas "para explorar" detrás de las que sí coinciden', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'dibujar'],
      ['B', UNI, 0, 400, 'cocinar'],
      ['C', UNI, 0, 400, 'viajar'],
      ['D', UNI, 0, 400, 'idiomas'],
    ]);
    const r = seleccionarRutas(c, perfil());
    expect(ids(r)[0]).toBe('A');
    expect(r.candidatas).toHaveLength(3);
    expect(r.candidatas.slice(1).every((x) => x.evidencia.nivel === 'para explorar')).toBe(true);
  });

  it('una ruta que supera y tiene coincidencia va antes que una "para explorar" sin coincidencia', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'dibujar'],
      ['B', UNI, 800, 900, 'dibujar'],
      ['C', UNI, 0, 400, 'cocinar'],
    ]);
    expect(ids(seleccionarRutas(c, perfil())).slice(0, 2)).toEqual(['A', 'B']);
  });

  it('sin ninguna coincidencia exacta: evidenciaSuficiente es false (P10 sigue preguntando)', () => {
    const r = seleccionarRutas(catalogo, ejemplo('P10'));
    expect(r.evidenciaSuficiente).toBe(false);
  });

  it('es determinista: el mismo perfil da siempre el mismo resultado y no cambia el perfil', () => {
    const p = ejemplo('P03');
    const copia = structuredClone(p);
    const una = ids(seleccionarRutas(catalogo, p));
    for (let i = 0; i < 5; i++) expect(ids(seleccionarRutas(catalogo, p))).toEqual(una);
    expect(p).toEqual(copia);
  });
});

describe('con los 10 perfiles del proyecto', () => {
  it('siempre 3 rutas distintas (menos P10), y "supera" solo si no había cómo evitarlo', () => {
    for (const e of ejemplos) {
      const r = seleccionarRutas(catalogo, e.perfil);
      if (e.id === 'P10') {
        expect(r.evidenciaSuficiente).toBe(false);
        continue;
      }
      expect(new Set(ids(r)).size, e.id).toBe(3);
      const pr = e.perfil.presupuesto;
      const noSupera = catalogo.carreras.filter((k) => k.intereses.some((i) => e.perfil.intereses.includes(i)) && (pr === null || k.costoMin <= pr));
      const mostradasSupera = r.candidatas.filter((c) => c.presupuesto === 'supera').length;
      if (noSupera.length >= 3) expect(mostradasSupera, e.id).toBe(0);
    }
  });
});
