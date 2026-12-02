// Lucero: una sola imagen (lucero.webp) con las capas y el CSS de la maqueta; marcador si la imagen falta o no carga; movimiento solo CSS.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Mascota, { POSES, alFallarLaImagen, tamanoValido, urlDeLucero } from '../src/componentes/Mascota.jsx';
import { APP, appResuelto } from './ayudas-css.js';

// React 19 antepone un <link rel="preload"> a las imágenes; no es parte de la mascota
const ver = (props) => renderToStaticMarkup(<Mascota {...props} />).replace(/<link[^>]*>/g, '');
const CON = { '../assets/mascota/lucero.webp': '/assets/lucero-abc.webp' };
const cuenta = (h, re) => (h.match(re) ?? []).length;

describe('la imagen de Lucero está en el proyecto', () => {
  it('src/assets/mascota/lucero.webp existe y es una imagen WebP', () => {
    expect(existsSync('src/assets/mascota/lucero.webp')).toBe(true);
    const b = readFileSync('src/assets/mascota/lucero.webp');
    expect(b.subarray(0, 4).toString()).toBe('RIFF');
    expect(b.subarray(8, 12).toString()).toBe('WEBP');
  });
  it('la carpeta no tiene GIF ni otros formatos animados', () => {
    expect(readdirSync('src/assets/mascota').filter((f) => /\.(gif|apng|mp4|webm)$/i.test(f))).toEqual([]);
  });
});

describe('capas de la maqueta, por pose', () => {
  it.each(POSES)('%s: contenedor .lucero con aura, mover e imagen con alt vacío; todo aria-hidden', (pose) => {
    const h = ver({ pose, archivos: CON });
    expect(h).toContain(`class="lucero mascota pose-${pose}"`);
    expect(h).toContain(`data-pose="${pose}"`);
    expect(h).toContain('data-origen="imagen"');
    expect(h).toMatch(/^<div[^>]*aria-hidden="true"/);
    expect(h).toContain('<div class="aura"></div>');
    expect(h).toMatch(/<div class="mover"><img src="\/assets\/lucero-abc\.webp" alt=""/);
    expect(cuenta(h, /<img/g)).toBe(1);
  });
  it('saludo: 4 destellos y nada más', () => {
    const h = ver({ pose: 'saludo', archivos: CON });
    expect(cuenta(h, /class="chispa c\d"/g)).toBe(4);
    for (const x of ['niebla', 'puntos', 'confeti']) expect(h).not.toContain(x);
  });
  it('pensando: niebla (3 capas), puntitos (3) y sin confeti', () => {
    const h = ver({ pose: 'pensando', tamano: 230, archivos: CON });
    expect(cuenta(h, /class="niebla n\d"/g)).toBe(3);
    expect(cuenta(h, /<i><\/i>/g)).toBe(3);
    expect(h).toContain('class="puntos"');
    expect(h).not.toContain('confeti');
  });
  it('pensando pequeña (como la de «Está bien no saber todavía»): 2 capas de niebla y sin puntitos', () => {
    const h = ver({ pose: 'pensando', tamano: 118, archivos: CON });
    expect(cuenta(h, /class="niebla n\d"/g)).toBe(2);
    expect(h).not.toContain('puntos');
  });
  it('celebrando: 3 destellos y 10 papelitos de confeti, cada uno con su ángulo y su distancia', () => {
    const h = ver({ pose: 'celebrando', archivos: CON });
    expect(cuenta(h, /class="chispa c\d"/g)).toBe(3);
    expect(cuenta(h, /<i style="--a:\d+deg;--d:\d+px"><\/i>/g)).toBe(10);
    expect(h).not.toContain('niebla');
  });
  it('el tamaño llega como la variable --s', () => {
    expect(ver({ tamano: 190, archivos: CON })).toContain('style="--s:190px"');
  });
});

