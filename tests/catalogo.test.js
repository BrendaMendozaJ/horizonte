import { describe, expect, it } from 'vitest';
import { CURSOS, cargarCatalogo, etiquetaCanonica, hechosDeCarrera } from '../backend/dominio/catalogo.js';
import { catalogo, leerCsv } from './ayudas.js';

const crudo = leerCsv('data/carreras.csv');
const lista = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);

describe('catálogo (lee data/carreras.csv)', () => {
  it('carga 40 carreras sin IDs repetidos', () => {
    expect(catalogo.carreras).toHaveLength(40);
    expect(new Set(catalogo.carreras.map((c) => c.id)).size).toBe(40);
  });

  it('expone 49 etiquetas de interés distintas, ordenadas', () => {
    expect(catalogo.etiquetas).toHaveLength(49);
    expect(new Set(catalogo.etiquetas).size).toBe(49);
    expect(catalogo.etiquetas).toContain('tecnología');
    expect(catalogo.etiquetas).not.toContain('videojuegos');
  });

  it('cada carrera coincide campo por campo con el CSV (lectura independiente)', () => {
    for (const fila of crudo) {
      const c = catalogo.porId.get(fila.id);
      expect(c, fila.id).toBeDefined();
      expect(c.nombre).toBe(fila.nombre);
      expect(c.tipo).toBe(fila.tipo);
      expect(c.area).toBe(fila.area);
      expect(c.duracionAnios).toBe(Number(fila.duracion_anios));
      expect(c.costoMin).toBe(Number(fila.pension_mensual_min_soles_ref));
      expect(c.costoMax).toBe(Number(fila.pension_mensual_max_soles_ref));
      expect(c.requisitos).toEqual(lista(fila.requisitos));
      expect(c.cursos).toEqual(lista(fila.cursos_relacionados));
      expect(c.intereses).toEqual(lista(fila.intereses_afines));
      expect(c.salidas).toEqual(lista(fila.salidas_laborales));
    }
  });

  it('los cursos del CSV son los 7 cursos conocidos (los mismos que las notas de los perfiles)', () => {
    expect(CURSOS).toHaveLength(7);
    for (const c of catalogo.carreras) for (const curso of c.cursos) expect(CURSOS).toContain(curso);
    const columnas = Object.keys(leerCsv('data/perfiles.csv')[0])
      .filter((k) => k.startsWith('nota_'))
      .map((k) => k.slice(5));
    expect([...columnas].sort()).toEqual([...CURSOS].sort());
  });

  it('todas las carreras tienen datos coherentes', () => {
    for (const c of catalogo.carreras) {
      expect(['Carrera universitaria', 'Programa técnico']).toContain(c.tipo);
      expect(c.duracionAnios).toBeGreaterThan(0);
      expect(c.costoMin).toBeGreaterThanOrEqual(0);
      expect(c.costoMin).toBeLessThanOrEqual(c.costoMax);
      expect(c.requisitos.length).toBeGreaterThan(0);
      expect(c.salidas.length).toBeGreaterThan(0);
      expect(c.intereses.length).toBeGreaterThan(0);
    }
  });

  it('hechosDeCarrera devuelve solo los datos del catálogo, tal como pide el contrato', () => {
    const c = catalogo.porId.get('C03');
    expect(hechosDeCarrera(c)).toEqual({
      nombre: 'Ingeniería de Software',
      tipo: 'Carrera universitaria',
      area: 'Tecnología',
      duracionAnios: 5,
      costoMin: 900,
      costoMax: 2500,
      requisitos: ['Secundaria completa', 'examen de admisión'],
      salidas: ['Desarrollo web o móvil', 'Control de calidad', 'Arquitectura de software'],
    });
  });

  it('etiquetaCanonica acepta mayúsculas y tildes faltantes, y rechaza lo que no es etiqueta', () => {
    expect(etiquetaCanonica(catalogo, 'Tecnología')).toBe('tecnología');
    expect(etiquetaCanonica(catalogo, ' tecnologia ')).toBe('tecnología');
    expect(etiquetaCanonica(catalogo, 'videojuegos')).toBeNull();
    expect(etiquetaCanonica(catalogo, '')).toBeNull();
    expect(etiquetaCanonica(catalogo, 42)).toBeNull();
  });

  it('rechaza un CSV con IDs repetidos o costos incoherentes', () => {
    const base = 'id,nombre,tipo,area,duracion_anios,pension_mensual_min_soles_ref,pension_mensual_max_soles_ref,requisitos,cursos_relacionados,intereses_afines,salidas_laborales\n';
    const fila = (id, min, max) => `${id},X,Programa técnico,Y,3,${min},${max},a,Matemática,tecnología,s\n`;
    expect(() => cargarCatalogo({ texto: base + fila('C01', 0, 5) + fila('C01', 0, 5) })).toThrow(/repetid/i);
    expect(() => cargarCatalogo({ texto: base + fila('C01', 900, 100) })).toThrow(/costo/i);
    expect(() => cargarCatalogo({ texto: base + fila('C01', 'abc', 100) })).toThrow(/C01/);
  });
});
