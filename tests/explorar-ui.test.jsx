// «Explorar qué hay»: la vista, la variante «catalogo» de la tarjeta de ruta, las tres entradas y la accesibilidad. Datos de la API real (sin modelo).
import { readFileSync, readdirSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import Explorar, { TODAS, VistaExplorar, rutasDeArea, tiposDe } from '../src/componentes/Explorar.jsx';
import ListaRutas, { TarjetaRuta } from '../src/componentes/ListaRutas.jsx';
import Portada from '../src/componentes/Portada.jsx';
import * as T from '../src/textos.js';
import { APP, VARIABLES, appResuelto, contraste, resolver } from './ayudas-css.js';
import { catalogo, ejemplos, leerCsv } from './ayudas.js';

const nada = () => {};
const filas = leerCsv('data/carreras.csv');
const api = crearApi({ catalogo, ejemplos, modelo: { modo: 'simulado' }, log: () => {} });
let datos;
beforeAll(async () => {
  datos = (await api.catalogo()).cuerpo;
});
const sinLink = (h) => h.replace(/<link[^>]*>/g, '');
const vista = (props = {}) => sinLink(renderToStaticMarkup(<VistaExplorar datos={datos} error={null} area={null} tipo={TODAS} modo="bedrock" onArea={nada} onTipo={nada} onVolver={nada} onReintentar={nada} {...props} />));
const idsEn = (h) => [...h.matchAll(/<article class="tarjeta-ruta[^"]*" aria-labelledby="ruta-(C\d+)"/g)].map((m) => m[1]);
const cuenta = (h, re) => (h.match(re) ?? []).length;

describe('las áreas', () => {
  it('cada área del CSV aparece como botón, con su nombre y la cantidad de rutas (y nada más)', () => {
    const h = vista();
    const esperadas = new Map();
    for (const f of filas) esperadas.set(f.area, (esperadas.get(f.area) ?? 0) + 1);
    expect(cuenta(h, /class="tarjeta area acento-\d"/g)).toBe(esperadas.size);
    for (const [area, n] of esperadas) {
      expect(h, area).toContain(`<span class="area-nombre">${area}</span><span class="area-cantidad">${T.cantidadDeRutas(n)}</span>`);
    }
  });
  it('sin área elegida: todas sin marcar, el aviso fijo y la invitación a elegir; ninguna ruta todavía', () => {
    const h = vista();
    expect(cuenta(h, /class="tarjeta area acento-\d" aria-pressed="false"/g)).toBe(8);
    expect(h).toContain(`<p class="aviso" role="note">Estás mirando el catálogo de Horizonte. No sé nada de ti en esta vista. No hay un orden de mejor a peor.</p>`);
    expect(h).toContain(T.TEXTO_EXPLORAR_ELIGE);
    expect(idsEn(h)).toEqual([]);
  });
  it('el orden es alfabético (el del servidor) y sin ranking', () => {
    const h = vista();
    const nombres = [...h.matchAll(/<span class="area-nombre">([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, 'es')));
  });
  it('la elegida lleva aria-pressed="true" y la marca ✓ (no solo color)', () => {
    const h = vista({ area: 'Salud' });
    expect(h).toMatch(/aria-pressed="true"[^>]*><span aria-hidden="true">✓ <\/span><span class="area-icono" aria-hidden="true">.*<span class="area-texto"><span class="area-nombre">Salud</);
    expect(cuenta(h, /class="tarjeta area acento-\d" aria-pressed="true"/g)).toBe(1);
  });
});

describe('las rutas de cada área', () => {
  it('al elegir un área salen SUS rutas del catálogo, cada una con la tarjeta de ruta', () => {
    for (const area of datos.areas) {
      const ids = idsEn(vista({ area: area.nombre }));
      expect(ids.sort(), area.nombre).toEqual(filas.filter((f) => f.area === area.nombre).map((f) => f.id).sort());
    }
  });
  it('cada ruta del catálogo aparece UNA sola vez en el conjunto de todas las áreas', () => {
    const todas = datos.areas.flatMap((a) => idsEn(vista({ area: a.nombre })));
    expect(todas).toHaveLength(40);
    expect(new Set(todas).size).toBe(40);
    expect([...todas].sort()).toEqual(filas.map((f) => f.id).sort());
  });
  it('dentro de un área, en orden alfabético por nombre', () => {
    const h = vista({ area: 'Tecnología' });
    const nombres = [...h.matchAll(/<h2 id="ruta-C\d+">([^<]+)<\/h2>/g)].map((m) => m[1]);
    expect(nombres).toHaveLength(8);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, 'es')));
  });
  it('el título dice el área', () => {
    expect(vista({ area: 'Salud' })).toContain(`<h2 class="titulo-seccion separado">${T.tituloRutasDeArea('Salud')}</h2>`);
  });
});

