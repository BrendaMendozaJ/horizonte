// Dónde va Lucero: portada (saludo), espera de rutas (pensando grande), «Está bien no saber todavía» (pensando pequeña), rutas (celebrando una vez).
// Siempre sobre el fondo de su imagen (#0f3043), con los textos que ya existían.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import HojaCasa from '../src/componentes/HojaCasa.jsx';
import ListaRutas from '../src/componentes/ListaRutas.jsx';
import Portada from '../src/componentes/Portada.jsx';
import { ROTULO_REGLAS, TEXTO_CONFIRMAR_VACIO, TEXTO_ESPERA_RUTAS, TEXTO_SIN_COINCIDENCIAS, TEXTO_SIN_DATOS } from '../src/textos.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { VARIABLES, appResuelto, contraste, resolver } from './ayudas-css.js';
import { catalogo, ejemplo } from './ayudas.js';

const nada = () => {};
const sinLink = (h) => h.replace(/<link[^>]*>/g, '');
const css = appResuelto();
const regla = (sel) => css.split('\n').find((l) => l.startsWith(`${sel} {`)) ?? '';
const cuenta = (h, re) => (h.match(re) ?? []).length;
const IMG = '#0f3043';

const confirmar = (perfil, ocupado = false) =>
  sinLink(renderToStaticMarkup(<Confirmacion modo="bedrock" etiquetas={catalogo.etiquetas} perfil={perfil} ocupado={ocupado} error={null} aviso={null} onCambiar={nada} onConfirmar={nada} onCorregir={nada} onReintentar={nada} />));
const lista = (extra = {}) => sinLink(renderToStaticMarkup(<ListaRutas rutas={[]} modo="bedrock" presupuesto={null} onNinguna={nada} onReiniciar={nada} {...extra} />));
const portada = () => sinLink(renderToStaticMarkup(<Portada modo="bedrock" ejemplos={[]} ocupado={false} error={null} onEmpezar={nada} onEjemplo={nada} onReintentar={nada} />));

