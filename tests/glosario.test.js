// El glosario lo escribe y lo revisa una persona del equipo. Un término sin revisar NO se publica.
import { describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { GLOSARIO, TERMINOS_REQUERIDOS, terminosPublicables } from '../backend/dominio/glosario.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { catalogo, ejemplos } from './ayudas.js';

const t = (extra = {}) => ({ termino: 'beca', definicion: 'Ayuda para estudiar.', revisado: false, revisadoPor: null, ...extra });

describe('terminosPublicables', () => {
  it('no publica términos sin revisar', () => {
    expect(terminosPublicables([t()])).toEqual([]);
  });
  it('"revisado: true" sin nombre de quien revisó tampoco se publica', () => {
    expect(terminosPublicables([t({ revisado: true }), t({ revisado: true, revisadoPor: '  ' }), t({ revisado: true, revisadoPor: null })])).toEqual([]);
  });
  it('un término sin definición no se publica aunque esté revisado', () => {
    expect(terminosPublicables([t({ revisado: true, revisadoPor: 'Ana', definicion: '' })])).toEqual([]);
  });
  it('publica solo término, definición y quién revisó', () => {
    const r = terminosPublicables([t({ revisado: true, revisadoPor: 'Ana', secreto: 'x' }), t({ termino: 'pensión' })]);
    expect(r).toEqual([{ termino: 'beca', definicion: 'Ayuda para estudiar.' }]);
  });
});

describe('glosario del repositorio (borrador)', () => {
  it('trae los 7 términos de ESPEC', () => {
    expect(GLOSARIO.map((g) => g.termino).sort()).toEqual([...TERMINOS_REQUERIDOS].sort());
    expect(TERMINOS_REQUERIDOS).toEqual(['carrera universitaria', 'programa técnico', 'pensión', 'examen de admisión', 'evaluación', 'beca', 'malla curricular']);
  });
  it('todo término "revisado" tiene a una persona que lo revisó', () => {
    for (const g of GLOSARIO) if (g.revisado) expect(String(g.revisadoPor ?? '').trim(), g.termino).not.toBe('');
  });
  it('el borrador se entrega SIN revisar: hoy no se publica ningún término', () => {
    expect(GLOSARIO.every((g) => g.revisado === false)).toBe(true);
    expect(terminosPublicables(GLOSARIO)).toEqual([]);
  });
});

describe('la API entrega solo lo revisado', () => {
  const api = (glosario) => crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), glosario, log: () => {} });
  it('con el borrador del repositorio: glosario vacío y se avisa que hay términos pendientes', async () => {
    const r = await api(GLOSARIO).inicio();
    expect(r.cuerpo.glosario).toEqual([]);
    expect(r.cuerpo.glosarioPendiente).toBe(7);
    expect(JSON.stringify(r.cuerpo)).not.toContain(GLOSARIO[0].definicion);
  });
  it('con un término revisado: se publica ese y los demás siguen pendientes', async () => {
    const g = [t({ revisado: true, revisadoPor: 'Ana' }), t({ termino: 'pensión', definicion: 'SIN REVISAR' })];
    const r = await api(g).inicio();
    expect(r.cuerpo.glosario).toEqual([{ termino: 'beca', definicion: 'Ayuda para estudiar.' }]);
    expect(r.cuerpo.glosarioPendiente).toBe(1);
    expect(JSON.stringify(r.cuerpo)).not.toContain('SIN REVISAR');
  });
});