describe('filtros por tipo: Todas / Carrera universitaria / Programa técnico', () => {
  it('son exactamente los tipos del catálogo más «Todas» (sin «carrera corta»)', () => {
    expect(tiposDe(datos)).toEqual(['Carrera universitaria', 'Programa técnico']);
    const h = vista();
    const botones = [...h.matchAll(/<button type="button" class="segmento" aria-pressed="(?:true|false)">(?:<span aria-hidden="true">✓ <\/span>)?([^<]+)<\/button>/g)].map((m) => m[1]);
    expect(botones).toEqual(['Todas', 'Carrera universitaria', 'Programa técnico']);
    expect(h.toLowerCase()).not.toContain('carrera corta');
  });
  it('«Todas» está marcada al empezar; el filtro elegido lleva ✓ y aria-pressed', () => {
    expect(vista()).toMatch(/aria-pressed="true"><span aria-hidden="true">✓ <\/span>Todas</);
    expect(vista({ tipo: 'Programa técnico' })).toMatch(/aria-pressed="true"><span aria-hidden="true">✓ <\/span>Programa técnico</);
  });
  it('filtran las rutas del área (mismos datos del CSV)', () => {
    for (const area of datos.areas) {
      for (const tipo of ['Carrera universitaria', 'Programa técnico']) {
        const esperadas = filas.filter((f) => f.area === area.nombre && f.tipo === tipo).map((f) => f.id).sort();
        expect(idsEn(vista({ area: area.nombre, tipo })).sort(), `${area.nombre} / ${tipo}`).toEqual(esperadas);
        expect(rutasDeArea(datos, area.nombre, tipo).map((r) => r.id).sort()).toEqual(esperadas);
      }
    }
  });
  it('si el área no tiene rutas de ese tipo, lo dice (sin tarjetas)', () => {
    const h = vista({ area: 'Industria', tipo: 'Carrera universitaria' });
    expect(h).toContain(T.TEXTO_EXPLORAR_VACIO);
    expect(idsEn(h)).toEqual([]);
  });
});

