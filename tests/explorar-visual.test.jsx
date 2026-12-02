// Explorar qué hay, mejora SOLO visual: iconos y acentos por área, control segmentado, estado vacío con Lucero y «Dónde mirar». Sin datos nuevos.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import IconoArea, { AREAS_CON_ICONO, claseDeAcento } from '../src/componentes/IconosArea.jsx';
import { TODAS, VistaExplorar } from '../src/componentes/Explorar.jsx';
import * as T from '../src/textos.js';
import { APP, VARIABLES, appResuelto, contraste, resolver } from './ayudas-css.js';
import { catalogo, ejemplos, leerCsv } from './ayudas.js';

const nada = () => {};
const css = appResuelto();
const api = crearApi({ catalogo, ejemplos, modelo: { modo: 'simulado' }, log: () => {} });
let datos;
beforeAll(async () => {
  datos = (await api.catalogo()).cuerpo;
});
const sinLink = (h) => h.replace(/<link[^>]*>/g, '');
const vista = (props = {}) => sinLink(renderToStaticMarkup(<VistaExplorar datos={datos} error={null} area={null} tipo={TODAS} modo="bedrock" onArea={nada} onTipo={nada} onVolver={nada} onReintentar={nada} {...props} />));
const AREAS = ['Tecnología', 'Negocios', 'Ingeniería', 'Salud', 'Sociales y comunicación', 'Arte y diseño', 'Industria', 'Servicios'];