describe('el color de fondo de la imagen', () => {
  it('es #0f3043 y todas las zonas donde va Lucero son de ese color', () => {
    expect(resolver('var(--img)')).toBe(IMG);
    for (const sel of ['.nosabe, .aviso.nosabe', '.celebra']) expect(regla(sel), sel).toMatch(/background:\s*#0f3043/);
    expect(regla('.espera')).toMatch(/background:\s*linear-gradient\(180deg, #0f3043 0, #0f3043 58%/);
    expect(VARIABLES['--cielo']).toMatch(/^linear-gradient\(180deg, var\(--img\) 0, var\(--img\) 360px/);
  });
  it('el texto blanco se lee sobre ese fondo (y sobre el final de la pantalla de espera)', () => {
    expect(contraste('#ffffff', IMG)).toBeGreaterThanOrEqual(4.5);
    expect(contraste('#ffffff', resolver('var(--espera-fin)'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(resolver('var(--dorado)'), IMG)).toBeGreaterThanOrEqual(4.5); // el rótulo dorado de «Está bien no saber todavía»
  });
});

describe('portada: Lucero saluda sobre la banda azul', () => {
  const h = portada();
  it('saludo, grande, como primer elemento del contenido, con los textos de siempre', () => {
    expect(h).toMatch(/<div class="cielo-contenido"><div class="lucero mascota pose-saludo"[^>]*style="--s:200px"/);
    expect(cuenta(h, /data-pose=/g)).toBe(1);
    expect(h).toContain('Tu camino empieza con una <em>pregunta.</em>');
    expect(h).toContain('aria-label="Empezar"');
  });
  it('la banda de la portada es del color de la imagen justo donde está Lucero (no se ve un círculo)', () => {
    const arriba = Number(resolver('var(--espacio-5)').replace('px', '')); // relleno de arriba del contenido
    const alto = 200 * 1.08; // la imagen y su aura (8 % de margen)
    const finBanda = Number(VARIABLES['--cielo'].match(/var\(--img\) (\d+)px/)[1]);
    expect(arriba + alto).toBeLessThanOrEqual(finBanda);
  });
});

describe('«Estamos armando tus rutas…»: Lucero pensando, grande, con niebla y camino punteado', () => {
  const perfil = { ...ejemplo('P03'), confirmado: true };
  it('mientras espera: pantalla .espera con pose pensando de 200 px, niebla, puntitos, camino punteado y barra', () => {
    const h = confirmar(perfil, true);
    expect(h).toMatch(/<div class="espera"><div class="lucero mascota pose-pensando"[^>]*style="--s:200px"/);
    expect(cuenta(h, /class="niebla n\d"/g)).toBe(3);
    expect(h).toContain('class="puntos"');
    expect(h).toMatch(/<svg[^>]*aria-hidden="true"[^>]*><path class="camino-punteado" d="M4 30/);
    expect(h).toContain('<div class="cinta" aria-hidden="true"></div>');
  });
  it('el texto es el de siempre y sigue siendo un aviso de estado', () => {
    expect(confirmar(perfil, true)).toContain(`<p class="pensando" role="status">${TEXTO_ESPERA_RUTAS}</p>`);
  });
  it('sin espera no aparece nada de esto; el botón sigue desactivado mientras espera', () => {
    const h = confirmar(perfil, false);
    for (const x of ['class="espera"', 'camino-punteado', 'cinta', TEXTO_ESPERA_RUTAS]) expect(h).not.toContain(x);
    expect(confirmar(perfil, true)).toMatch(/<button[^>]*disabled=""[^>]*>Sí, es correcto: ver mis rutas/);
  });
  it('el camino es dorado y punteado (2 12) y su avance (stroke-dashoffset) y el brillo de la barra solo corren con movimiento permitido', () => {
    expect(regla('.camino-punteado')).toMatch(/stroke:\s*#f2b84b/i);
    expect(regla('.camino-punteado')).toMatch(/stroke-dasharray:\s*2 12/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*\.camino-punteado \{ animation: camino 1\.4s linear infinite; \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*\.cinta \{ animation: brilla 1\.8s linear infinite; \}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.camino-punteado, \.cinta \{ animation: none !important/);
  });
});

describe('«Está bien no saber todavía»: Lucero pensando, pequeña, junto al texto', () => {
  it('«Esto entendí» sin ningún interés: pensando de 112 px junto al texto fijo, sin puntitos', () => {
    const h = confirmar({ ...perfilVacio() });
    expect(h).toMatch(new RegExp(`<div class="nosabe"><div class="lucero mascota pose-pensando"[^>]*style="--s:112px".*<p>${TEXTO_CONFIRMAR_VACIO.replace(/[.?]/g, '\\$&')}</p></div>`));
    expect(cuenta(h, /class="niebla n\d"/g)).toBe(2);
    expect(h).not.toContain('puntos');
  });
  it('con intereses ya no está (ni el texto)', () => {
    const h = confirmar({ ...ejemplo('P03'), confirmado: true });
    expect(h).not.toContain('nosabe');
    expect(h).not.toContain(TEXTO_CONFIRMAR_VACIO);
  });
  it('en las rutas: el aviso lleva a Lucero pensando (112 px) con su rótulo y su texto, y no se celebra', () => {
    for (const [extra, texto] of [[{ sinCoincidencias: true }, TEXTO_SIN_COINCIDENCIAS], [{ sinCoincidencias: true, sinDatos: true }, TEXTO_SIN_DATOS]]) {
      const h = lista(extra);
      expect(h).toMatch(/<aside class="aviso nosabe" aria-label="Está bien no saber todavía"><div class="lucero mascota pose-pensando"[^>]*style="--s:112px"/);
      expect(h).toContain(`<p class="rotulo">${ROTULO_REGLAS}</p><p>${texto}</p>`);
      expect(h).not.toContain('pose-celebrando');
      expect(h).not.toContain('confeti');
      expect(h).toContain('<p>No hay un orden de mejor a peor. Son ideas para explorar con calma.</p>');
    }
  });
});

describe('rutas: Lucero celebra al entrar, una sola vez', () => {
  it('con coincidencias: una Lucero celebrando (150 px) con 10 papelitos, sobre su fondo, junto al texto de siempre', () => {
    const h = lista();
    expect(h).toMatch(/<div class="celebra"><div class="lucero mascota pose-celebrando"[^>]*style="--s:150px"/);
    expect(cuenta(h, /data-pose=/g)).toBe(1);
    expect(cuenta(h, /<i style="--a:/g)).toBe(10);
    expect(h).toContain('<p>No hay un orden de mejor a peor. Son ideas para explorar con calma.</p>');
    expect(h).not.toContain('nosabe');
  });
  it('el rebote y el confeti son de un solo disparo (1 iteración) y el confeti se oculta con reducir movimiento', () => {
    const c = css.split('\n').filter((l) => l.includes('pose-celebrando') && l.includes('animation'));
    expect(c.length).toBe(2);
    for (const l of c) expect(l).not.toMatch(/infinite/);
    expect(css).toMatch(/\.confeti \{ display: none; \}/);
  });
});

describe('Lucero no aparece donde no toca', () => {
  it('la hoja para casa no lleva mascota (se imprime en blanco y negro)', () => {
    const h = renderToStaticMarkup(<HojaCasa perfil={{ ...ejemplo('P01'), confirmado: true }} rutas={[]} modo="bedrock" onVolver={nada} />);
    expect(h).not.toMatch(/lucero|avatar|mascota/);
  });
});
