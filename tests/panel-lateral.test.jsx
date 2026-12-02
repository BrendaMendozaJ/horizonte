// Panel derecho «Esto entendí» del chat en pantallas anchas: ancho, sticky, botón Ocultar/Mostrar, tarjetas compactas y aviso compacto.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Marco from '../src/componentes/Marco.jsx';
import { BOTON_MOSTRAR_PANEL, BOTON_OCULTAR_PANEL } from '../src/textos.js';
import { APP, TOKENS, VARIABLES, appResuelto, resolver } from './ayudas-css.js';

const marco = (lateral) => renderToStaticMarkup(<Marco modo="bedrock" titulo="Cuéntame de ti" paso={0} lateral={lateral}>.</Marco>);
const bloque = (css, desde) => {
  const i = css.indexOf(desde);
  let n = 0;
  for (let j = css.indexOf('{', i); j < css.length; j++) {
    if (css[j] === '{') n++;
    if (css[j] === '}' && --n === 0) return css.slice(i, j + 1);
  }
  return '';
};

describe('botón «Ocultar panel / Mostrar panel»', () => {
  const h = marco(<p>resumen</p>);
  it('con panel: botón con texto, aria-expanded y aria-controls que apunta al panel', () => {
    expect(h).toMatch(/<button type="button" class="alternar-panel" aria-expanded="true" aria-controls="panel-lateral">Ocultar resumen<span aria-hidden="true" class="alternar-flecha">›<\/span><\/button>/);
    expect(h.indexOf('alternar-panel')).toBeLessThan(h.indexOf('</header>')); // en la cabecera, no entre los mensajes
    expect(h).toMatch(/<aside class="der" id="panel-lateral">/);
    expect(BOTON_OCULTAR_PANEL).toBe('Ocultar resumen');
    expect(BOTON_MOSTRAR_PANEL).toBe('Ver lo que entendí');
  });
  it('sin panel (las demás pantallas) no hay botón ni panel', () => {
    const sin = marco(undefined);
    expect(sin).not.toContain('alternar-panel');
    expect(sin).not.toContain('panel-lateral');
    expect(sin).not.toContain('con-lateral');
  });
  it('el estado vive en React (useState) y alterna aria-expanded, el texto, el atributo hidden y la clase sin-panel', () => {
    const f = readFileSync('src/componentes/Marco.jsx', 'utf8');
    expect(f).toMatch(/const \[panelAbierto, setPanelAbierto\] = useState\(true\)/);
    expect(f).toContain('aria-expanded={panelAbierto}');
    expect(f).toContain('onClick={() => setPanelAbierto((v) => !v)}');
    expect(f).toContain('{panelAbierto ? BOTON_OCULTAR_PANEL : BOTON_MOSTRAR_PANEL}');
    expect(f).toContain('hidden={!panelAbierto}');
    expect(f).toContain("panelAbierto ? '' : ' sin-panel'");
  });
  it('solo existe en pantallas de 900 px o más (en el celular: display none) y mide 44 px o más', () => {
    expect(APP).toMatch(/^\.lado, \.der, \.barra-panel \{ display: none; \}/m);
    const escritorio = bloque(APP, '@media screen and (min-width: 900px)');
    expect(escritorio).toMatch(/\.barra-panel \{ display: flex;/);
    const alto = Number(appResuelto().match(/^\.boton \{[^}]*min-height:\s*(\d+)px/m)[1]);
    expect(alto).toBeGreaterThanOrEqual(44);
    expect(resolver('var(--toque)')).toBe('44px');
  });
  it('con el panel oculto, la columna central ocupa el ancho libre', () => {
    const escritorio = bloque(APP, '@media screen and (min-width: 900px)');
    expect(escritorio).toMatch(/\.pantalla\.con-lateral\.sin-panel \{ grid-template-columns: var\(--lado-ancho\) minmax\(0, 1fr\); \}/);
    expect(escritorio).toMatch(/\.der\[hidden\] \{ display: none; \}/);
  });
});

describe('ancho y desplazamiento del panel', () => {
  it('de 900 a 1199 px: 300 px; desde 1200 px: clamp(320px, 27vw, 420px); la columna central usa el resto (minmax(0, 1fr))', () => {
    expect(VARIABLES['--panel-ancho']).toBe('300px');
    expect(VARIABLES['--panel-ancho-grande']).toBe('clamp(320px, 27vw, 420px)');
    const escritorio = bloque(APP, '@media screen and (min-width: 900px)');
    expect(escritorio).toMatch(/\.pantalla\.con-lateral \{ grid-template-columns: var\(--lado-ancho\) minmax\(0, 1fr\) var\(--panel-ancho\); \}/);
    const grande = bloque(APP, '@media screen and (min-width: 1200px)');
    expect(grande).toMatch(/\.pantalla\.con-lateral \{ grid-template-columns: var\(--lado-ancho\) minmax\(0, 1fr\) var\(--panel-ancho-grande\); \}/);
  });
  it('es sticky, de alto de pantalla y con scroll propio y discreto', () => {
    const regla = bloque(APP, '  .der { display: block;');
    expect(regla).toMatch(/position: sticky; top: 0; height: 100vh; overflow-y: auto/);
    expect(regla).toMatch(/scrollbar-width: thin/);
    expect(regla).toMatch(/overscroll-behavior: contain/);
    expect(APP).toContain('.der::-webkit-scrollbar-thumb');
  });
});

describe('tarjetas y aviso dentro del panel', () => {
  const css = appResuelto();
  it('las 12 tarjetas: una columna de 900 a 1199 px y 2 columnas desde 1200 px, compactas pero de 44 px o más', () => {
    expect(bloque(APP, '@media screen and (min-width: 900px)')).toMatch(/\.der \.tarjetas \{ grid-template-columns: 1fr;/);
    expect(bloque(APP, '@media screen and (min-width: 1200px)')).toMatch(/\.der \.tarjetas \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
    const t = css.match(/\.der \.tarjeta \{([^}]*)\}/)[1];
    expect(Number(t.match(/min-height:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
  });
  it('no se toca el marcado de las tarjetas: siguen siendo botones con aria-pressed y la marca «–» del estado mixto', () => {
    const f = readFileSync('src/componentes/Actividades.jsx', 'utf8');
    expect(f).toContain('aria-pressed={estado}');
    expect(f).toContain("mixed: '– '");
  });
  it('«Está bien no saber todavía» en el panel: Lucero a la izquierda del texto (fila), compacta', () => {
    const regla = css.match(/\.der \.nosabe \{([^}]*)\}/)[1];
    expect(regla).toMatch(/flex-direction:\s*row/);
    expect(css).toMatch(/\.der \.nosabe \.lucero \{ width: 80px; height: 80px; \}/);
  });
  it('el panel no lleva sus botones de acción y, en el celular, nada de esto existe', () => {
    expect(APP).toMatch(/\.der \.acciones \{ display: none; \}/);
    expect(TOKENS).not.toMatch(/https?:/);
  });
});