describe('la tarjeta, variante «catalogo»', () => {
  const h = () => vista({ area: 'Negocios' });
  it('lleva la etiqueta «Para explorar: la elegiste mirando, no por tus respuestas» (y no la de «encaja» ni la de «sabemos poco»)', () => {
    const x = h();
    expect(T.ETIQUETA_EXPLORAR_MIRANDO).toBe('Para explorar: la elegiste mirando, no por tus respuestas');
    expect(cuenta(x, /<p class="etq etq-explorar">Para explorar: la elegiste mirando, no por tus respuestas<\/p>/g)).toBe(8);
    expect(cuenta(x, /class="tarjeta-ruta explorar"/g)).toBe(8);
    expect(x).not.toContain(T.ETIQUETA_ENCAJA);
    expect(x).not.toContain('todavía sabemos poco');
  });
  it('NO muestra «Tú dijiste», «Tus notas», el porqué ni nada de la IA ni «Cómo llego» ni «Ojo»', () => {
    const x = h();
    for (const t of ['Tú dijiste', 'Tus notas', 'Todavía no dijiste', 'Intereses que mencionaste', 'Cómo llego', 'Ojo ·', 'Texto de prueba', 'Reglas de Horizonte', 'No es el tipo de estudio']) expect(x, t).not.toContain(t);
    expect(x).not.toMatch(/class="bloque ia"/);
    expect(x).not.toMatch(/<button[^>]*class="boton principal/);
  });
  it('DEJA INTACTOS el costo (con el aviso de pensión 0) y las salidas laborales (con su aviso de demanda)', () => {
    const x = h();
    expect(cuenta(x, /Costo referencial · no es tarifa oficial/g)).toBe(8);
    expect(cuenta(x, /Salidas laborales · catálogo/g)).toBe(8);
    expect(cuenta(x, /Son posibles salidas\. No dicen cuánta demanda de trabajo hay\./g)).toBe(8);
    expect(cuenta(x, /Requisitos · catálogo/g)).toBe(8);
    const conCero = filas.filter((f) => f.area === 'Negocios' && Number(f.pension_mensual_min_soles_ref) === 0).length;
    expect(conCero).toBeGreaterThan(0);
    expect(cuenta(x, new RegExp(T.TEXTO_PENSION_CERO.replace(/[()./]/g, '\\$&'), 'g'))).toBe(conCero);
  });
  it('muestra los datos del catálogo de cada ruta (nombre, tipo, duración, costo) y ninguna descripción inventada', () => {
    const f = filas.find((x) => x.area === 'Negocios');
    const x = h();
    expect(x).toContain(`>${f.nombre}</h2>`);
    expect(x).toContain(`<span class="dato dato-tipo">${f.tipo}</span>`);
    expect(x).toContain(`${f.duracion_anios} años`);
    expect(x).toContain(`S/ ${f.pension_mensual_min_soles_ref} a S/ ${f.pension_mensual_max_soles_ref} al mes`);
    expect(Object.keys(filas[0]).filter((c) => /descrip|resumen/i.test(c))).toEqual([]);
  });
  it('la tarjeta de siempre (con datos de una persona) no cambió: sigue con «Tú dijiste», notas y porqué', async () => {
    const r = (await crearApi({ catalogo, ejemplos, modelo: (await import('../backend/modelo/simulado.js')).crearModeloSimulado({ catalogo }), log: () => {} }).rutas({ perfil: { ...ejemplos[0].perfil, confirmado: true } })).cuerpo.rutas[0];
    const x = renderToStaticMarkup(<TarjetaRuta ruta={r} modo="bedrock" presupuesto={null} onComoLlego={nada} />);
    for (const t of ['Tú dijiste', 'Tus notas · perfil y catálogo', 'class="bloque ia"', 'Cómo llego']) expect(x, t).toContain(t);
    expect(x).not.toContain('la elegiste mirando');
  });
  it('un «Cómo llego» que se pase no se muestra en esta variante', () => {
    const r = datos.rutas[0];
    expect(renderToStaticMarkup(<TarjetaRuta ruta={r} modo="bedrock" presupuesto={null} onComoLlego={nada} variante="catalogo" />)).not.toContain('Cómo llego');
  });
});

describe('estados: cargando y error honesto', () => {
  it('al entrar (sin datos aún) dice que está cargando y no muestra áreas', () => {
    const h = sinLink(renderToStaticMarkup(<Explorar cargar={() => new Promise(() => {})} modo="bedrock" onVolver={nada} />));
    expect(h).toContain('<p class="pensando" role="status">Cargando el catálogo…</p>');
    expect(h).not.toContain('class="tarjeta area');
    expect(h).toContain(T.TEXTO_EXPLORAR_AVISO); // el aviso fijo ya está
  });
  it('si falla, error honesto con «Intentar de nuevo» (y sin inventar áreas)', () => {
    const h = vista({ datos: null, error: { mensaje: 'No pude conectarme. Revisa tu conexión a internet e inténtalo de nuevo.' } });
    expect(h).toMatch(/<div class="error" role="alert"><p>No pude conectarme/);
    expect(h).toContain('Intentar de nuevo');
    expect(h).not.toContain('class="tarjeta area');
    expect(h).not.toContain('Cargando el catálogo');
  });
});

describe('sin IA y sin guardar nada: el catálogo se pide UNA vez, solo al entrar', () => {
  const src = (f) => readFileSync(f, 'utf8');
  it('solo api.js (la función), App.jsx (se la pasa a la vista) y la vista la usan; ni el inicio ni el controlador', () => {
    const usos = [];
    const recorrer = (dir) => readdirSync(dir, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? recorrer(`${dir}/${e.name}`) : /\.jsx?$/.test(e.name) && /obtenerCatalogo|\/api\/catalogo/.test(src(`${dir}/${e.name}`)) && usos.push(`${dir}/${e.name}`)));
    recorrer('src');
    expect(usos.sort()).toEqual(['src/App.jsx', 'src/api.js']);
    expect(src('src/controlador.js')).not.toMatch(/catalogo/i);
  });
  it('la vista lo pide en un efecto que solo se repite al reintentar (dependencias: cargar e intento) y no guarda nada fuera de la memoria', () => {
    const f = src('src/componentes/Explorar.jsx');
    expect(f).toContain('}, [cargar, intento]);');
    expect(f).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(/);
    expect(src('src/App.jsx')).toContain('<Explorar cargar={obtenerCatalogo}');
  });
  it('/api/inicio sigue sin traer el catálogo de rutas', async () => {
    const r = (await api.inicio()).cuerpo;
    expect(Object.keys(r).sort()).toEqual(['ejemplos', 'etiquetas', 'glosario', 'glosarioPendiente', 'modo']);
  });
  it('todos los textos de la vista vienen de textos.js: la vista no trae frases propias', () => {
    const f = src('src/componentes/Explorar.jsx').replace(/\/\/.*$/gm, '');
    expect(f.match(/>\s*[A-Za-zÁÉÍÓÚÑáéíóúñ¿¡][^<>{}]*</g) ?? []).toEqual([]);
    for (const k of ['BOTON_EXPLORAR_PORTADA', 'ENLACE_EXPLORAR', 'ETIQUETA_LADO_EXPLORAR', 'TEXTO_TU_LUGAR', 'TITULO_EXPLORAR', 'TEXTO_EXPLORAR_AVISO', 'ETIQUETA_EXPLORAR_MIRANDO', 'TEXTO_EXPLORAR_CARGANDO', 'TEXTO_EXPLORAR_ELIGE', 'TEXTO_EXPLORAR_VACIO']) expect(typeof T[k], k).toBe('string');
  });
});

