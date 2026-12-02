// Portada y encabezado "amanecer": textos y aria-label intactos, paisaje propio con la paleta, botón grande, sin scroll horizontal.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Marco from '../src/componentes/Marco.jsx';
import Portada from '../src/componentes/Portada.jsx';
import { APP, BASE, VARIABLES, appResuelto, baseResuelto } from './ayudas-css.js';

const nada = () => {};
const ejemplos = [{ id: 'P01', grado: '5.° de secundaria', ciudad: 'Lima', perfil: {} }];
const portada = (modo = 'bedrock') => renderToStaticMarkup(<Portada modo={modo} ejemplos={ejemplos} ocupado={false} error={null} onEmpezar={nada} onEjemplo={nada} onReintentar={nada} />);
const svg = readFileSync('src/assets/horizonte.svg', 'utf8');

describe('la portada conserva todos sus textos y aria-label', () => {
  const h = portada();
  it('titular, entradilla, aviso, botones y perfiles de ejemplo', () => {
    expect(h.replace(/<[^>]+>/g, '')).toContain('Tu camino empieza con una pregunta.');
    expect(h).toContain('Aunque en casa nadie conozca el proceso: explora al menos 3 rutas y entiende por qué aparece cada una.');
    expect(h).toContain('Horizonte te orienta, no decide por ti.');
    expect(h).toContain('No escribas tu nombre, DNI, colegio, teléfono ni dirección.');
    expect(h).toContain('¿Solo quieres ver cómo funciona? Usa un perfil de ejemplo.');
    expect(h).toContain('Usar este perfil de ejemplo');
    expect(h).toContain('Son personas inventadas. No hay datos reales de nadie.');
  });
  it('aria-label "Empezar" y "Antes de empezar" siguen ahí, y el botón principal dice Empezar', () => {
    expect(h).toContain('aria-label="Empezar"');
    expect(h).toContain('aria-label="Antes de empezar"');
    expect(h).toMatch(/<button[^>]*class="boton principal ancho grande"[^>]*>Empezar<\/button>/);
  });
  it('hay un solo h1 y solo UNA palabra va en dorado (la cursiva Fraunces es de todo el titular)', () => {
    expect((h.match(/<h1/g) ?? []).length).toBe(1);
    expect(h).toMatch(/<h1>Tu camino empieza con una <em>pregunta\.<\/em><\/h1>/);
    expect(baseResuelto()).toMatch(/\.cielo h1 \{[^}]*font-family:\s*'Fraunces'[^}]*font-style:\s*italic/);
    expect(baseResuelto()).toMatch(/\.cielo h1 em \{[^}]*color:\s*#f2b84b/i);
  });
  it('el paisaje es decorativo (alt vacío) y es un archivo propio, no una imagen externa', () => {
    expect(h).toMatch(/<img[^>]*class="paisaje"[^>]*alt=""/);
    expect(h).not.toMatch(/<img[^>]*src="https?:/);
  });
  it('el modo de prueba sigue avisando', () => {
    expect(portada('simulado')).toContain('Modo de prueba sin IA');
  });
});

describe('el encabezado de las demás pantallas', () => {
  it('conserva "Horizonte", el título, los pasos y el paisaje decorativo', () => {
    const h = renderToStaticMarkup(<Marco modo="bedrock" titulo="Cuéntame de ti" paso={0}>.</Marco>);
    expect(h).toContain('<strong>Horizonte</strong>');
    expect(h).toContain('Cuéntame de ti');
    expect(h).toContain('aria-label="Pasos"');
    expect(h).toMatch(/<img[^>]*class="paisaje"[^>]*alt=""/);
  });
  it('cabecera y titular usan la fuente de acento cursiva y la palabra destacada va en dorado', () => {
    const css = appResuelto();
    expect(css).toMatch(/\.cabecera h1 \{[^}]*font-family:\s*'Fraunces'[^}]*font-style:\s*italic/);
    expect(css).toMatch(/\.cabecera h1 em \{[^}]*color:\s*#f2b84b/i);
  });
  it('el texto de la cabecera va sobre la parte oscura: su fondo es de noche a azul medio (sin dorado)', () => {
    expect(VARIABLES['--cielo-corto']).toMatch(/--noche/);
    expect(VARIABLES['--cielo-corto']).toMatch(/--azul-medio/);
    expect(VARIABLES['--cielo-corto']).not.toMatch(/--horizonte|--ambar/);
  });
});

describe('el paisaje (SVG propio)', () => {
  const colores = [...svg.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase());
  const paleta = new Set(['#0f2a3d', '#1f4e6b', '#f2b84b', '#fbe3b0', '#fff8ec', '#14202b', '#e8714a', '#173e57']); // la última es un tono intermedio de colina
  it('usa solo colores de la paleta (y el tono intermedio de la colina) y nada externo', () => {
    expect(colores.length).toBeGreaterThan(5);
    for (const c of colores) expect(paleta.has(c), c).toBe(true);
    expect(svg.replace('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:|<image|href=|<script|@import|url\(["']?[^#]/);
  });
  it('tiene tres colinas y un camino que sale de abajo y se bifurca en TRES ramas con su punto', () => {
    expect((svg.match(/<path d="M0 \d+Q[^"]*V340H0Z"/g) ?? []).length).toBe(3);
    expect((svg.match(/stroke-width="10"/g) ?? []).length).toBe(3); // las tres ramas
    expect((svg.match(/<circle cx="\d+" cy="\d+" r="11"/g) ?? []).length).toBe(3); // el punto de cada rama
    expect(svg).toMatch(/stroke-width="30"/); // el tronco
  });
  it('se recorta desde abajo y se estira a lo ancho (viewBox y preserveAspectRatio)', () => {
    expect(svg).toMatch(/viewBox="0 0 1280 340"/);
    expect(svg).toMatch(/preserveAspectRatio="xMidYMax slice"/);
  });
});

describe('sin scroll horizontal a 360 px ni a 1280 px', () => {
  const css = appResuelto() + baseResuelto();
  it('el cielo recorta lo que sobra y el paisaje ocupa el ancho sin pasarse', () => {
    expect(css).toMatch(/\.cielo \{[^}]*overflow:\s*hidden/);
    expect(css).toMatch(/\.paisaje \{[^}]*width:\s*100%/);
  });
  it('el contenido no pasa de 720 px y se centra', () => {
    expect(css).toMatch(/\.cielo-contenido \{[^}]*max-width:\s*720px[^}]*margin:\s*0 auto/);
    expect(css).toMatch(/\.cuerpo \{[^}]*max-width:\s*720px/);
  });
  it('ninguna regla fija un ancho mayor que 360 px fuera de @media (min-width/max-width de contenido son topes, no anchos fijos)', () => {
    const sinMedia = css.replace(/@media[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, '');
    for (const m of sinMedia.matchAll(/(?<![-\w])width:\s*(\d+)px/g)) expect(Number(m[1]), m[0]).toBeLessThanOrEqual(360);
    for (const m of sinMedia.matchAll(/min-width:\s*(\d+)px/g)) expect(Number(m[1]), m[0]).toBeLessThanOrEqual(360);
  });
  it('el texto largo se parte en vez de salirse del cuadro (titular y tarjetas)', () => {
    expect(css).toMatch(/\.cielo h1 \{[^}]*overflow-wrap:\s*break-word/);
    expect(css).toMatch(/\.tarjeta \{[^}]*overflow-wrap:\s*anywhere/);
  });
});

describe('el botón principal de la portada', () => {
  it('es coral y mide 48 px o más (56 px)', () => {
    const css = appResuelto();
    expect(css).toMatch(/\.boton\.principal \{[^}]*background:\s*#e8714a/i);
    const grande = css.match(/\.boton\.grande \{[^}]*min-height:\s*(\d+)px/);
    expect(Number(grande?.[1])).toBeGreaterThanOrEqual(48);
  });
});

// El CSS sin resolver debe seguir usando variables (no se coló un color suelto en estas reglas)
describe('las reglas nuevas usan variables', () => {
  it('app.css y base.css no tienen colores sueltos', () => {
    expect(APP + BASE).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