describe('tarjetas de área: icono, acento de color, nombre e insignia con la cantidad', () => {
  it('las 8 áreas del catálogo tienen su icono y un acento DISTINTO (uno por área)', () => {
    const delCsv = [...new Set(leerCsv('data/carreras.csv').map((f) => f.area))];
    expect(delCsv.sort()).toEqual([...AREAS].sort());
    expect([...AREAS_CON_ICONO].sort()).toEqual([...AREAS].sort());
    const acentos = AREAS.map(claseDeAcento);
    expect(new Set(acentos).size).toBe(8);
    expect(acentos.every((a) => /^acento-[1-8]$/.test(a))).toBe(true);
  });
  it('cada tarjeta lleva su icono (adorno, aria-hidden), el nombre y la insignia de cantidad, tomados del catálogo', () => {
    const h = vista();
    for (const a of datos.areas) {
      const re = new RegExp(`class="tarjeta area ${claseDeAcento(a.nombre)}"[^>]*><span class="area-icono" aria-hidden="true"><svg[\\s\\S]*?</svg></span><span class="area-texto"><span class="area-nombre">${a.nombre}</span><span class="area-cantidad">${T.cantidadDeRutas(a.cantidad)}</span>`);
      expect(h, a.nombre).toMatch(re);
    }
  });
  it('los iconos son dibujos distintos (no el mismo para todas) y no llevan texto', () => {
    const dibujos = AREAS.map((a) => renderToStaticMarkup(<IconoArea area={a} />));
    expect(new Set(dibujos).size).toBe(8);
    for (const d of dibujos) expect(d).not.toMatch(/<text|<title/);
    expect(renderToStaticMarkup(<IconoArea area="Área nueva" />)).toContain('<circle'); // icono neutro si el catálogo suma un área
    expect(claseDeAcento('Área nueva')).toBe('acento-0');
  });
  it('los 8 acentos están definidos en la paleta (variables) y el icono blanco se lee sobre cada uno (4,5:1 o más)', () => {
    for (let i = 0; i <= 8; i++) expect(VARIABLES[`--area-${i}`], `--area-${i}`).toBeTruthy();
    for (let i = 1; i <= 8; i++) expect(contraste('#ffffff', resolver(`var(--area-${i})`)), `--area-${i}`).toBeGreaterThanOrEqual(4.5);
    // La regla EFECTIVA: el icono es hijo aria-hidden del botón, así que debe ganarle a la marca ✓ (`.tarjeta > [aria-hidden]`, fondo oscuro)
    const regla = css.match(/\.tarjeta\.area > \.area-icono \{([^}]*)\}/)[1];
    expect(regla).toMatch(/background:\s*var\(--acento-area/);
    expect(regla).toMatch(/color:\s*#ffffff/);
    expect(regla).toMatch(/border-radius:\s*16px/);
    const especificidad = (sel) => [(sel.match(/\./g) ?? []).length, (sel.match(/>\s*\[/g) ?? []).length];
    expect(especificidad('.tarjeta.area > .area-icono')[0]).toBeGreaterThan(especificidad('.tarjeta > [aria-hidden="true"]')[0]);
    expect(css.indexOf('.tarjeta.area > .area-icono {')).toBeGreaterThan(css.indexOf('.tarjeta > [aria-hidden="true"]'));
  });
  it('ninguno de los acentos es morado ni durazno (se evitan en la identidad): el tono del azul al verde-amarillo-marrón', () => {
    for (let i = 1; i <= 8; i++) {
      const hex = resolver(`var(--area-${i})`);
      const [r, g, b] = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
      expect(!(r > g && b > g), `--area-${i} ${hex} parece morado`).toBe(true); // morado: rojo y azul por encima del verde
      expect(!(r > 220 && g > 150 && b > 120 && b < 200), `--area-${i} ${hex} parece durazno`).toBe(true);
    }
  });
  it('hover claro y foco visible (contorno global de 3 px; no se quita) y la elegida mantiene su acento', () => {
    expect(css).toMatch(/\.tarjeta\.area:hover \{[^}]*border-color:\s*#[0-9a-f]{6}|\.tarjeta\.area:hover \{[^}]*border-color:\s*var\(--acento-area/);
    expect(APP).toContain('.tarjeta.area:hover');
    expect(resolver(readFileSync('src/styles/base.css', 'utf8'))).toMatch(/:focus-visible \{ outline: 3px solid/);
    expect(APP.split('\n').filter((l) => /outline:\s*none/.test(l))).toHaveLength(1); // solo el del título programático
    expect(css).toMatch(/\.tarjeta\.area\[aria-pressed="true"\] \{ border-left-color:/);
  });
  it('sigue midiendo 44 px o más de alto (72 px) y el nombre largo se parte en vez de salirse', () => {
    expect(css).toMatch(/\.tarjeta\.area \{[^}]*min-height:\s*72px/);
    expect(css).toMatch(/\.tarjeta \{[^}]*overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/\.area-texto \{[^}]*min-width:\s*0/);
  });
});

describe('filtro de tipo: control segmentado', () => {
  it('Todas / Carrera universitaria / Programa técnico, un solo grupo con aria-pressed y ✓ (no solo color)', () => {
    const h = vista({ tipo: 'Carrera universitaria' });
    expect(h).toContain('<div class="segmentado" role="group" aria-labelledby="explorar-tipo">');
    const botones = [...h.matchAll(/<button type="button" class="segmento" aria-pressed="(true|false)">(<span aria-hidden="true">✓ <\/span>)?([^<]+)<\/button>/g)];
    expect(botones.map((m) => m[3])).toEqual(['Todas', 'Carrera universitaria', 'Programa técnico']);
    expect(botones.map((m) => m[1])).toEqual(['false', 'true', 'false']);
    expect(botones.map((m) => Boolean(m[2]))).toEqual([false, true, false]);
  });
  it('cada segmento mide 44 px o más (48 × 44) y el elegido se ve (ámbar, borde dorado)', () => {
    const r = css.match(/\.segmento \{([^}]*)\}/)[1];
    expect(Number(r.match(/min-height:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
    expect(Number(r.match(/min-width:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
    expect(css).toMatch(/\.segmento\[aria-pressed="true"\] \{[^}]*background:\s*#fbe3b0[^}]*#f2b84b/i);
    expect(contraste('#14202b', '#fbe3b0')).toBeGreaterThanOrEqual(4.5);
  });
  it('en el celular se apila (una columna) y desde 600 px va en fila, como una sola pieza', () => {
    expect(css).toMatch(/\.segmentado \{[^}]*flex-direction:\s*column/);
    expect(resolver(APP)).toMatch(/@media \(min-width: 600px\) \{[\s\S]*\.segmentado \{ display: inline-flex; flex-direction: row;/);
  });
});

describe('rutas del área: grilla de 2 a 3 columnas con la tarjeta de siempre', () => {
  it('1 columna en el celular, 2 de 600 a 899 px y 3 desde 900 px', () => {
    expect(resolver(APP)).toMatch(/@media \(min-width: 600px\) and \(max-width: 899px\) \{ \.explorar-vista \.rutas \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \} \}/);
    expect(APP).toMatch(/^\.rutas \{ display: grid; gap:/m); // base: una columna
    expect(APP).toMatch(/^ {2}\.rutas \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/m); // escritorio
  });
  it('sigue siendo la tarjeta de ruta (variante «catalogo»)', () => {
    const h = vista({ area: 'Tecnología' });
    expect((h.match(/<article class="tarjeta-ruta explorar"/g) ?? []).length).toBe(8);
    expect(h).toContain('<div class="rutas">');
  });
});

describe('estado vacío amable, con Lucero', () => {
  const h = () => vista({ area: 'Industria', tipo: 'Carrera universitaria' });
  it('un filtro sin rutas (Industria · universitaria) muestra a Lucero pensando junto a un texto breve, sin tarjetas', () => {
    const x = h();
    expect(x).toMatch(/<div class="nosabe vacio-explorar"><div class="lucero mascota pose-pensando"[^>]*style="--s:96px"/);
    expect(x).toContain(`<p>${T.TEXTO_EXPLORAR_VACIO}</p>`);
    expect(x).not.toContain('<article');
  });
  it('el texto es breve y amable: no culpa a la persona y propone qué hacer', () => {
    expect(T.TEXTO_EXPLORAR_VACIO.length).toBeLessThan(120);
    expect(T.TEXTO_EXPLORAR_VACIO).not.toMatch(/\b(te equivocaste|elegiste mal|error|no (?:elegiste|escogiste|hiciste)|tu culpa)\b/i);
    expect(T.TEXTO_EXPLORAR_VACIO).toMatch(/otro tipo|Todas/);
  });
  it('Lucero va sobre su fondo (#0f3043), como en los demás avisos, y el texto se lee', () => {
    expect(css).toMatch(/\.nosabe, \.aviso\.nosabe \{[^}]*background:\s*#0f3043/);
    expect(contraste('#ffffff', '#0f3043')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('banda de título', () => {
  it('la vista usa la cabecera con el amanecer de las demás pantallas (Marco), sin una propia', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    expect(app).toMatch(/case 'explorar':\s*return \(\s*<Marco /);
    const fuente = readFileSync('src/componentes/Explorar.jsx', 'utf8');
    expect(fuente).not.toMatch(/linear-gradient|<header|className="cabecera/);
  });
});

describe('«Dónde mirar»: dos enlaces externos y nada más', () => {
  const h = () => vista();
  it('bloque final con dos enlaces: TUNI.pe y la consulta de universidades licenciadas (Sunedu en gob.pe)', () => {
    const x = h();
    expect(x).toContain(`<h2 class="titulo-seccion" id="explorar-donde-mirar">${T.ROTULO_DONDE_MIRAR}</h2>`);
    expect(T.ROTULO_DONDE_MIRAR).toBe('Dónde mirar');
    expect((x.match(/<a /g) ?? []).length).toBe(2);
    expect(T.ENLACES_DONDE_MIRAR.map((e) => e.texto)).toEqual(['TUNI.pe: programas y universidades licenciadas (Sunedu)', 'Consulta de universidades licenciadas (gob.pe/sunedu)']);
    expect(T.ENLACES_DONDE_MIRAR.map((e) => new URL(e.url).hostname)).toEqual(['www.tuni.pe', 'www.gob.pe']);
    expect(x.indexOf('explorar-donde-mirar')).toBeGreaterThan(x.indexOf('class="tarjeta area'));
  });
  it('cada enlace se abre fuera (target _blank, rel noopener noreferrer) y lo dice con texto visible', () => {
    const x = h();
    for (const e of T.ENLACES_DONDE_MIRAR) {
      expect(x).toContain(`<a href="${e.url}" target="_blank" rel="noopener noreferrer"><span class="enlace-texto">${e.texto}</span><span class="enlace-fuera">Se abre fuera de Horizonte</span></a>`);
    }
    expect(T.TEXTO_SE_ABRE_FUERA).toBe('Se abre fuera de Horizonte');
    for (const e of T.ENLACES_DONDE_MIRAR) expect(e.url).toMatch(/^https:\/\//);
  });
  it('mide 44 px o más y se lee (azul medio sobre blanco)', () => {
    const r = css.match(/\.enlaces-externos a \{([^}]*)\}/)[1];
    expect(Number(r.match(/min-height:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
    expect(contraste('#1f4e6b', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contraste('#43515e', '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });
  it('sin datos propios de universidades ni ciudades, y sin selector de ciudad, mapa ni geolocalización', () => {
    const f = readFileSync('src/componentes/Explorar.jsx', 'utf8') + readFileSync('src/componentes/IconosArea.jsx', 'utf8');
    expect(f).not.toMatch(/geolocation|navigator\.|<select|<datalist|mapa|ciudad|Lima|Arequipa|Cusco|Trujillo|universidad(?:es)? de /i);
    const x = h();
    expect(x).not.toMatch(/<select|<input|<iframe|<canvas|<map/);
    expect(JSON.stringify(T.ENLACES_DONDE_MIRAR)).not.toMatch(/Lima|Arequipa|Cusco|Trujillo|Piura/);
  });
  it('los textos nuevos viven en textos.js', () => {
    for (const k of ['ROTULO_DONDE_MIRAR', 'TEXTO_DONDE_MIRAR', 'TEXTO_SE_ABRE_FUERA', 'TEXTO_EXPLORAR_VACIO']) expect(typeof T[k], k).toBe('string');
    expect(T.TEXTO_DONDE_MIRAR).toMatch(/otras instituciones/);
  });
});
