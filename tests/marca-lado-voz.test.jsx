// Tarea D: tipografía de marca (Baloo 2), «Explorar» y «tu lugar» en la barra lateral, aviso de voz detrás de ⓘ y etiquetas de procedencia cortas.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ControlVoz from '../src/componentes/ControlVoz.jsx';
import { TarjetaRuta } from '../src/componentes/ListaRutas.jsx';
import Marco from '../src/componentes/Marco.jsx';
import Portada from '../src/componentes/Portada.jsx';
import { AVISO_VOZ, ETIQUETA_INFO_VOZ, ETIQUETA_LADO_EXPLORAR, TEXTO_TU_LUGAR } from '../src/textos.js';
import { APP, BASE, TOKENS, VARIABLES, appResuelto, baseResuelto, contraste, resolver } from './ayudas-css.js';
import { catalogo, ejemplo } from './ayudas.js';
import { crearApi } from '../backend/api/manejadores.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';

const nada = () => {};
const sinLink = (h) => h.replace(/<link[^>]*>/g, '');
const css = appResuelto();
const bloqueEscritorio = () => {
  const i = APP.indexOf('@media screen and (min-width: 900px)');
  let n = 0;
  for (let j = APP.indexOf('{', i); j < APP.length; j++) {
    if (APP[j] === '{') n++;
    if (APP[j] === '}' && --n === 0) return APP.slice(i, j + 1);
  }
  return '';
};
const marco = (props = {}) => sinLink(renderToStaticMarkup(<Marco modo="bedrock" titulo="Cuéntame de ti" paso={0} {...props}>.</Marco>));

