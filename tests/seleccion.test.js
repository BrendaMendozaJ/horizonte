// Selección de las 3 rutas: la hace el CÓDIGO (determinista, sin IA). La IA solo escribe el porqué de las 3 elegidas.
// Orden: coincidencias de intereses → (empate) la que cumple la preferencia → la que cabe en el presupuesto → un tipo distinto de los ya elegidos
// → notas de cursos relacionados → id. Una ruta que SUPERA el presupuesto solo entra si no hay otras con coincidencia que no superen; va al final y conserva su aviso.
import { describe, expect, it } from 'vitest';
import { buscarCandidatas, seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { cargarCatalogo } from '../backend/dominio/catalogo.js';
import { plantillaPorque } from '../backend/dominio/explicaciones.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const ENCABEZADO = 'id,nombre,tipo,area,duracion_anios,pension_mensual_min_soles_ref,pension_mensual_max_soles_ref,requisitos,cursos_relacionados,intereses_afines,salidas_laborales';
const UNI = 'Carrera universitaria';
const TEC = 'Programa técnico';
/** Un catálogo pequeño a la medida: [id, tipo, min, max, intereses]. */
const mini = (filas) =>
  cargarCatalogo({
    texto: `${ENCABEZADO}\n${filas.map(([id, tipo, min, max, intereses, area = 'Area', cursos = 'Matemática']) => `${id},Carrera ${id},${tipo},${area},${tipo === UNI ? 5 : 3},${min},${max},Secundaria completa,${cursos},${intereses},Salida ${id}`).join('\n')}\n`,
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

  it('sin ninguna coincidencia exacta (P10): evidenciaSuficiente es false, pero SIEMPRE salen 3 rutas "para explorar" (nunca cero)', () => {
    const r = seleccionarRutas(catalogo, ejemplo('P10'));
    expect(r.evidenciaSuficiente).toBe(false);
    expect(r.sinCoincidencias).toBe(true);
    expect(r.candidatas).toHaveLength(3);
    expect(r.candidatas.every((c) => c.evidencia.nivel === 'para explorar' && c.evidencia.interesesCoinciden.length === 0)).toBe(true);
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
        expect(r.candidatas).toHaveLength(3); // nunca cero rutas: "para explorar"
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

// ---------------------------------------------------------------------------------------------------------------
// Nunca menos de 3 rutas cuando hay alguna coincidencia (antes, "atender personas" y "cocinar" daban 2 y terminaban en 502)
// ---------------------------------------------------------------------------------------------------------------
describe('siempre 3 rutas distintas, o "sin evidencia" explícita; nunca 1 o 2', () => {
  const resultadoValido = (r) => {
    // Siempre 3 distintas. Si no había ninguna coincidencia, todas son "para explorar" y la respuesta lo dice (sinCoincidencias).
    if (r.evidenciaSuficiente === false && !r.candidatas.every((c) => c.evidencia.nivel === 'para explorar')) return false;
    return r.candidatas.length === 3 && new Set(r.candidatas.map((c) => c.carrera.id)).size === 3;
  };

  it('cada una de las 49 etiquetas, sola', () => {
    expect(catalogo.etiquetas).toHaveLength(49);
    for (const e of catalogo.etiquetas) {
      const r = seleccionarRutas(catalogo, perfil({ intereses: [e], presupuesto: null }));
      expect(resultadoValido(r), `${e}: ${r.candidatas.length} rutas`).toBe(true);
      expect(r.evidenciaSuficiente, e).toBe(true); // toda etiqueta sale de alguna carrera: sí hay evidencia
    }
  });

  it('cada uno de los 1 176 pares de etiquetas, como únicos intereses', () => {
    let pares = 0;
    for (let i = 0; i < catalogo.etiquetas.length; i++) {
      for (let j = i + 1; j < catalogo.etiquetas.length; j++) {
        const intereses = [catalogo.etiquetas[i], catalogo.etiquetas[j]];
        const r = seleccionarRutas(catalogo, perfil({ intereses, presupuesto: null }));
        if (!resultadoValido(r)) throw new Error(`${intereses.join(' + ')}: ${r.candidatas.length} rutas`);
        pares++;
      }
    }
    expect(pares).toBe(1176);
  });

  it('también con presupuesto, preferencia y notas (otros caminos del orden), para cada etiqueta sola', () => {
    const notas = { Matemática: 'AD', Comunicación: 'C', 'Ciencia y Tecnología': 'A', 'Ciencias Sociales': 'B', Inglés: 'AD', 'Arte y Cultura': 'C', 'Educación para el Trabajo': 'A' };
    for (const e of catalogo.etiquetas) {
      for (const extra of [{ presupuesto: 0 }, { presupuesto: 100000 }, { presupuesto: 300, preferencia: 'programa técnico', notas }, { presupuesto: 800, preferencia: 'universidad', notas }]) {
        const r = seleccionarRutas(catalogo, perfil({ intereses: [e], ...extra }));
        expect(resultadoValido(r), `${e} ${JSON.stringify(extra).slice(0, 40)}: ${r.candidatas.length}`).toBe(true);
      }
    }
  });

  it('nunca lanza error, ni con perfiles raros (sin intereses, con interesesLibres, con etiquetas que no existen)', () => {
    for (const p of [perfilVacio(), perfil({ intereses: [] , interesesLibres: ['videojuegos'] }), perfil({ intereses: ['no existe'] }), perfil({ presupuesto: null, notas: {} })]) {
      expect(() => seleccionarRutas(catalogo, p)).not.toThrow();
    }
  });

  it('los casos de antes: "atender personas" y "cocinar" ahora dan 3 (las que coinciden primero, y el resto "para explorar" sin motivo)', () => {
    for (const e of ['atender personas', 'cocinar']) {
      const r = seleccionarRutas(catalogo, perfil({ intereses: [e], presupuesto: null }));
      expect(r.candidatas).toHaveLength(3);
      const [con, ...exploracion] = r.candidatas;
      expect(con.evidencia.nivel).toBe('con evidencia');
      expect(exploracion.every((c) => c.evidencia.nivel === 'para explorar')).toBe(true);
    }
    // Servicios solo tiene C35 y C40: la 3.ª sale de otra área, sin motivo
    const r = seleccionarRutas(catalogo, perfil({ intereses: ['atender personas'], presupuesto: null }));
    expect(r.candidatas.map((c) => c.carrera.id).slice(0, 2).sort()).toEqual(['C35', 'C40']);
    expect(r.candidatas[2].motivoExplorar).toBe(null);
    expect(plantillaPorque({ candidata: r.candidatas[2] })).toBe('Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar.');
  });

  it('el relleno final (otra área, sin motivo) se ordena por preferencia cumplida, luego presupuesto (primero las que no superan), notas e id', () => {
    // La 1.ª es de "Area"; el resto, de otras áreas y sin cursos fuertes: no entran como "para explorar" por área ni por cursos, solo por el último recurso.
    const c = mini([
      ['A', UNI, 0, 400, 'dibujar', 'Area'],
      ['B', UNI, 900, 1000, 'cocinar', 'Otra1'], // supera
      ['C', TEC, 0, 400, 'cocinar', 'Otra2'], // entra
      ['D', UNI, 0, 800, 'cocinar', 'Otra3'], // algunas opciones
      ['E', TEC, 0, 300, 'cocinar', 'Otra4'], // entra
    ]);
    const sin = seleccionarRutas(c, perfil());
    expect(ids(sin).slice(1)).toEqual(['C', 'E']); // entra antes que algunas y que supera; empate por id
    expect(sin.candidatas.slice(1).every((x) => x.evidencia.nivel === 'para explorar' && x.motivoExplorar === null)).toBe(true);
    // con preferencia por universidad, la que la cumple va antes aunque quepa menos o supere
    expect(ids(seleccionarRutas(c, perfil({ preferencia: 'universidad' }))).slice(1)).toEqual(['D', 'B']);
    // la que supera queda al final del relleno
    expect(ids(seleccionarRutas(c, perfil({ presupuesto: 100 }))).slice(1)).toEqual(['C', 'D']); // B supera: queda fuera mientras haya otras (el presupuesto 100 solo la deja a ella como "supera")
  });

  it('las de relleno desempatan por notas antes que por id', () => {
    // Cursos relacionados distintos: con "Inglés AD" gana la que lo tiene, aunque su id sea mayor
    const base = (id, curso, area) => `${id},Carrera ${id},${UNI},${area},5,0,400,Secundaria completa,${curso},cocinar,Salida ${id}`;
    const c = cargarCatalogo({ texto: `${ENCABEZADO}\nA,Carrera A,${UNI},Area,5,0,400,Secundaria completa,Matemática,dibujar,Salida A\n${base('B', 'Matemática', 'Otra1')}\n${base('C', 'Inglés', 'Otra2')}\n` });
    expect(ids(seleccionarRutas(c, perfil({ notas: { Inglés: 'AD', Matemática: 'C' } }))).slice(1)).toEqual(['C', 'B']);
    expect(ids(seleccionarRutas(c, perfil({ notas: {} }))).slice(1)).toEqual(['B', 'C']); // sin notas, por id
  });

  it('SIN ninguna coincidencia: 3 rutas "para explorar" también con un perfil vacío o con solo intereses libres; nunca error', () => {
    for (const p of [perfilVacio(), perfil({ intereses: [] }), perfil({ intereses: [], interesesLibres: ['música', 'videos', 'varias cosas'] }), ejemplo('P10')]) {
      const r = seleccionarRutas(catalogo, p);
      expect(r.evidenciaSuficiente).toBe(false);
      expect(r.sinCoincidencias).toBe(true);
      expect(r.candidatas).toHaveLength(3);
      expect(new Set(r.candidatas.map((c) => c.carrera.id)).size).toBe(3);
    }
  });
});

// (Estos perfiles tienen UN curso fuerte (AD) que ninguna carrera de la prueba relaciona: hay evidencia pero ninguna coincidencia, así que corre el orden de siempre.
//  Sin ninguna evidencia —perfil vacío o solo texto libre— el camino es otro: tests/sin-datos-rutas.test.jsx y tests/sin-evidencia.test.jsx.)
const FUERTE_SIN_RELACION = { 'Educación para el Trabajo': 'AD' };
describe('sin coincidencias: el orden de las rutas "para explorar" (cursos fuertes → misma área → presupuesto → mezclar tipos → id)', () => {
  const exp = (c, p) => ids(seleccionarRutas(c, perfil({ intereses: [], notas: FUERTE_SIN_RELACION, presupuesto: null, ...p })));

  it('primero las carreras con un curso relacionado donde el estudiante tiene AD o A; nunca se inventa un interés', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'cocinar', 'X', 'Matemática'],
      ['B', UNI, 0, 400, 'cocinar', 'Y', 'Inglés'],
      ['C', UNI, 0, 400, 'cocinar', 'Z', 'Arte y Cultura'],
      ['D', TEC, 0, 400, 'cocinar', 'W', 'Comunicación'],
    ]);
    const r = seleccionarRutas(c, perfil({ intereses: [], presupuesto: null, notas: { Inglés: 'AD', 'Arte y Cultura': 'A', Matemática: 'C' } }));
    expect(ids(r).slice(0, 2).sort()).toEqual(['B', 'C']); // Inglés AD y Arte y Cultura A van primero
    expect(r.candidatas.every((x) => x.evidencia.interesesCoinciden.length === 0)).toBe(true);
    expect(r.candidatas.filter((x) => x.motivoExplorar === 'cursos').map((x) => x.carrera.id).sort()).toEqual(['B', 'C']);
  });

  it('tras los de curso fuerte, los de la misma área que ellos', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'cocinar', 'Arte', 'Arte y Cultura'], // curso fuerte
      ['B', UNI, 0, 400, 'cocinar', 'Otra', 'Matemática'],
      ['C', UNI, 0, 400, 'cocinar', 'Arte', 'Matemática'], // misma área que A
      ['D', UNI, 0, 400, 'cocinar', 'Otra2', 'Matemática'],
    ]);
    expect(exp(c, { notas: { 'Arte y Cultura': 'AD' } }).slice(0, 2)).toEqual(['A', 'C']);
  });

  it('luego el presupuesto: primero las que no superan; las que superan al final y conservan su aviso', () => {
    const c = mini([
      ['A', UNI, 900, 1200, 'cocinar', 'X1'],
      ['B', UNI, 0, 300, 'cocinar', 'X2'],
      ['C', TEC, 0, 400, 'cocinar', 'X3'],
      ['D', UNI, 0, 200, 'cocinar', 'X4'],
    ]);
    const r = seleccionarRutas(c, perfil({ intereses: [], notas: FUERTE_SIN_RELACION, presupuesto: 500 }));
    expect(r.candidatas.map((x) => x.presupuesto)).not.toContain('supera');
    expect(ids(r)).not.toContain('A');
    // si no hay otras, la que supera entra al final
    const todas = mini([['A', UNI, 900, 1200, 'cocinar', 'X1'], ['B', UNI, 800, 1000, 'cocinar', 'X2'], ['C', TEC, 700, 900, 'cocinar', 'X3']]);
    const t = seleccionarRutas(todas, perfil({ intereses: [], notas: FUERTE_SIN_RELACION, presupuesto: 100 }));
    expect(t.candidatas).toHaveLength(3);
    expect(t.candidatas.every((x) => x.presupuesto === 'supera')).toBe(true);
  });

  it('mezcla carrera universitaria y programa técnico cuando se puede', () => {
    const c = mini([
      ['A', UNI, 0, 400, 'cocinar', 'X1'],
      ['B', UNI, 0, 400, 'cocinar', 'X2'],
      ['C', UNI, 0, 400, 'cocinar', 'X3'],
      ['D', TEC, 0, 400, 'cocinar', 'X4'],
    ]);
    expect(exp(c, {})).toEqual(['A', 'D', 'B']);
  });

  it('P10 (Arte y Cultura A): las rutas salen de ese curso, con la insignia de "para explorar" y el porqué de "sabemos poco" basado en el curso', () => {
    const r = seleccionarRutas(catalogo, ejemplo('P10'));
    for (const x of r.candidatas.filter((y) => y.motivoExplorar === 'cursos')) {
      expect(x.carrera.cursos).toContain('Arte y Cultura');
      expect(plantillaPorque({ candidata: x })).toMatch(/^Todavía sabemos poco de lo que te interesa\. Aparece porque se relaciona con Arte y Cultura, un curso en el que tienes A\.$/);
    }
    expect(r.candidatas.some((y) => y.motivoExplorar === 'cursos')).toBe(true);
    expect(new Set(r.candidatas.map((x) => x.carrera.tipo)).size).toBeGreaterThanOrEqual(1);
  });

  it('sin NINGUNA evidencia (ni etiquetas ni curso fuerte ni fortalezas) ya no se ordena por id: 3 áreas distintas y porqué por área', () => {
    const r = seleccionarRutas(catalogo, perfil({ intereses: [], interesesLibres: ['música'], presupuesto: null, notas: {} }));
    expect(r.candidatas).toHaveLength(3);
    expect(r.candidatas.every((x) => x.motivoExplorar === 'variedad')).toBe(true);
    expect(new Set(r.candidatas.map((x) => x.carrera.area)).size).toBe(3);
    expect(plantillaPorque({ candidata: r.candidatas[0] })).toBe(`Es una idea para que veas cómo es el área de ${r.candidatas[0].carrera.area}.`);
  });

  it('con un curso fuerte que ninguna carrera relaciona: sin motivo y el porqué neutro de siempre, 3 rutas', () => {
    const c = mini([['A', UNI, 0, 400, 'cocinar', 'X1'], ['B', UNI, 0, 400, 'cocinar', 'X2'], ['C', TEC, 0, 400, 'cocinar', 'X3'], ['D', UNI, 0, 400, 'cocinar', 'X4']]);
    const r = seleccionarRutas(c, perfil({ intereses: [], notas: FUERTE_SIN_RELACION, presupuesto: null }));
    expect(r.candidatas).toHaveLength(3);
    expect(r.candidatas.every((x) => x.motivoExplorar === null)).toBe(true);
    expect(plantillaPorque({ candidata: r.candidatas[0] })).toBe('Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar.');
  });

  it('el perfil con alguna coincidencia no cambia: sigue la selección de siempre', () => {
    expect(ids(seleccionarRutas(catalogo, ejemplo('P03')))).toEqual(['C26', 'C25', 'C39']);
  });
});
