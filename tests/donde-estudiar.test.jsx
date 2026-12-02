// «Dónde estudiar»: mapa del Perú (SVG en línea), menú accesible, lista por región, estado vacío, privacidad y accesibilidad. Datos de la API real, sin modelo.
import { readFileSync, readdirSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import DondeEstudiar, { SIN_REGION, VistaDondeEstudiar, fechaLegible, nivelDe, universidadesDe } from '../src/componentes/DondeEstudiar.jsx';
import { TODAS, VistaExplorar } from '../src/componentes/Explorar.jsx';
import MapaPeru, { ALTURA_DEL_CALLAO, GEOMETRIA_PERU } from '../src/componentes/MapaPeru.jsx';
import { DEPARTAMENTOS } from '../src/departamentos.js';
import * as T from '../src/textos.js';
import { APP, VARIABLES, appResuelto, contraste, resolver } from './ayudas-css.js';
import { catalogo, ejemplos, leerCsv } from './ayudas.js';

const nada = () => {};
const filas = leerCsv('data/universidades.csv');
const api = crearApi({ catalogo, ejemplos, modelo: { modo: 'simulado' }, log: () => {} });
const css = appResuelto();
let datos;
beforeAll(async () => {
  datos = (await api.universidades()).cuerpo;
});
const sinLink = (h) => h.replace(/<link[^>]*>/g, '');
const vista = (props = {}) => sinLink(renderToStaticMarkup(<VistaDondeEstudiar datos={datos} error={null} region={null} onRegion={nada} onReintentar={nada} {...props} />));
const atributos = (etiqueta) => Object.fromEntries([...etiqueta.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const formas = (h) => [...h.matchAll(/<path [^>]*data-dep="[A-Z]{3}"[^>]*>/g)].map((m) => atributos(m[0]));
const botonesMapa = (h) => formas(h).filter((f) => f.role === 'button');
const callao = (h) => atributos(h.match(/<button type="button" class="boton-callao[^>]*>/)[0]);
const cuantas = (nombre) => filas.filter((u) => u.departamento === nombre).length;
/** Busca en el árbol de elementos (componentes sin hooks). */
const buscar = (n, fn, out = []) => {
  if (Array.isArray(n)) n.forEach((x) => buscar(x, fn, out));
  else if (n && typeof n === 'object') {
    if (fn(n)) out.push(n);
    buscar(n.props?.children, fn, out);
  }
  return out;
};
const enLista = (h) => [...h.matchAll(/<li class="universidad"><h3>([^<]+)<\/h3>/g)].map((m) => m[1].replace(/&quot;/g, '"'));

describe('el mapa del Perú (SVG en línea)', () => {
  it('dibuja las 26 formas con viewBox 0 0 520 762, con la geometría del archivo', () => {
    const h = vista();
    expect(h).toContain('<svg viewBox="0 0 520 762" role="group" aria-label="Mapa del Perú por departamentos">');
    expect(formas(h)).toHaveLength(26);
    expect(formas(h).map((f) => f.d)).toEqual(GEOMETRIA_PERU.deps.map((f) => f.d));
  });
  it('cada región es UN botón con su nombre: 24 formas con tabindex y el Callao con su botón propio (25)', () => {
    const h = vista();
    const b = botonesMapa(h);
    expect(b).toHaveLength(24);
    for (const x of b) expect(x.tabindex).toBe('0');
    const nombres = [...b.map((x) => x['aria-label']), callao(h)['aria-label']];
    expect(nombres).toHaveLength(25);
    for (const d of DEPARTAMENTOS) {
      const n = cuantas(d.nombre);
      expect(nombres, d.nombre).toContain(`${d.nombre}: ${T.cantidadDeUniversidades(n)}`);
    }
  });
  it('Lima viene en dos formas: solo la primera tiene tabindex y nombre; la otra es aria-hidden', () => {
    const lima = formas(vista()).filter((f) => f['data-dep'] === 'LIM');
    expect(lima).toHaveLength(2);
    expect(lima[0]).toMatchObject({ tabindex: '0', role: 'button', 'aria-label': 'Lima: 39 universidades' });
    expect(lima[1]['aria-hidden']).toBe('true');
    expect(lima[1].tabindex).toBeUndefined();
    expect(lima[1]['aria-label']).toBeUndefined();
  });
  it('elegida o señalada, las DOS formas de Lima se resaltan juntas', () => {
    const elegida = formas(vista({ region: 'Lima' }));
    expect(elegida.filter((f) => /\bsel\b/.test(f.class)).map((f) => f['data-dep'])).toEqual(['LIM', 'LIM']);
    expect(elegida.find((f) => f['data-dep'] === 'LIM')['aria-pressed']).toBe('true');
    const señalada = formas(vista({ sobre: 'Lima' }));
    expect(señalada.filter((f) => /\bhov\b/.test(f.class)).map((f) => f['data-dep'])).toEqual(['LIM', 'LIM']);
  });
  it('clic, Enter y Espacio seleccionan; otras teclas no; Espacio no desplaza la página', () => {
    const onRegion = vi.fn();
    const arbol = MapaPeru({ cantidadDe: cuantas, region: null, onRegion, onSobre: nada });
    const cusco = buscar(arbol, (n) => n.type === 'path' && n.props['data-dep'] === 'CUS')[0];
    cusco.props.onClick();
    const evento = (key) => ({ key, preventDefault: vi.fn() });
    const enter = evento('Enter');
    const espacio = evento(' ');
    const otra = evento('a');
    for (const e of [enter, espacio, otra]) cusco.props.onKeyDown(e);
    expect(onRegion.mock.calls).toEqual([['Cusco'], ['Cusco'], ['Cusco']]);
    expect(espacio.preventDefault).toHaveBeenCalled();
    expect(otra.preventDefault).not.toHaveBeenCalled();
  });
  it('hover y foco señalan la región (y dejan de señalarla al salir)', () => {
    const onSobre = vi.fn();
    const arbol = MapaPeru({ cantidadDe: cuantas, region: null, onRegion: nada, onSobre });
    const [lima1, lima2] = buscar(arbol, (n) => n.type === 'path' && n.props['data-dep'] === 'LIM');
    lima1.props.onMouseEnter();
    lima1.props.onFocus();
    lima2.props.onMouseEnter();
    lima1.props.onBlur();
    expect(onSobre.mock.calls).toEqual([['Lima'], ['Lima'], ['Lima'], [null]]);
    expect(lima2.props.onFocus).toBeUndefined();
    expect(vista({ sobre: 'Cusco' })).toContain('<p class="mapa-etiqueta" aria-hidden="true">Cusco · 3 universidades</p>');
  });
  it('el Callao es diminuto: tiene su propio botón de 44 px o más, a su altura, que lo selecciona', () => {
    const h = vista();
    expect(callao(h)).toMatchObject({ 'aria-label': 'Callao: 1 universidad', 'aria-pressed': 'false' });
    expect(callao(vista({ region: 'Callao' }))['aria-pressed']).toBe('true');
    const r = css.match(/\.boton-callao \{ (position[^}]*)\}/)[1]; // la regla de forma (hay otra solo de transición)
    expect(Number(r.match(/min-height:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
    expect(Number(r.match(/min-width:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
    expect(ALTURA_DEL_CALLAO).toBeGreaterThan(60);
    expect(ALTURA_DEL_CALLAO).toBeLessThan(70);
    const onRegion = vi.fn();
    buscar(MapaPeru({ cantidadDe: cuantas, region: null, onRegion, onSobre: nada }), (n) => n.type === 'button')[0].props.onClick();
    expect(onRegion).toHaveBeenCalledWith('Callao');
    const path = formas(h).find((f) => f['data-dep'] === 'CAL');
    expect([path.tabindex, path['aria-hidden']]).toEqual([undefined, 'true']); // sin dos paradas de teclado para lo mismo
  });
  it('color por cantidad en 5 niveles, con los datos reales del CSV (y las filas sin región clara no se cuentan en ninguna)', () => {
    expect([0, 1, 2, 3, 4, 5, 9, 10, 39].map(nivelDe)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
    const h = vista();
    for (const f of formas(h)) {
      const nombre = GEOMETRIA_PERU.deps.find((x) => x.d === f.d).nombre;
      expect(f.class, nombre).toContain(`nivel-${nivelDe(cuantas(nombre))}`);
    }
    const suma = DEPARTAMENTOS.reduce((s, d) => s + universidadesDe(datos, d.nombre).length, 0);
    const sin = universidadesDe(datos, SIN_REGION).length;
    expect([suma, sin, suma + sin, datos.total]).toEqual([103, 2, 105, 105]);
    for (let i = 0; i <= 4; i++) expect(VARIABLES[`--mapa-n${i}`], `nivel ${i}`).toBeTruthy();
    expect(new Set([0, 1, 2, 3, 4].map((i) => VARIABLES[`--mapa-n${i}`])).size).toBe(5);
  });
  it('el número no depende del color: está en el menú, en el nombre de cada botón, en la leyenda y en el panel', () => {
    const h = vista({ region: 'Junín' });
    expect(h).toContain('>Junín (7)</option>');
    expect(h).toContain('<p class="suave">7 universidades</p>');
    for (const t of T.NIVELES_DEL_MAPA) expect(h).toContain(t);
    expect(h).toContain(T.TEXTO_LEYENDA_MAPA);
  });
  it('la elegida se ve en coral con borde blanco (como el prototipo); ese coral no se usa en otra parte', () => {
    expect(css).toMatch(/\.dep\.sel \{[^}]*fill:\s*#e8714a[^}]*stroke:\s*#ffffff/i);
    expect(APP.split('\n').filter((l) => l.includes('var(--coral-mapa)')).map((l) => l.split(' {')[0])).toEqual(['.dep.sel']);
  });
  it('sin librerías de mapas, servicios externos ni geolocalización', () => {
    const f = readFileSync('src/componentes/MapaPeru.jsx', 'utf8') + readFileSync('src/componentes/DondeEstudiar.jsx', 'utf8');
    expect(f.replace(/\/\/.*$/gm, '')).not.toMatch(/geolocation|navigator|<iframe|<img|googleapis|openstreetmap|leaflet|mapbox|d3-|https?:/i);
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((d) => /map|leaflet|d3|geo/i.test(d))).toEqual([]);
  });
  it('transiciones solo de color y opacidad, y solo si no se pide menos movimiento', () => {
    const lineas = APP.split('\n').filter((l) => /\.(dep|boton-callao)\b/.test(l) && l.includes('transition'));
    expect(lineas.length).toBe(2);
    for (const l of lineas) expect(l.match(/transition:\s*([^;]+);/)[1].split(',').map((x) => x.trim().split(' ')[0]).every((p) => ['fill', 'stroke', 'opacity', 'background-color', 'color'].includes(p)), l).toBe(true);
    const i = APP.indexOf('@media (prefers-reduced-motion: no-preference)');
    for (const l of lineas) expect(APP.indexOf(l)).toBeGreaterThan(i);
    expect(APP.slice(0, i)).not.toMatch(/\btransition\b/);
  });
});

describe('el menú «¿Dónde quieres mirar?» (alternativa para teclado y lector de pantalla)', () => {
  it('es un select con etiqueta, con las 25 regiones en orden alfabético y su cantidad, más «sin región clara»', () => {
    const h = vista();
    expect(h).toContain('<label for="region">¿Dónde quieres mirar?</label><select id="region">');
    const opciones = [...h.matchAll(/<option value="([^"]*)"[^>]*>([^<]+)<\/option>/g)];
    expect(opciones).toHaveLength(1 + 25 + 1);
    const nombres = opciones.slice(1, 26).map((m) => m[1]);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, 'es')));
    expect(opciones.find((m) => m[1] === 'Lima')[2]).toBe(`Lima (${filas.filter((f) => f.departamento === 'Lima').length})`);
    expect(opciones.at(-1)[2]).toBe(`${T.ROTULO_SIN_REGION} (2)`);
  });
  it('el menú llama a lo mismo que el mapa (onRegion)', () => {
    const onRegion = vi.fn();
    const arbol = VistaDondeEstudiar({ datos, error: null, region: null, onRegion, onReintentar: nada });
    buscar(arbol, (n) => n.type === 'select')[0].props.onChange({ target: { value: 'Cusco' } });
    buscar(arbol, (n) => n.type === 'button' && n.props.className?.includes('boton-sin-region'))[0].props.onClick();
    buscar(arbol, (n) => n.type === 'select')[0].props.onChange({ target: { value: '' } });
    expect(onRegion.mock.calls).toEqual([['Cusco'], [SIN_REGION], [null]]);
  });
});

describe('la lista de la región', () => {
  const h = () => vista({ region: 'La Libertad' });
  it('muestra, por universidad: nombre, Pública/Privada, provincia, «Licenciada desde» y el enlace a TUNI.pe', () => {
    const x = h();
    const esperadas = datos.universidades.filter((u) => u.departamento === 'La Libertad');
    expect(enLista(x)).toEqual(esperadas.map((u) => u.nombre));
    for (const u of esperadas) {
      expect(x).toContain(`<h3>${u.nombre}</h3><p><span class="dato dato-tipo">${u.gestion}</span></p><p>Provincia: ${u.provincia}</p><p>Licenciada desde: ${fechaLegible(u.fechaLicenciamiento)}</p>`);
    }
  });
  it('el enlace se abre fuera (target _blank, rel noopener noreferrer), lo dice, y para el lector de pantalla incluye el nombre', () => {
    const x = h();
    const enlaces = x.match(/<a [^>]*>/g);
    expect(enlaces).toHaveLength(enLista(x).length);
    for (const a of enlaces) expect(a).toBe('<a class="enlace-tuni" href="https://www.tuni.pe/" target="_blank" rel="noopener noreferrer">');
    expect(x).toContain('<span class="enlace-texto">Ver qué carreras ofrece en TUNI.pe</span>');
    expect(x).toContain('Se abre fuera de Horizonte');
    expect(x).toMatch(/<span class="solo-lector"> \(Universidad [^)]+\)<\/span>/);
  });
  it('NO muestra carreras por universidad (ni nombres de carreras del catálogo)', () => {
    const x = h();
    for (const c of catalogo.carreras) expect(x, c.nombre).not.toContain(c.nombre);
    expect(x).not.toMatch(/<h[1-6][^>]*>Carreras/);
  });
  it('cada universidad de la lista aparece una sola vez en el conjunto de regiones (incluida «sin región clara»)', () => {
    const todas = [...DEPARTAMENTOS.map((d) => d.nombre), SIN_REGION].flatMap((r) => enLista(vista({ region: r })));
    expect(todas).toHaveLength(105);
    expect(new Set(todas).size).toBe(105);
  });
  it('«Sin región clara en la página»: las 2 filas se muestran tal como vienen, sin asignarles departamento', () => {
    const x = vista({ region: SIN_REGION });
    expect(enLista(x)).toEqual(['Universidad Privada de Trujillo', 'Universidad José Carlos Mariátegui de Moquegua']);
    expect(x).toContain('La página dice: «Laredo/Trujillo»');
    expect(x).toContain('La página dice: «Mariscal Nieto/Moquegua»');
    expect(x).toContain(T.TEXTO_SIN_REGION);
    expect(x).not.toContain('Provincia:');
  });
  it('la región elegida lleva aria-pressed="true" (y solo ella)', () => {
    const h = vista({ region: 'Cusco' });
    expect(botonesMapa(h).filter((x) => x['aria-pressed'] === 'true').map((x) => x['data-dep'])).toEqual(['CUS']);
    expect(callao(h)['aria-pressed']).toBe('false');
  });
});

describe('aviso fijo y estados', () => {
  it('el aviso es el pedido por el equipo, tal cual, y está siempre (también cargando y con error)', () => {
    expect(T.AVISO_UNIVERSIDADES).toBe('Lista oficial de universidades licenciadas por la Sunedu al 25/08/2026. Puede haber cambiado: verifica en TUNI.pe antes de decidir. No incluye institutos técnicos.');
    for (const x of [vista(), vista({ datos: null }), vista({ datos: null, error: { mensaje: 'x' } }), vista({ region: 'Lima' })]) expect(x).toContain(`<p class="aviso" role="note">${T.AVISO_UNIVERSIDADES}</p>`);
  });
  it('región sin universidades en la lista: Lucero con un texto amable (con datos de prueba: hoy las 25 tienen alguna)', () => {
    const sinTumbes = { ...datos, universidades: datos.universidades.filter((u) => u.departamento !== 'Tumbes') };
    const x = vista({ datos: sinTumbes, region: 'Tumbes' });
    expect(x).toMatch(/<div class="nosabe vacio-explorar"><div class="lucero mascota pose-pensando"/);
    expect(x).toContain(`<p>${T.TEXTO_REGION_VACIA}</p>`);
    expect(enLista(x)).toEqual([]);
    const tumbes = formas(x).find((f) => f['data-dep'] === 'TUM');
    expect(tumbes).toMatchObject({ 'aria-label': 'Tumbes: 0 universidades' });
    expect(tumbes.class).toContain('nivel-0');
    expect(T.TEXTO_REGION_VACIA).not.toMatch(/\b(error|te equivocaste|no hay nada para ti)\b/i);
  });
  it('cargando y error honesto, sin inventar universidades', () => {
    expect(vista({ datos: null })).toContain(`<p class="pensando" role="status">${T.TEXTO_CARGANDO_UNIVERSIDADES}</p>`);
    const x = vista({ datos: null, error: { mensaje: 'No pude conectarme.' } });
    expect(x).toContain('Intentar de nuevo');
    expect(x).not.toContain('<svg viewBox');
  });
});

describe('las dos vistas de Explorar', () => {
  const explorar = (v) => sinLink(renderToStaticMarkup(<VistaExplorar datos={{ areas: [], rutas: [] }} error={null} area={null} tipo={TODAS} modo="bedrock" onArea={nada} onTipo={nada} onVolver={nada} onReintentar={nada} vista={v} onVista={nada} donde={<p id="donde">DONDE</p>} />));
  it('control segmentado «Por áreas» | «Dónde estudiar», con aria-pressed y ✓; muestra una u otra', () => {
    const a = explorar('areas');
    expect(a).toContain('<div class="segmentado vistas" role="group" aria-label="Vistas de Explorar">');
    expect(a).toMatch(/aria-pressed="true"><span aria-hidden="true">✓ <\/span>Por áreas<\/button><button type="button" class="segmento segmento-vista" aria-pressed="false">Dónde estudiar</);
    expect(a).not.toContain('id="donde"');
    expect(a).toContain('explorar-areas');
    const d = explorar('estudiar');
    expect(d).toContain('id="donde"');
    expect(d).not.toContain('explorar-areas');
    expect(d).toContain(T.BOTON_VOLVER_EXPLORAR);
  });
});

describe('privacidad: elegir una región no sale de la pantalla', () => {
  const fuente = () => readFileSync('src/componentes/DondeEstudiar.jsx', 'utf8').replace(/\/\/.*$/gm, '');
  it('sin almacenamiento, sin tocar la dirección y sin peticiones propias', () => {
    expect(fuente()).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|window\.location|history\.|URLSearchParams|pushState|fetch\(|sendBeacon|enviar|pedir\(/);
  });
  it('la lista se pide en un efecto que NO depende de la región (solo al entrar o al reintentar)', () => {
    expect(fuente()).toContain('}, [cargar, intento]);');
    expect(fuente()).toMatch(/onRegion=\{setRegion\}/); // elegir solo cambia el estado de la pantalla
    expect((fuente().match(/cargar\(\)/g) ?? []).length).toBe(1);
  });
  it('la petición solo la hacen api.js y App.jsx se la pasa a la vista; ni el inicio ni el controlador', () => {
    const usos = [];
    const recorrer = (dir) => readdirSync(dir, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? recorrer(`${dir}/${e.name}`) : /\.jsx?$/.test(e.name) && /obtenerUniversidades|\/api\/universidades/.test(readFileSync(`${dir}/${e.name}`, 'utf8')) && usos.push(`${dir}/${e.name}`)));
    recorrer('src');
    expect(usos.sort()).toEqual(['src/App.jsx', 'src/api.js']);
  });
  it('al renderizar la vista (sin entrar en ella) no se pide nada', () => {
    const cargar = vi.fn(() => new Promise(() => {}));
    renderToStaticMarkup(<DondeEstudiar cargar={cargar} />);
    expect(cargar).not.toHaveBeenCalled(); // la petición es un efecto: no ocurre al dibujar
  });
});

describe('accesibilidad y diseño', () => {
  const h = () => vista({ region: 'Lima' });
  it('los botones y el enlace miden 44 px o más (las formas del mapa tienen el menú como alternativa)', () => {
    expect(css).toMatch(/\.enlace-tuni \{[^}]*min-height:\s*44px/);
    for (const clases of [...h().matchAll(/<button[^>]*class="([^"]*)"/g)].map((m) => m[1])) expect(clases).toMatch(/boton-callao|boton/);
    expect(css).toMatch(/input, select, textarea \{[^}]*min-height:\s*48px/);
  });
  it('el foco se ve: borde blanco en la forma y contorno dorado sobre el mar; no se quita el contorno de ningún control', () => {
    expect(css).toMatch(/\.dep:focus-visible \{[^}]*stroke:\s*#ffffff;\s*stroke-width:\s*3/);
    expect(css).toMatch(/\.mapa-peru :focus-visible \{ outline-color: #f2b84b; \}/i);
    expect(APP.split('\n').filter((l) => /outline:\s*none/.test(l))).toHaveLength(1);
    expect(contraste('#f2b84b', '#0f3043')).toBeGreaterThanOrEqual(3);
  });
  it('los textos sobre el mar se leen', () => {
    for (const t of ['--blanco', '--mapa-claro', '--mapa-mar']) expect(contraste(resolver(`var(${t})`), '#1b4a68'), t).toBeGreaterThanOrEqual(3);
    expect(contraste('#ffffff', '#1b4a68')).toBeGreaterThanOrEqual(4.5);
  });
  it('el grupo del mapa tiene nombre y la lista se anuncia (aria-live)', () => {
    expect(h()).toContain('<div class="donde-lista" aria-live="polite">');
    expect(h()).toContain(`aria-label="${T.ROTULO_MAPA}"`);
  });
  it('en el celular el mapa va arriba y el panel abajo; en escritorio, mapa a la izquierda y panel a la derecha', () => {
    const x = h();
    expect(x.indexOf('class="donde-mapa"')).toBeLessThan(x.indexOf('class="donde-panel"'));
    expect(css).toMatch(/\.donde-columnas \{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);
    expect(resolver(APP)).toMatch(/@media \(min-width: 900px\) \{\s*\.donde-columnas \{ grid-template-columns: minmax\(0, 1\.1fr\) minmax\(0, 1fr\);/);
  });
});