describe('1. Título «Horizonte» con Baloo 2', () => {
  it('se instaló @fontsource/baloo-2 y solo se importa latin-800.css (font-display: swap)', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.dependencies['@fontsource/baloo-2']).toBeTruthy();
    const main = readFileSync('src/main.jsx', 'utf8');
    expect([...main.matchAll(/@fontsource\/baloo-2[^'"]*/g)].map((m) => m[0])).toEqual(['@fontsource/baloo-2/latin-800.css']);
    const fuente = readFileSync('node_modules/@fontsource/baloo-2/latin-800.css', 'utf8');
    expect(fuente).toMatch(/font-display:\s*swap/);
    expect(fuente).toMatch(/font-weight:\s*800/);
  });
  it('la fuente vive en UNA sola variable, --fuente-marca, para cambiarla en una línea', () => {
    expect(VARIABLES['--fuente-marca']).toBe('"Baloo 2", system-ui, sans-serif');
    expect((TOKENS.match(/--fuente-marca\s*:/g) ?? []).length).toBe(1);
    expect((TOKENS.match(/Baloo/g) ?? []).length).toBe(1);
  });
  it('se usa SOLO en el título de marca: la barra lateral y la portada (dos usos)', () => {
    const usos = (APP + BASE).split('\n').filter((l) => l.includes('var(--fuente-marca)'));
    expect(usos).toHaveLength(2);
    expect(usos.some((l) => l.includes('.cielo-contenido .marca {'))).toBe(true);
    expect(usos.some((l) => l.includes('.lado .marca-lado {'))).toBe(true);
    for (const l of (APP + BASE).split('\n').filter((x) => /Baloo/.test(x))) expect(l).toBe(''); // ni el nombre de la fuente suelto en app.css/base.css
  });
  it('peso 800, letter-spacing 0, sin mayúsculas forzadas, color crema #FFF8EC; ~28 px en la barra y ~48 px en la portada', () => {
    const lado = css.match(/\.lado \.marca-lado \{([^}]*)\}/)[1];
    const portada = css.match(/\.cielo-contenido \.marca \{([^}]*)\}/)[1];
    for (const r of [lado, portada]) {
      expect(r).toMatch(/font-weight:\s*800/);
      expect(r).toMatch(/letter-spacing:\s*0;/);
      expect(r).toMatch(/color:\s*#fff8ec/i);
      expect(r).not.toMatch(/text-transform/);
    }
    expect(lado).toMatch(/font-size:\s*1\.75rem/); // 28 px
    expect(portada).toMatch(/font-size:\s*3rem/); // 48 px
  });
  it('contraste AA: crema sobre la barra (#0f3043 → #0b2231) y sobre el cielo de la portada', () => {
    for (const f of ['#0f3043', '#0b2231', '#0f2a3d']) expect(contraste('#fff8ec', f), f).toBeGreaterThanOrEqual(4.5);
    expect(resolver('var(--crema-fondo)').toLowerCase()).toBe('#fff8ec');
  });
  it('se escribe «Horizonte» (no en mayúsculas) en la barra lateral y en la portada', () => {
    expect(marco()).toContain('<p class="marca-lado"><strong>Horizonte</strong></p>');
    const p = sinLink(renderToStaticMarkup(<Portada modo="bedrock" ejemplos={[]} ocupado={false} error={null} onEmpezar={nada} onEjemplo={nada} onReintentar={nada} />));
    expect(p).toContain('<p class="marca"><strong>Horizonte</strong></p>');
    expect(marco()).not.toContain('HORIZONTE');
  });
  it('el resto de textos y títulos siguen con sus fuentes: Figtree para el texto y Fraunces cursiva para los titulares', () => {
    expect(VARIABLES['--fuente-texto']).toMatch(/Figtree/);
    expect(VARIABLES['--fuente-acento']).toMatch(/Fraunces/);
    expect(baseResuelto()).toMatch(/\.cielo h1 \{[^}]*font-family:\s*'Fraunces'/);
    expect(css).toMatch(/\.cabecera h1 \{[^}]*font-family:\s*'Fraunces'/);
    expect(baseResuelto()).toMatch(/body \{[^}]*font:[^;]*'Figtree'/); // el cuerpo del texto sigue en Figtree
  });
});

describe('2a. Menos texto: aviso de voz detrás de ⓘ', () => {
  const voz = (props = {}) => renderToStaticMarkup(<ControlVoz microfono="listo" ocupado={false} infoAbierta={false} onMicrofono={nada} onAlternarInfo={nada} {...props} />);
  it('el aviso ya no es un párrafo a la vista: está plegado (hidden) hasta que se pulsa ⓘ', () => {
    const h = voz();
    expect(h).toContain('<p id="aviso-voz" class="suave" hidden="">');
    expect(voz({ infoAbierta: true })).toContain('<p id="aviso-voz" class="suave">');
  });
  it('el botón ⓘ tiene aria-label, aria-expanded y aria-controls que apunta al aviso', () => {
    expect(voz()).toMatch(/<button type="button" class="boton secundario boton-info" aria-label="Información sobre el uso de tu voz" aria-expanded="false" aria-controls="aviso-voz">/);
    expect(voz({ infoAbierta: true })).toContain('aria-expanded="true"');
    expect(ETIQUETA_INFO_VOZ).toBe('Información sobre el uso de tu voz');
    expect(voz()).toMatch(/<svg[^>]*aria-hidden="true"/); // el dibujo es adorno; el nombre lo da el aria-label
  });
  it('mide 44 px o más (48 × 48) y va junto al micrófono', () => {
    expect(css).toMatch(/\.boton-info \{[^}]*width:\s*48px/);
    const alto = Number(css.match(/^\.boton \{[^}]*min-height:\s*(\d+)px/m)[1]);
    expect(alto).toBeGreaterThanOrEqual(44);
    expect(voz()).toMatch(/Responder con tu voz<\/button><button type="button" class="boton secundario boton-info"/);
  });
  it('el texto del aviso NO se borró ni cambió: AVISO_VOZ completo, tal cual', () => {
    expect(AVISO_VOZ).toBe('Tu voz se convierte en texto con un servicio externo (Sol) y Horizonte no la guarda. Revisa el texto antes de enviarlo. No digas tu nombre ni datos personales. Si prefieres, escribe.');
    expect(voz()).toContain(AVISO_VOZ);
    expect(voz({ infoAbierta: true })).toContain(AVISO_VOZ);
  });
  it('el micrófono sigue igual (estados y textos)', () => {
    expect(voz()).toContain('🎤 Responder con tu voz');
    expect(voz({ microfono: 'grabando' })).toContain('⏹ Terminar de hablar');
    expect(voz({ microfono: 'grabando' })).toContain('aria-pressed="true"');
    expect(voz({ microfono: 'transcribiendo' })).toMatch(/disabled=""[^>]*>Escribiendo lo que dijiste…/);
    expect(voz({ ocupado: true })).toMatch(/<button[^>]*disabled=""/);
  });
});

describe('2c. Etiquetas de procedencia de las tarjetas: cortas, pero distinguen perfil, catálogo e IA', () => {
  const api = crearApi({ catalogo, ejemplos: [], modelo: crearModeloSimulado({ catalogo }), log: () => {} });
  const tarjeta = async (origen) => {
    const r = (await api.rutas({ perfil: { ...ejemplo('P01'), confirmado: true } })).cuerpo.rutas[0];
    return sinLink(renderToStaticMarkup(<TarjetaRuta ruta={{ ...r, origen: { porque: origen }, ojo: ['aviso'] }} modo="bedrock" presupuesto={null} onComoLlego={nada} />));
  };
  it('perfil / catálogo / reglas / IA: cada etiqueta dice de dónde viene', async () => {
    const h = await tarjeta('plantilla');
    for (const t of ['Tú dijiste · perfil', 'Tus notas · perfil y catálogo', 'Requisitos · catálogo', 'Salidas laborales · catálogo', 'Costo referencial · no es tarifa oficial', 'Reglas de Horizonte', 'Ojo · Reglas de Horizonte']) expect(h, t).toContain(t);
    expect(await tarjeta('ia')).toContain('Interpretación de la IA');
  });
  it('ya no están las etiquetas largas en la tarjeta', async () => {
    const h = await tarjeta('plantilla');
    for (const t of ['de tu perfil', 'del catálogo', 'Tus notas relacionadas', '(no es de la IA)']) expect(h, t).not.toContain(t);
  });
});

describe('3. «Explorar» en la barra lateral', () => {
  it('sin la prop «explorar» (cómo llego, en casa, ayuda…) no hay grupo Explorar', () => {
    expect(marco()).not.toContain('lado-explorar');
    const app = readFileSync('src/App.jsx', 'utf8');
    expect((app.match(/explorar=\{/g) ?? []).length).toBe(4); // chat, confirmar, rutas y la propia vista
  });
  it('grupo aparte DEBAJO de los 4 pasos, con brújula, texto «Explorar» y sin aria-current cuando no está activo', () => {
    const h = marco({ explorar: { activo: false, onEntrar: nada } });
    expect(h).toMatch(/<\/ol><div class="lado-explorar"><button type="button" class="lado-item"><svg[^>]*aria-hidden="true"[^>]*><circle[^>]*><\/circle><path[^>]*><\/path><\/svg><span>Explorar<\/span><\/button><\/div>/);
    expect(h.indexOf('class="lado-explorar"')).toBeGreaterThan(h.indexOf('aria-label="Pasos"'));
    expect(ETIQUETA_LADO_EXPLORAR).toBe('Explorar');
    expect(h).not.toContain('aria-current="page"');
  });
  it('estando en Explorar: el elemento queda resaltado (aria-current="page") y ningún paso se marca como actual', () => {
    const h = marco({ paso: null, explorar: { activo: true, lugar: 0, onSalir: nada } });
    expect(h).toContain('<button type="button" class="lado-item" aria-current="page">');
    expect(h).not.toContain('aria-current="step"');
  });
  it('el paso de origen aparece como «tu lugar», es un botón con nombre claro que sale de Explorar', () => {
    const h = marco({ paso: null, explorar: { activo: true, lugar: 1, onSalir: nada } });
    expect(h).toContain('<li class="lugar"><button type="button" class="paso-lugar" aria-label="Rutas (tu lugar): volver"><span>Rutas</span><small class="tu-lugar">tu lugar</small></button></li>');
    expect(TEXTO_TU_LUGAR).toBe('tu lugar');
    expect((h.match(/class="paso-lugar"/g) ?? []).length).toBe(1);
  });
  it('desde la portada (sin paso de origen) no hay «tu lugar»; y los pasos se muestran igual', () => {
    const h = marco({ paso: null, explorar: { activo: true, lugar: null, onSalir: nada } });
    expect(h).not.toContain('paso-lugar');
    expect(h).toContain('aria-label="Pasos"');
  });
  it('se desactiva mientras hay una petición en curso', () => {
    expect(marco({ explorar: { activo: false, onEntrar: nada, desactivado: true } })).toMatch(/<button type="button" class="lado-item" disabled="">/);
  });
  it('en pantallas de menos de 900 px no cambia nada: los pasos del contenido siguen, y el grupo solo existe en escritorio', () => {
    expect(APP).toMatch(/^\.lado, \.der, \.barra-panel \{ display: none; \}/m);
    const base = APP.slice(0, APP.indexOf('@media screen and (min-width: 900px)'));
    for (const sel of ['.lado-explorar', '.lado-item', '.paso-lugar', '.tu-lugar']) expect(base, sel).not.toContain(sel);
    const esc = bloqueEscritorio();
    for (const sel of ['.lado-explorar {', '.lado-item {', '.paso-lugar {']) expect(esc, sel).toContain(sel);
    const celular = marco({ paso: 0, explorar: { activo: false, onEntrar: nada } });
    expect((celular.match(/<ol class="pasos"/g) ?? []).length).toBe(2); // el de la barra y el de siempre dentro del contenido
    expect(marco({ paso: null, explorar: { activo: true, lugar: 0, onSalir: nada } }).match(/<ol class="pasos"/g)).toHaveLength(1); // explorando, dentro del contenido no hay pasos (como antes)
  });
  it('los elementos tocables miden 44 px o más y el foco se ve sobre la barra oscura (dorado)', () => {
    const esc = resolver(bloqueEscritorio());
    for (const sel of ['.lado-item', '.paso-lugar']) {
      const r = esc.match(new RegExp(`\\${sel} \\{([^}]*)\\}`))[1];
      expect(Number(r.match(/min-height:\\s*(\\d+)px/)?.[1] ?? 48), sel).toBeGreaterThanOrEqual(44);
    }
    expect(esc).toMatch(/\.lado-item \{[^}]*min-height:\s*48px/);
    expect(esc).toMatch(/\.paso-lugar \{[^}]*min-height:\s*48px/);
    expect(esc).toMatch(/\.lado :focus-visible \{ outline-color: #f2b84b; \}/i);
    expect(contraste('#f2b84b', '#0f3043')).toBeGreaterThanOrEqual(3);
  });
  it('separado de los pasos por una línea fina; el elemento activo resaltado como los pasos', () => {
    const esc = resolver(bloqueEscritorio());
    expect(esc).toMatch(/\.lado-explorar \{[^}]*border-top:\s*1px solid/);
    expect(esc).toMatch(/\.lado-item\[aria-current\] \{[^}]*background:/);
  });
  it('el contraste del texto de la barra (claro sobre #0f3043 / #0b2231) pasa AA', () => {
    for (const f of ['#0f3043', '#0b2231']) {
      expect(contraste('#b7c8d6', f)).toBeGreaterThanOrEqual(4.5);
      expect(contraste('#ffffff', f)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