describe('si la imagen falta o no carga, el marcador', () => {
  it.each(POSES)('sin archivo (%s): sin <img>, con el marcador visible (círculo dorado y dos ojos)', (pose) => {
    const h = ver({ pose, archivos: {} });
    expect(h).toContain('data-origen="marcador"');
    expect(h).not.toContain('<img');
    expect(h).toContain('class="mascota-marcador"');
    expect(h).toContain('class="mascota-cuerpo"');
    const ojos = cuenta(h, /class="mascota-ojo"/g) + cuenta(h, /class="mascota-trazo" d="M\d+ 47Q/g);
    expect(ojos, 'dos ojos').toBe(2);
    expect(h).not.toMatch(/<text|<title/);
  });
  it('con archivo, el marcador va oculto detrás y se destapa si la imagen falla', () => {
    expect(ver({ archivos: CON })).toContain('class="mascota-marcador oculto"');
    const clases = { remove: vi.fn() };
    const img = { style: {}, parentElement: { querySelector: vi.fn(() => ({ classList: clases })) } };
    alFallarLaImagen({ currentTarget: img });
    expect(img.style.display).toBe('none');
    expect(img.parentElement.querySelector).toHaveBeenCalledWith('.mascota-marcador');
    expect(clases.remove).toHaveBeenCalledWith('oculto');
  });
  it('el manejador del error no rompe aunque falte algo', () => {
    expect(() => alFallarLaImagen(undefined)).not.toThrow();
    expect(() => alFallarLaImagen({ currentTarget: { style: {}, parentElement: null } })).not.toThrow();
  });
  it('la <img> trae ese manejador (onError) conectado', () => {
    const arbol = Mascota({ archivos: CON });
    const buscar = (n) => (n && typeof n === 'object' ? (n.type === 'img' ? [n] : [].concat(n.props?.children ?? []).flatMap(buscar)) : []);
    const [img] = buscar(arbol);
    expect(img.props.onError).toBe(alFallarLaImagen);
  });
  it('la carpeta real funciona tenga o no el archivo', () => {
    const hay = existsSync('src/assets/mascota/lucero.webp');
    for (const pose of POSES) expect(ver({ pose })).toContain(hay ? 'data-origen="imagen"' : 'data-origen="marcador"');
  });
  it('urlDeLucero busca lucero.webp por nombre exacto', () => {
    expect(urlDeLucero(CON)).toBe('/assets/lucero-abc.webp');
    expect(urlDeLucero({})).toBe(null);
    expect(urlDeLucero({ '../assets/mascota/otro-lucero.webp': '/x.webp' })).toBe(null);
    expect(urlDeLucero({ '../assets/mascota/saludo.svg': '/x.svg' })).toBe(null);
  });
});

describe('props', () => {
  it('pose desconocida o ausente: saludo, sin romper', () => {
    for (const pose of ['bailando', null, undefined]) expect(ver({ pose, archivos: {} })).toContain('data-pose="saludo"');
  });
  it('tamano: entre 24 y 320; si no es un número, 96', () => {
    expect(tamanoValido(48)).toBe(48);
    expect(tamanoValido('72')).toBe(72);
    expect(tamanoValido(2)).toBe(24);
    expect(tamanoValido(9999)).toBe(320);
    for (const malo of [undefined, null, NaN, 'grande', -5, 0, {}]) expect(tamanoValido(malo), String(malo)).toBe(96);
  });
  it('si no es decorativa, el contenedor se anuncia con su descripción y no lleva aria-hidden', () => {
    const h = ver({ decorativa: false, descripcion: 'Lucero saluda', archivos: CON });
    expect(h).toMatch(/^<div[^>]*role="img"[^>]*aria-label="Lucero saluda"/);
    expect(h).not.toContain('aria-hidden="true"><div class="aura"');
    expect(h).toContain('alt=""'); // la imagen sigue sin alt: el contenedor ya habla por ella
  });
});

describe('el CSS sigue a la maqueta', () => {
  const maqueta = readFileSync('docs/maqueta-lucero.html', 'utf8');
  const limpio = (t) => t.replace(/\s+/g, '').replace(/;\}/g, '}').replace(/(?<![\d.])0\./g, '.');
  const nombres = [...maqueta.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
  const cuerpo = (css, nombre) => {
    const i = css.indexOf(`@keyframes ${nombre}`);
    const ini = css.indexOf('{', i);
    let n = 0;
    for (let j = ini; j < css.length; j++) {
      if (css[j] === '{') n++;
      if (css[j] === '}' && --n === 0) return css.slice(ini, j + 1);
    }
    return '';
  };
  it('están las 12 animaciones de la maqueta', () => {
    expect(nombres.sort()).toEqual(['asiente', 'brilla', 'camino', 'deriva', 'estalla', 'flota', 'latido', 'punto', 'rebota', 'respira', 'saluda', 'titila']);
  });
  it.each(['asiente', 'brilla', 'camino', 'deriva', 'estalla', 'flota', 'punto', 'rebota', 'respira', 'saluda', 'titila'])('«%s» tiene los mismos fotogramas', (n) => {
    expect(limpio(cuerpo(APP, n)), n).toBe(limpio(cuerpo(maqueta, n)));
  });
  it('«latido» anima el box-shadow del avatar con el anillo dorado', () => {
    expect(cuerpo(APP, 'latido')).toMatch(/from\s*\{\s*box-shadow:[^}]*var\(--dorado\)/);
    expect(cuerpo(APP, 'latido')).toMatch(/to\s*\{\s*box-shadow:[^}]*var\(--latido-fin\)/);
  });
  it('cada animación (duración, curva, repeticiones) es la de la maqueta', () => {
    const usadas = [...maqueta.matchAll(/animation:\s*([a-z]+ [^;}"!]+)/g)].map((m) => limpio(m[1])).filter((x) => !x.startsWith('none'));
    expect(usadas.length).toBeGreaterThanOrEqual(12);
    const app = limpio(APP);
    for (const u of usadas) expect(app, u).toContain(u);
  });
  it('la imagen se funde con una máscara radial y el fondo es el de la imagen (#0f3043)', () => {
    const css = appResuelto();
    expect(css).toMatch(/\.mover img \{[^}]*mask-image:\s*radial-gradient\(closest-side, #14202b 70%, transparent 96%\)/);
    expect(css).toMatch(/\.mover img \{[^}]*-webkit-mask-image/);
    expect(css).toMatch(/\.avatar \{[^}]*background-color:\s*#0f3043/);
    expect(maqueta).toContain('--img:#0f3043');
  });
  it('las capas existen en el CSS: aura, mover, chispa, niebla, puntos, confeti', () => {
    for (const c of ['.aura', '.mover', '.chispa', '.niebla', '.puntos', '.confeti']) expect(APP, c).toContain(`${c} {`);
  });
});

describe('movimiento', () => {
  const css = APP;
  const dentroDeNoPreference = (t) => {
    const out = [];
    const re = /@media \(prefers-reduced-motion: no-preference\)\s*\{/g;
    let m;
    while ((m = re.exec(t))) {
      let n = 0;
      for (let j = m.index + m[0].length - 1; j < t.length; j++) {
        if (t[j] === '{') n++;
        if (t[j] === '}' && --n === 0) { out.push(t.slice(m.index, j + 1)); break; }
      }
    }
    return out.join('\n');
  };
  const sinKeyframes = (t) => t.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
  it('toda animación (propiedad animation) está dentro de prefers-reduced-motion: no-preference: con «reducir movimiento» no se mueve nada', () => {
    const fuera = sinKeyframes(css).replace(dentroDeNoPreference(css), '');
    const sueltas = fuera.split('\n').filter((l) => /\banimation(-name)?\s*:/.test(l) && !/animation:\s*none\s*!important/.test(l));
    expect(sueltas).toEqual([]);
    expect(dentroDeNoPreference(css)).toMatch(/animation:/);
  });
  it('además hay una regla de reduce que apaga todo lo de Lucero y esconde el confeti', () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.lucero \*[^}]*animation:\s*none\s*!important/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.avatar[^}]*animation:\s*none\s*!important/);
    expect(css).toMatch(/\.confeti \{ display: none; \}/);
  });
  it('«celebrando» no tiene animación infinita: el rebote y el confeti corren una sola vez', () => {
    const lineas = css.split('\n').filter((l) => l.includes('pose-celebrando'));
    expect(lineas.length).toBeGreaterThanOrEqual(2);
    for (const l of lineas) {
      expect(l).not.toMatch(/infinite/);
      if (l.includes('animation:')) expect(l).toMatch(/\s1 both|\b1 both/);
    }
    expect(css).toMatch(/\.pose-celebrando \.mover img \{ animation: rebota 0\.95s ease-out 1 both; \}/);
    expect(css).toMatch(/\.pose-celebrando \.confeti i \{ animation: estalla 1\.2s ease-out 1 both;/);
  });
  it('«saludo» y «pensando» sí repiten, y el avatar late mientras Horizonte responde', () => {
    expect(css).toMatch(/\.pose-saludo \.mover img \{ animation: saluda 7s ease-in-out infinite; \}/);
    expect(css).toMatch(/\.pose-pensando \.mover img \{ animation: asiente 5s ease-in-out infinite alternate; \}/);
    expect(css).toMatch(/\.avatar\.late \{ animation: latido 2\.4s ease-in-out infinite alternate; \}/);
  });
  it('solo se animan transform y opacity, salvo tres excepciones de la maqueta: latido (box-shadow), camino (stroke-dashoffset) y brilla (background-position)', () => {
    const EXCEPCIONES = { latido: ['box-shadow'], camino: ['stroke-dashoffset'], brilla: ['background-position'] };
    const nombres = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
    expect(nombres.length).toBe(14); // + cae (estrellas de la carga) y aparece (entrada de la portada)
    for (const n of nombres) {
      const m = css.match(new RegExp(`@keyframes ${n}\\s*\\{((?:[^{}]|\\{[^{}]*\\})*)\\}`));
      const props = new Set([...m[1].matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]));
      const permitidas = new Set(['transform', 'opacity', ...(EXCEPCIONES[n] ?? [])]);
      for (const p of props) expect(permitidas.has(p), `@keyframes ${n} anima ${p}`).toBe(true);
    }
  });
  it('sin librerías ni GIF: package.json no suma ninguna de animación, y src no importa nada fuera de lo que ya había', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((d) => /framer|motion|lottie|gsap|spring|anime|animate|rive|confetti|particles|tween|aos|swiper/i.test(d))).toEqual([]);
    const archivos = [];
    const recorrer = (dir) => readdirSync(dir, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? recorrer(`${dir}/${e.name}`) : archivos.push(`${dir}/${e.name}`)));
    recorrer('src');
    expect(archivos.filter((f) => /\.gif$/i.test(f))).toEqual([]);
    const permitidos = new Set(['react', 'react-dom', 'react-dom/client', 'react-dom/server', '@fontsource/figtree/400.css', '@fontsource/figtree/600.css', '@fontsource/figtree/700.css', '@fontsource/fraunces/500-italic.css', '@fontsource/baloo-2/latin-800.css']); // react-dom: flushSync para la transición portada → chat (misma dependencia de siempre)
    for (const f of archivos.filter((x) => /\.(jsx?|mjs)$/.test(x))) {
      for (const m of readFileSync(f, 'utf8').matchAll(/^import[^'"]*['"]([^'"./][^'"]*)['"]/gm)) expect(permitidos.has(m[1]), `${f} importa ${m[1]}`).toBe(true);
    }
  });
});
