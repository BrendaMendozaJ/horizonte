import { describe, expect, it } from 'vitest';
import { evaluarCarrera } from '../backend/dominio/coincidencias.js';
import { armarRutas, diferenciasConCatalogo } from '../backend/dominio/rutas.js';
import { catalogo, ejemplo, leerCsv } from './ayudas.js';

const lista = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);
const textos = (id) => ({
  id,
  porque: 'p',
  siguientePaso: 's',
  preguntasParaCasa: ['q'],
});

describe('armarRutas: los hechos los pone el código, idénticos al CSV', () => {
  it('para las 40 carreras, cada dato de la Ruta coincide con el CSV', () => {
    const perfil = ejemplo('P01');
    const candidatas = catalogo.carreras.map((c) => evaluarCarrera(catalogo, perfil, c));
    const rutas = armarRutas(catalogo, candidatas, candidatas.map((c) => textos(c.carrera.id)), perfil);
    expect(rutas).toHaveLength(40);
    const crudo = leerCsv('data/carreras.csv');
    for (const fila of crudo) {
      const ruta = rutas.find((r) => r.id === fila.id);
      expect(ruta.catalogo).toEqual({
        nombre: fila.nombre,
        tipo: fila.tipo,
        area: fila.area,
        duracionAnios: Number(fila.duracion_anios),
        costoMin: Number(fila.pension_mensual_min_soles_ref),
        costoMax: Number(fila.pension_mensual_max_soles_ref),
        requisitos: lista(fila.requisitos),
        salidas: lista(fila.salidas_laborales),
      });
    }
  });

  it('la evidencia y el presupuesto vienen del código; los textos, de quien presenta', () => {
    const perfil = { ...ejemplo('P01'), presupuesto: 800 };
    const candidata = evaluarCarrera(catalogo, perfil, catalogo.porId.get('C27'));
    const [ruta] = armarRutas(catalogo, [candidata], [textos('C27')], perfil);
    expect(ruta.evidencia.interesesCoinciden).toEqual(['programar']);
    expect(ruta.evidencia.nivel).toBe('con evidencia');
    expect(ruta.presupuesto).toBe('algunas opciones'); // C27 cuesta de 0 a 900 y el presupuesto es 800
  });

  it('mantiene el orden en que se presentan y el "ojo" lo arma el código y los textos de la IA solo pasan si son válidos', () => {
    const perfil = ejemplo('P01');
    const cs = ['C03', 'C01', 'C27'].map((id) => evaluarCarrera(catalogo, perfil, catalogo.porId.get(id)));
    const rutas = armarRutas(catalogo, cs, ['C27', 'C03', 'C01'].map(textos), perfil);
    expect(rutas.map((r) => r.id)).toEqual(['C27', 'C03', 'C01']);
    expect(Object.keys(rutas[0]).sort()).toEqual(
      ['catalogo', 'cumplePreferencia', 'evidencia', 'id', 'ojo', 'origen', 'porque', 'porqueHoja', 'preguntasParaCasa', 'presupuesto', 'siguientePaso'].sort(),
    );
  });
});

describe('diferenciasConCatalogo: la comprobación puede fallar', () => {
  const perfil = ejemplo('P03');
  const hacer = () => {
    const c = evaluarCarrera(catalogo, perfil, catalogo.porId.get('C26'));
    return armarRutas(catalogo, [c], [textos('C26')], perfil)[0];
  };

  it('no encuentra diferencias en una ruta intacta', () => {
    expect(diferenciasConCatalogo(hacer(), catalogo)).toEqual([]);
  });

  it('detecta un costo alterado a propósito', () => {
    const ruta = hacer();
    ruta.catalogo.costoMax += 1;
    expect(diferenciasConCatalogo(ruta, catalogo)).toEqual([expect.stringMatching(/costoMax/)]);
  });

  it('detecta una duración, una salida laboral o un requisito cambiados', () => {
    const a = hacer();
    a.catalogo.duracionAnios = 2;
    expect(diferenciasConCatalogo(a, catalogo).join()).toMatch(/duracionAnios/);
    const b = hacer();
    b.catalogo.salidas = [...b.catalogo.salidas, 'Sueldo de S/ 8000'];
    expect(diferenciasConCatalogo(b, catalogo).join()).toMatch(/salidas/);
    const c = hacer();
    c.catalogo.requisitos = [];
    expect(diferenciasConCatalogo(c, catalogo).join()).toMatch(/requisitos/);
  });

  it('detecta un ID que no existe en el catálogo', () => {
    const ruta = hacer();
    ruta.id = 'C99';
    expect(diferenciasConCatalogo(ruta, catalogo).join()).toMatch(/C99/);
  });
});
