import { describe, expect, it } from 'vitest';
import { buscarCandidatas, tipoPreferido } from '../backend/dominio/coincidencias.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo, congelarProfundo, ejemplo, ejemplos } from './ayudas.js';

const buscar = (perfil) => buscarCandidatas(catalogo, perfil);
const ids = (r) => r.candidatas.map((x) => x.carrera.id);
const conEvidencia = (r) => r.candidatas.filter((x) => x.evidencia.nivel === 'con evidencia');
const perfilCon = (cambios) => ({ ...perfilVacio(), ...cambios });

describe('coincidencias: lo ya analizado con los perfiles', () => {
  it('P01: 7 carreras empatan con un interés exacto cada una', () => {
    const r = buscar(ejemplo('P01'));
    const exactas = conEvidencia(r);
    expect(exactas).toHaveLength(7);
    expect(exactas.every((x) => x.evidencia.interesesCoinciden.length === 1)).toBe(true);
    expect(new Set(exactas.map((x) => x.carrera.id))).toEqual(new Set(['C01', 'C02', 'C03', 'C04', 'C27', 'C28', 'C30']));
  });

  it('P04 y P08 tienen solo 2 carreras con interés exacto y se completa con "para explorar"', () => {
    for (const id of ['P04', 'P08']) {
      const r = buscar(ejemplo(id));
      expect(conEvidencia(r), id).toHaveLength(2);
      expect(r.candidatas.length, id).toBeGreaterThanOrEqual(3);
      const resto = r.candidatas.filter((x) => x.evidencia.nivel === 'para explorar');
      expect(resto.length, id).toBeGreaterThanOrEqual(1);
      expect(resto.every((x) => x.motivoExplorar !== null), id).toBe(true);
    }
  });

  it('P10 no tiene ninguna carrera con evidencia: ninguna ruta puede ser "con evidencia"', () => {
    const r = buscar(ejemplo('P10'));
    expect(r.evidenciaSuficiente).toBe(false);
    expect(conEvidencia(r)).toHaveLength(0);
    expect(r.candidatas.every((x) => x.evidencia.nivel === 'para explorar')).toBe(true);
  });

  it('P01 a P09 reúnen al menos 3 candidatas y tienen evidencia suficiente', () => {
    for (const e of ejemplos.slice(0, 9)) {
      const r = buscar(e.perfil);
      expect(r.candidatas.length, e.id).toBeGreaterThanOrEqual(3);
      expect(r.candidatas.length, e.id).toBeLessThanOrEqual(8);
      expect(r.evidenciaSuficiente, e.id).toBe(true);
    }
  });
});

