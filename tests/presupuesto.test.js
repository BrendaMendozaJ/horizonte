import { describe, expect, it } from 'vitest';
import { estadoPresupuesto, ofertaPublicaSinPension } from '../backend/dominio/presupuesto.js';
import { catalogo } from './ayudas.js';

const c = (id) => catalogo.porId.get(id);

describe('estado del presupuesto (bordes)', () => {
  // C01: 0 a 2200 · C03: 900 a 2500
  it('máximo = presupuesto → entra', () => {
    expect(estadoPresupuesto(c('C01'), 2200)).toBe('entra');
    expect(estadoPresupuesto(c('C03'), 2500)).toBe('entra');
  });
  it('un sol menos que el máximo → algunas opciones', () => {
    expect(estadoPresupuesto(c('C01'), 2199)).toBe('algunas opciones');
  });
  it('mínimo = presupuesto (con mínimo < máximo) → algunas opciones', () => {
    expect(estadoPresupuesto(c('C03'), 900)).toBe('algunas opciones');
  });
  it('mínimo 0 y presupuesto 0 → algunas opciones (la oferta sin pensión existe)', () => {
    expect(estadoPresupuesto(c('C01'), 0)).toBe('algunas opciones');
  });
  it('mínimo > presupuesto → supera', () => {
    expect(estadoPresupuesto(c('C03'), 899)).toBe('supera');
    expect(estadoPresupuesto(c('C03'), 0)).toBe('supera');
  });
  it('sin presupuesto → null (no se muestra estado)', () => {
    expect(estadoPresupuesto(c('C01'), null)).toBeNull();
    expect(estadoPresupuesto(c('C01'), undefined)).toBeNull();
  });
  it('si mínimo = máximo, solo hay "entra" o "supera"', () => {
    const fija = { costoMin: 500, costoMax: 500 };
    expect(estadoPresupuesto(fija, 500)).toBe('entra');
    expect(estadoPresupuesto(fija, 499)).toBe('supera');
  });
  it('detecta cuándo existe oferta sin pensión (mínimo 0)', () => {
    expect(ofertaPublicaSinPension(c('C01'))).toBe(true);
    expect(ofertaPublicaSinPension(c('C03'))).toBe(false);
  });
});
