// Sistema visual "amanecer": paleta, variables, contraste WCAG AA, tamaños táctiles y movimiento. Lee los estilos reales, sin navegador.
import { describe, expect, it } from 'vitest';
import { APP, BASE, TOKENS, VARIABLES, VARIABLES_IMPRESION, appResuelto, contraste, resolver } from './ayudas-css.js';

const color = (nombre, vars = VARIABLES) => resolver(`var(${nombre})`, vars);

describe('paleta y variables', () => {
  it('la paleta es la acordada', () => {
    const paleta = { '--noche': '#0f2a3d', '--azul-medio': '#1f4e6b', '--horizonte': '#f2b84b', '--ambar': '#fbe3b0', '--crema-fondo': '#fff8ec', '--tinta': '#14202b', '--coral': '#e8714a' };
    for (const [n, v] of Object.entries(paleta)) expect(VARIABLES[n]?.toLowerCase(), n).toBe(v);
  });
  it('el fondo es crema, el texto es la tinta y el coral solo llega al botón principal', () => {
    expect(color('--fondo')).toBe('#fff8ec');
    expect(color('--texto').toLowerCase()).toBe('#14202b');
    expect(color('--accion').toLowerCase()).toBe('#e8714a');
    for (const f of [APP, BASE]) expect(f).not.toContain('var(--coral)'); // el coral se usa solo por la variable --accion
    const reglasConAccion = APP.split('\n').filter((l) => l.includes('var(--accion)'));
    expect(reglasConAccion.length).toBeGreaterThan(0);
    for (const l of reglasConAccion) expect(l, 'el coral va solo en botones').toMatch(/^\.boton/);
  });
  it('app.css y base.css no tienen colores sueltos: todo sale de una variable', () => {
    for (const [nombre, css] of [['app.css', APP], ['base.css', BASE]]) {
      expect(css, nombre).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(css, nombre).not.toMatch(/\brgba?\(|\bhsla?\(/);
    }
  });
  it('toda variable que se usa está definida (en pantalla y en impresión)', () => {
    const usadas = new Set([...(APP + BASE + TOKENS).matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]));
    const LOCALES = new Set(['--a', '--d', '--s', '--x', '--y', '--t']); // --x, --y, --t: posición y duración de cada estrella de la carga // las pone el marcado en línea (ángulo y distancia del confeti, tamaño de Lucero)
    for (const u of usadas) if (!LOCALES.has(u)) expect(VARIABLES[u], `falta ${u}`).toBeTruthy();
    expect(resolver(APP + BASE, { ...VARIABLES, '--a': '0deg', '--d': '0px', '--x': '0%', '--y': '0%', '--t': '1s', '--s': '8px' })).not.toContain('NO_EXISTE');
  });
  it('las variables cubren colores, radios, sombras, espaciado y tamaños de texto', () => {
    for (const n of ['--radio', '--radio-chico', '--radio-pildora', '--sombra-1', '--sombra-2', '--espacio-1', '--espacio-3', '--espacio-5', '--texto-sm', '--texto-base', '--texto-xl', '--toque', '--toque-boton']) expect(VARIABLES[n], n).toBeTruthy();
  });
  it('las fuentes siguen siendo Figtree y Fraunces (sin CDN ni imágenes externas)', () => {
    expect(TOKENS).toMatch(/--fuente-texto:\s*'Figtree'/);
    expect(TOKENS).toMatch(/--fuente-acento:\s*'Fraunces'/);
    for (const f of [APP, BASE, TOKENS]) expect(f).not.toMatch(/https?:\/\/|@import/);
  });
});

describe('contraste WCAG AA de los pares principales (texto normal 4,5:1; componentes y texto grande 3:1)', () => {
  const textos = [
    ['texto', 'fondo'], ['texto', 'superficie'], ['texto', 'superficie-2'], ['texto', 'crema'],
    ['texto-suave', 'fondo'], ['texto-suave', 'superficie'], ['texto-suave', 'superficie-2'],
    ['acento-texto', 'fondo'], ['acento-texto', 'superficie'], ['acento-texto', 'superficie-2'],
    ['sobre-crema', 'crema'], ['sobre-primario', 'primario'], ['sobre-acento', 'acento'],
    ['sobre-accion', 'accion'], // el texto del botón coral
  ];
  it.each(textos)('%s sobre %s', (t, f) => {
    const c = contraste(color(`--${t}`), color(`--${f}`));
    expect(c, `${t} sobre ${f}: ${c.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  });
  it('la tinta sobre el ámbar de lo elegido (tarjetas y fichas) y sobre la crema de fondo', () => {
    expect(contraste(color('--texto'), color('--ambar'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(color('--texto'), color('--crema-fondo'))).toBeGreaterThanOrEqual(4.5);
  });
  it('sobre el cielo: el texto claro pasa en la parte oscura (donde está el texto) y el dorado pasa como letra grande', () => {
    for (const fondo of ['--noche', '--img', '--azul-medio']) {
      expect(contraste(color('--sobre-cielo'), color(fondo)), `claro sobre ${fondo}`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(color('--dorado'), color(fondo)), `dorado sobre ${fondo}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('el cielo llega al dorado solo al final: la parte oscura cubre donde va el texto', () => {
    const cielo = VARIABLES['--cielo'];
    expect(cielo).toMatch(/var\(--img\) 0, var\(--img\) 360px/); // la zona de Lucero es del color de su imagen
    expect(cielo).toMatch(/var\(--azul-medio\) 560px/);
    expect(cielo.indexOf('--horizonte')).toBeGreaterThan(cielo.indexOf('--azul-medio'));
  });
  it('los bordes de campos y controles tienen 3:1 sobre el fondo y sobre la superficie', () => {
    for (const f of ['--fondo', '--superficie']) expect(contraste(color('--borde'), color(f)), f).toBeGreaterThanOrEqual(3);
  });
  it('el foco (azul medio) se ve sobre el fondo, la superficie y el ámbar; sobre el cielo oscuro se usa el dorado', () => {
    for (const f of ['--fondo', '--superficie', '--ambar']) expect(contraste(color('--foco'), color(f)), f).toBeGreaterThanOrEqual(3);
    expect(contraste(color('--dorado'), color('--noche'))).toBeGreaterThanOrEqual(3);
  });
  it('lo elegido no depende solo del color: el ✓ (marca) va en tinta sobre ámbar', () => {
    expect(contraste(color('--texto'), color('--ambar'))).toBeGreaterThanOrEqual(7);
  });
  it('la hoja para casa en impresión: negro sobre blanco y todos los pares con contraste alto', () => {
    const v = VARIABLES_IMPRESION;
    for (const [t, f] of [['--texto', '--fondo'], ['--texto', '--superficie'], ['--texto-suave', '--fondo'], ['--sobre-crema', '--crema'], ['--sobre-primario', '--primario'], ['--sobre-accion', '--accion'], ['--acento-texto', '--fondo']]) {
      expect(contraste(color(t, v), color(f, v)), `${t} sobre ${f}`).toBeGreaterThanOrEqual(7);
    }
    expect(color('--fondo', v)).toBe('#ffffff');
    expect(v['--cielo']).toBe('none');
  });
});

describe('lo tocable mide al menos 44 × 44 px', () => {
  const css = appResuelto();
  const regla = (sel) => css.split('\n').find((l) => l.startsWith(`${sel} {`));
  const px = (r, prop) => Number(r.match(new RegExp(`(?:^|[{; ])${prop}:\\s*(\\d+)px`))?.[1] ?? 0);
  it.each(['.boton', '.boton.sugerencia', '.boton.voz-leer', '.boton.enlace', '.quitar', '.tarjeta', '.ficha', '.etiqueta', 'input, select, textarea'])('%s', (sel) => {
    const r = regla(sel);
    expect(r, `falta la regla ${sel}`).toBeTruthy();
    expect(px(r, 'min-height'), `${sel} alto`).toBeGreaterThanOrEqual(44);
  });
  it('los botones, fichas y tarjetas tienen también ancho mínimo de 44 px', () => {
    for (const sel of ['.boton', '.quitar', '.tarjeta', '.ficha']) expect(px(regla(sel), 'min-width'), sel).toBeGreaterThanOrEqual(44);
  });
  it('el botón "Empezar" de la portada es grande (48 px o más)', () => {
    expect(px(regla('.boton'), 'min-height')).toBeGreaterThanOrEqual(48);
  });
});

describe('movimiento', () => {
  // Los @keyframes solo DEFINEN; lo que mueve algo es la propiedad animation/transition, y esa va solo dentro de no-preference.
  it('ninguna animación ni transición fuera de prefers-reduced-motion: no-preference (más detalle en tests/mascota.test.jsx)', () => {
    const sinKeyframes = APP.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
    const iNo = sinKeyframes.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(iNo).toBeGreaterThan(0);
    const fuera = sinKeyframes.slice(0, iNo);
    expect(fuera).not.toMatch(/\btransition\b/);
    expect(fuera.split('\n').filter((l) => /\banimation\b/.test(l))).toEqual([]);
    expect(BASE).not.toMatch(/\banimation\b|@keyframes|\btransition\b/);
  });
  it('sigue la regla de scroll sin animación cuando se pide menos movimiento', () => {
    expect(APP).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*html\s*\{\s*scroll-behavior:\s*auto/);
  });
});
