// Propuesta 3: la transición portada → chat solo ocurre si el navegador la tiene y la persona no pidió «reducir movimiento».
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { conTransicion } from '../src/transicion.js';

const ventana = (reducir) => ({ matchMedia: () => ({ matches: reducir }) });

describe('conTransicion', () => {
  it('sin View Transitions API: hace el cambio directo', () => {
    const cambio = vi.fn();
    conTransicion(cambio, { doc: {}, win: ventana(false) });
    expect(cambio).toHaveBeenCalledOnce();
  });
  it('con la API y sin «reducir movimiento»: el cambio va dentro de startViewTransition', () => {
    const cambio = vi.fn();
    const startViewTransition = vi.fn((f) => f());
    conTransicion(cambio, { doc: { startViewTransition }, win: ventana(false) });
    expect(startViewTransition).toHaveBeenCalledOnce();
    expect(cambio).toHaveBeenCalledOnce();
  });
  it('con «reducir movimiento»: no hay transición, cambio directo', () => {
    const cambio = vi.fn();
    const startViewTransition = vi.fn();
    conTransicion(cambio, { doc: { startViewTransition }, win: ventana(true) });
    expect(startViewTransition).not.toHaveBeenCalled();
    expect(cambio).toHaveBeenCalledOnce();
  });
  it('los nombres de la transición viven dentro de prefers-reduced-motion: no-preference', () => {
    const css = readFileSync('src/styles/app.css', 'utf8');
    const i = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    const fin = css.indexOf('@media (prefers-reduced-motion: reduce)');
    const bloque = css.slice(i, fin);
    expect(bloque).toContain('.cielo-contenido > .lucero, .intro-contenido > .lucero { view-transition-name: lucero; }');
    expect(bloque).toContain('.cielo.portada, .cielo.bienvenida, .cabecera { view-transition-name: cielo; }');
    expect(css.slice(0, i) + css.slice(fin)).not.toMatch(/view-transition-name/);
  });
  it('la portada usa la transición al tocar «Empezar», y la carga explicativa al abrir el chat', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    expect(app).toContain("onEmpezar={() => conTransicion(() => dispatch({ tipo: 'bienvenida' }))}");
    expect(app).toContain("conTransicion(() => dispatch({ tipo: 'intro_fin' }))");
  });
});
