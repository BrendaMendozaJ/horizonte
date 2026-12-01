import { describe, expect, it } from 'vitest';
import { perfilDesdeFila } from '../backend/dominio/perfiles.js';
import { validarPerfil } from '../backend/dominio/validacion.js';
import { catalogo, ejemplos, leerCsv } from './ayudas.js';

describe('perfiles de ejemplo (ficticios, de data/perfiles.csv)', () => {
  it('son 10, P01 a P10, y todos pasan la validación del perfil', () => {
    expect(ejemplos.map((e) => e.id)).toEqual(['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10']);
    for (const e of ejemplos) {
      const r = validarPerfil(e.perfil, catalogo);
      expect(r.ok, e.id + ' ' + JSON.stringify(r.errores)).toBe(true);
      expect(e.perfil.confirmado).toBe(false);
    }
  });

  it('separa etiquetas del catálogo de lo que dijo con otras palabras', () => {
    const p01 = ejemplos[0].perfil;
    expect(p01.intereses).toEqual(['tecnología', 'programar']);
    expect(p01.interesesLibres).toEqual(['videojuegos']);
    const p10 = ejemplos[9].perfil;
    expect(p10.intereses).toEqual([]);
    expect(p10.interesesLibres).toEqual(['música', 'videos', 'varias cosas']);
  });

  it('copia notas, presupuesto, preferencia y preocupación del CSV', () => {
    const fila = leerCsv('data/perfiles.csv')[0];
    const p = perfilDesdeFila(fila, catalogo);
    expect(p.notas['Matemática']).toBe('AD');
    expect(Object.keys(p.notas)).toHaveLength(7);
    expect(p.presupuesto).toBe(800);
    expect(p.preferencia).toBe('carrera corta para trabajar pronto');
    expect(p.preocupacion).toBe('que la universidad sea muy cara');
    expect(p.fortalezas).toEqual(['lógica', 'paciencia']);
  });

  it('un presupuesto vacío queda como null', () => {
    const fila = { ...leerCsv('data/perfiles.csv')[0], presupuesto_mensual_soles: '' };
    expect(perfilDesdeFila(fila, catalogo).presupuesto).toBeNull();
  });
});