describe('las tres entradas', () => {
  const portada = (props) => sinLink(renderToStaticMarkup(<Portada modo="bedrock" ejemplos={[]} ocupado={false} error={null} onEmpezar={nada} onEjemplo={nada} onReintentar={nada} {...props} />));
  const confirmar = (props) => sinLink(renderToStaticMarkup(<Confirmacion modo="bedrock" etiquetas={catalogo.etiquetas} perfil={perfilVacio()} ocupado={false} error={null} aviso={null} onCambiar={nada} onConfirmar={nada} onCorregir={nada} onReintentar={nada} {...props} />));
  const rutas = (props) => sinLink(renderToStaticMarkup(<ListaRutas rutas={[]} modo="bedrock" presupuesto={null} onNinguna={nada} onReiniciar={nada} {...props} />));

  it('portada: botón secundario «Prefiero mirar primero qué hay», junto a «Empezar»; se desactiva mientras hay una petición', () => {
    expect(portada({ onExplorar: nada })).toMatch(/Empezar<\/button><button type="button" class="boton enlace enlace-cielo">Prefiero mirar primero qué hay<\/button>/);
    expect(portada({ onExplorar: nada, ocupado: true })).toMatch(/<button type="button" class="boton enlace enlace-cielo" disabled="">Prefiero mirar primero qué hay</);
    expect(portada()).not.toContain('Prefiero mirar');
  });
  it('«Esto entendí» vacío: enlace dentro de «Está bien no saber todavía», con el texto de siempre intacto', () => {
    const h = confirmar({ onExplorar: nada });
    expect(h).toMatch(new RegExp(`<div class="nosabe">.*<p>${T.TEXTO_CONFIRMAR_VACIO.replace(/[.?]/g, '\\$&')}</p><button type="button" class="boton enlace">Mirar qué hay en el catálogo</button></div></div>`));
    expect(confirmar()).not.toContain('Mirar qué hay');
    expect(confirmar({ onExplorar: nada, perfil: { ...perfilVacio(), intereses: ['dibujar'] } })).not.toContain('Mirar qué hay'); // con datos ya no es «no sé»
  });
  it('rutas «Está bien no saber todavía» (con y sin datos): enlace dentro del aviso, textos intactos', () => {
    for (const [extra, texto] of [[{ sinCoincidencias: true }, T.TEXTO_SIN_COINCIDENCIAS], [{ sinCoincidencias: true, sinDatos: true }, T.TEXTO_SIN_DATOS]]) {
      const h = rutas({ ...extra, onExplorar: nada });
      expect(h).toContain(`<p class="rotulo">${T.ROTULO_REGLAS}</p><p>${texto}</p><button type="button" class="boton enlace">Mirar qué hay en el catálogo</button>`);
      expect(h).toMatch(/<aside class="aviso nosabe" aria-label="Está bien no saber todavía">.*Mirar qué hay.*<\/aside>/);
    }
    expect(rutas({ onExplorar: nada })).not.toContain('Mirar qué hay'); // sin aviso, sin enlace
    expect(rutas({ sinCoincidencias: true })).not.toContain('Mirar qué hay');
  });
  it('el panel derecho del chat YA NO lleva botón ni enlace de «Explorar» (la entrada está en la barra lateral)', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    const i = app.indexOf('lateral={');
    const lateral = app.slice(i, app.indexOf('<Chat', i));
    expect(lateral).not.toMatch(/<button|onExplorar|BOTON_EXPLORAR/);
    expect(lateral).toContain('<Confirmacion');
    expect(app).toContain("const explorar = () => dispatch({ tipo: 'explorar' });");
    expect(T.BOTON_EXPLORAR_PANEL).toBeUndefined();
  });
  it('la entrada de la barra lateral dispara la acción «explorar» que ya existía; la portada y los avisos conservan las suyas', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    expect(app).toContain('const entradaExplorar = { activo: false, onEntrar: explorar, desactivado: ocupado };');
    expect((app.match(/explorar=\{entradaExplorar\}/g) ?? []).length).toBe(3); // chat, confirmar y rutas
    expect((app.match(/onExplorar=\{explorar\}/g) ?? []).length).toBe(3); // portada, confirmar y rutas
  });
  it('la vista se muestra en un Marco con key={paso}, sin pasos de la conversación, y el Marco recibe «tu lugar» (explorarDesde) para volver', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    expect(app).toMatch(/case 'explorar':\s*return \(\s*<Marco key=\{paso\} modo=\{modo\} titulo=\{TITULO_EXPLORAR\} paso=\{null\} explorar=\{\{ activo: true, lugar: LUGAR_EN_LOS_PASOS\[estado\.explorarDesde\] \?\? null, onSalir: \(\) => dispatch\(\{ tipo: 'salir_explorar' \}\) \}\}>/);
    expect(app).toContain("const LUGAR_EN_LOS_PASOS = { chat: 0, confirmar: 0, rutas: 1 };");
    expect(T.TITULO_EXPLORAR).toBe('Explorar qué hay');
  });
});