describe('coincidencias: reglas de orden y selección', () => {
  it('nunca devuelve más de 8, aunque haya muchas coincidencias', () => {
    const r = buscar(perfilCon({ intereses: ['tecnología', 'investigar', 'ayudar a personas', 'negocios', 'creatividad'] }));
    expect(r.candidatas).toHaveLength(8);
  });

  it('ordena por cantidad de intereses coincidentes y las "con evidencia" van antes', () => {
    for (const e of ejemplos.slice(0, 9)) {
      const r = buscar(e.perfil);
      const cantidades = r.candidatas.map((x) => x.evidencia.interesesCoinciden.length);
      expect(cantidades, e.id).toEqual([...cantidades].sort((a, b) => b - a));
    }
    expect(ids(buscar(ejemplo('P06')))[0]).toBe('C32'); // 3 intereses exactos
    expect(ids(buscar(ejemplo('P04')))[0]).toBe('C40');
  });

  it('con igual cantidad de intereses, primero las que cumplen la preferencia', () => {
    for (const e of ejemplos.slice(0, 9)) {
      const r = buscar(e.perfil);
      const exactas = conEvidencia(r);
      for (let i = 1; i < exactas.length; i++) {
        const a = exactas[i - 1];
        const b = exactas[i];
        if (a.evidencia.interesesCoinciden.length === b.evidencia.interesesCoinciden.length && a.cumplePreferencia !== null) {
          expect(Number(a.cumplePreferencia) >= Number(b.cumplePreferencia), `${e.id} ${a.carrera.id}/${b.carrera.id}`).toBe(true);
        }
      }
    }
    // P06 prefiere programa técnico: los técnicos con 1 interés van antes que los universitarios con 1 interés
    const p06 = ids(buscar(ejemplo('P06')));
    expect(p06.indexOf('C29')).toBeLessThan(p06.indexOf('C08'));
    expect(p06.indexOf('C31')).toBeLessThan(p06.indexOf('C10'));
  });

  it('una nota baja NO excluye: apoya o advierte', () => {
    const p = perfilCon({ intereses: ['números'], notas: { Matemática: 'C' } });
    const r = buscar(p);
    expect(ids(r)).toEqual(expect.arrayContaining(['C17', 'C37']));
    const c17 = r.candidatas.find((x) => x.carrera.id === 'C17');
    expect(c17.evidencia.cursosRelacionados).toEqual([{ curso: 'Matemática', nota: 'C' }]);
  });

  it('un presupuesto bajo NO excluye ni oculta rutas; solo marca el estado', () => {
    const r = buscar(perfilCon({ intereses: ['programar'], presupuesto: 100 }));
    const c03 = r.candidatas.find((x) => x.carrera.id === 'C03'); // cuesta desde 900
    expect(c03).toBeDefined();
    expect(c03.presupuesto).toBe('supera');
    const sinPresupuesto = buscar(perfilCon({ intereses: ['programar'] }));
    expect(sinPresupuesto.candidatas.every((x) => x.presupuesto === null)).toBe(true);
    expect(ids(sinPresupuesto)).toEqual(ids(r)); // el presupuesto no cambia qué aparece ni el orden
  });

  it('los cursos relacionados traen la nota del perfil, o null si no la dio', () => {
    const r = buscar(perfilCon({ intereses: ['programar'], notas: { Matemática: 'AD' } }));
    const c03 = r.candidatas.find((x) => x.carrera.id === 'C03');
    expect(c03.evidencia.cursosRelacionados).toEqual([
      { curso: 'Matemática', nota: 'AD' },
      { curso: 'Inglés', nota: null },
    ]);
    expect(c03.evidencia.interesesCoinciden).toEqual(['programar']);
  });

  it('no expone puntajes ni posiciones: los empates no son un ranking', () => {
    for (const x of buscar(ejemplo('P01')).candidatas) {
      for (const prohibida of ['puntaje', 'posicion', 'ranking', 'afinidad', 'porcentaje', 'score']) {
        expect(x).not.toHaveProperty(prohibida);
      }
    }
  });

  it('es determinista y no modifica el perfil recibido', () => {
    const p = congelarProfundo(structuredClone(ejemplo('P03')));
    expect(ids(buscar(p))).toEqual(ids(buscar(p)));
    expect(buscar(p)).toEqual(buscar(structuredClone(p)));
  });

  it('un perfil vacío no produce evidencia', () => {
    const r = buscar(perfilVacio());
    expect(r.evidenciaSuficiente).toBe(false);
    expect(r.candidatas.every((x) => x.evidencia.nivel === 'para explorar')).toBe(true);
  });
});

describe('preferencia', () => {
  it('reconoce el tipo de institución que menciona el estudiante', () => {
    expect(tipoPreferido('universidad')).toBe('Carrera universitaria');
    expect(tipoPreferido('universidad pública')).toBe('Carrera universitaria');
    expect(tipoPreferido('programa técnico')).toBe('Programa técnico');
    // "corta" por sí sola NO significa programa técnico (decisión del equipo): no se decide por él o ella
    expect(tipoPreferido('Carrera corta para trabajar pronto')).toBeNull();
    expect(tipoPreferido('carrera corta')).toBeNull();
    expect(tipoPreferido('algo corto y técnico')).toBe('Programa técnico');
    expect(tipoPreferido('todavía no sabe')).toBeNull();
    expect(tipoPreferido('estudiar cerca de casa')).toBeNull();
    expect(tipoPreferido(null)).toBeNull();
  });

  it('cumplePreferencia es null si no hay preferencia reconocida, y true/false si la hay', () => {
    const sin = buscar(perfilCon({ intereses: ['programar'] }));
    expect(sin.candidatas.every((x) => x.cumplePreferencia === null)).toBe(true);
    const con = buscar(perfilCon({ intereses: ['programar'], preferencia: 'programa técnico' }));
    expect(con.candidatas.find((x) => x.carrera.id === 'C27').cumplePreferencia).toBe(true);
    expect(con.candidatas.find((x) => x.carrera.id === 'C03').cumplePreferencia).toBe(false);
  });
});