describe('accesibilidad', () => {
  const css = appResuelto();
  let h;
  beforeAll(() => {
    h = vista({ area: 'Salud', tipo: 'Programa técnico' });
  });
  const alto = (clases) => {
    const altos = [];
    for (const l of css.split('\n')) {
      const m = l.match(/^((?:\.[\w-]+)+) \{.*?min-height:\s*(\d+)px/);
      if (m && m[1].split('.').filter(Boolean).every((c) => clases.includes(c))) altos.push(Number(m[2]));
    }
    return altos.length ? Math.min(...altos) : 0;
  };
  it('todos los botones de la vista miden 44 px de alto o más', () => {
    const botones = [...h.matchAll(/<button[^>]*class="([^"]*)"/g)].map((m) => m[1].split(' '));
    expect(botones.length).toBeGreaterThan(8);
    for (const clases of botones) expect(alto(clases), clases.join(' ')).toBeGreaterThanOrEqual(44);
  });
  it('los botones de las entradas también (portada, enlace, panel)', () => {
    for (const clases of [['boton', 'secundario', 'ancho'], ['boton', 'enlace'], ['boton', 'secundario', 'ancho', 'entrada-explorar']]) expect(alto(clases), clases.join(' ')).toBeGreaterThanOrEqual(44);
  });
  it('los grupos de botones tienen nombre (aria-labelledby apunta a un título que existe) y el cambio de lista se anuncia (aria-live)', () => {
    for (const id of ['explorar-areas', 'explorar-tipo']) {
      expect(h).toContain(`aria-labelledby="${id}"`);
      expect(h).toContain(`id="${id}"`);
    }
    expect(h).toContain('aria-live="polite"');
    expect(h).toContain('aria-label="Explorar qué hay"');
  });
  it('el estado de cada botón se dice con aria-pressed y con ✓ (no solo con color)', () => {
    expect(cuenta(h, /aria-pressed="true"/g)).toBe(3); // la vista, el área y el tipo elegidos
    expect(cuenta(h, /<span aria-hidden="true">✓ <\/span>/g)).toBe(3);
  });
  it('el foco se ve: no se quita el contorno de ningún botón ni enlace (solo el del título programático)', () => {
    const quitan = APP.split('\n').filter((l) => /outline:\s*none/.test(l));
    expect(quitan).toHaveLength(1);
    expect(quitan[0]).toContain('h1[tabindex="-1"]:focus');
    expect(contraste(resolver('var(--foco)'), resolver('var(--fondo)'))).toBeGreaterThanOrEqual(3);
  });
  it('el enlace dentro del cuadro oscuro es dorado (se lee sobre #0f3043) y mide 44 px', () => {
    expect(css).toMatch(/\.nosabe \.boton\.enlace, \.aviso\.nosabe \.boton\.enlace \{ color: #f2b84b;/);
    expect(contraste(resolver('var(--dorado)'), resolver('var(--img)'))).toBeGreaterThanOrEqual(4.5);
  });
  it('el aviso y las etiquetas se leen (contraste AA)', () => {
    expect(contraste(resolver('var(--texto)'), resolver('var(--superficie-2)'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(resolver('var(--azul-medio)'), resolver('var(--etq-explorar)'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('se ve bien en 360 px (1 columna) y en escritorio (3 columnas)', () => {
  it('las áreas: 1 columna por defecto, 2 desde 600 px y 3 desde 900 px (en 1440 px, 3 columnas)', () => {
    expect(APP).toMatch(/^\.areas \{ display: grid; grid-template-columns: 1fr;/m);
    expect(APP).toMatch(/@media \(min-width: 600px\) \{\s*\.areas \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/);
    const escritorio = APP.slice(APP.indexOf('@media screen and (min-width: 900px)'));
    expect(escritorio.slice(0, escritorio.indexOf('\n}\n'))).toMatch(/\.areas \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \}/);
    expect(escritorio).toMatch(/\.marco \.cuerpo > section\.explorar-vista \{ max-width: none; \}/);
  });
  it('el nombre largo del área se parte en vez de salirse (la tarjeta ya lo hace)', () => {
    expect(css(APP)).toMatch(/\.tarjeta \{[^}]*overflow-wrap:\s*anywhere/);
  });
  it('el tamaño táctil del área (56 px) y el de la ficha (44 px) vienen de las variables', () => {
    expect(VARIABLES['--toque-tarjeta']).toBe('56px');
    expect(VARIABLES['--toque']).toBe('44px');
  });
});
function css(t) {
  return resolver(t);
}
