// Tarjetas de actividades, tarjetas de ruta y hoja para casa con el sistema visual "amanecer".
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import Chat from '../src/componentes/Chat.jsx';
import ComoLlego from '../src/componentes/ComoLlego.jsx';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import HojaCasa from '../src/componentes/HojaCasa.jsx';
import ListaRutas, { TarjetaRuta } from '../src/componentes/ListaRutas.jsx';
import Portada from '../src/componentes/Portada.jsx';
import Riesgo from '../src/componentes/Riesgo.jsx';
import Actividades from '../src/componentes/Actividades.jsx';
import { ETIQUETA_ENCAJA } from '../src/textos.js';
import { TARJETAS } from '../src/tarjetas.js';
import { VARIABLES, VARIABLES_IMPRESION, APP, appResuelto, contraste, resolver } from './ayudas-css.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
const nada = () => {};
const perfil = { ...ejemplo('P01'), confirmado: true };
let rutas;
beforeAll(async () => {
  rutas = (await api.rutas({ perfil })).cuerpo.rutas;
});
const css = appResuelto();
const regla = (sel) => css.split('\n').find((l) => l.startsWith(`${sel} {`)) ?? '';
const actividades = (elegidas) => renderToStaticMarkup(<Actividades tarjetas={TARJETAS} elegidas={elegidas} todas={catalogo.etiquetas} verTodas={false} onAlternarTarjeta={nada} onAlternarEtiqueta={nada} onVerTodas={nada} />);

describe('las 12 tarjetas de actividades', () => {
  it('la elegida lleva borde dorado, fondo ámbar Y la marca ✓ (no solo color); la no elegida no tiene marca', () => {
    const r = regla('.tarjeta[aria-pressed="true"]');
    expect(r).toMatch(/border-color:\s*#f2b84b/i);
    expect(r).toMatch(/background:\s*#fbe3b0/i);
    const h = actividades(TARJETAS[0].etiquetas);
    expect(h).toMatch(/aria-pressed="true"[^>]*><span aria-hidden="true">✓ <\/span>/);
    expect((h.match(/✓/g) ?? []).length).toBe(1); // solo la elegida
    expect((h.match(/aria-pressed="false"/g) ?? []).length).toBe(11);
  });
  it('la marca ✓ es un círculo oscuro con letra clara (se ve por la forma y pasa el contraste)', () => {
    const r = regla('.tarjeta > [aria-hidden="true"], .ficha > [aria-hidden="true"]');
    expect(r).toMatch(/background:\s*#0f2a3d/i);
    expect(r).toMatch(/color:\s*#fbe3b0/i);
    expect(contraste(resolver('var(--ambar)'), resolver('var(--noche)'))).toBeGreaterThanOrEqual(4.5);
  });
  it('si solo está una parte de sus etiquetas, se ve distinta: borde de rayas y marca –', () => {
    expect(regla('.tarjeta[aria-pressed="mixed"]')).toMatch(/border-style:\s*dashed/);
    const h = actividades([TARJETAS[0].etiquetas[0]]);
    expect(h).toMatch(/aria-pressed="mixed"[^>]*><span aria-hidden="true">– <\/span>/);
  });
  it('mismo trato para las fichas de "Ver todas las etiquetas"', () => {
    const r = regla('.ficha[aria-pressed="true"]');
    expect(r).toMatch(/border-color:\s*#f2b84b/i);
    expect(r).toMatch(/background:\s*#fbe3b0/i);
  });
  it('tinta sobre ámbar (lo elegido) con contraste de sobra', () => {
    expect(contraste(resolver('var(--texto)'), resolver('var(--ambar)'))).toBeGreaterThanOrEqual(7);
  });
  it('siguen siendo 12 y tocables (≥ 44 × 44 px)', () => {
    expect(TARJETAS).toHaveLength(12);
    const r = regla('.tarjeta');
    expect(Number(r.match(/min-height:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
    expect(Number(r.match(/min-width:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
  });
});

describe('tarjetas de ruta: tipo, duración y "Para explorar" bien diferenciados', () => {
  const ver = (r) => renderToStaticMarkup(<TarjetaRuta ruta={r} modo="bedrock" presupuesto={null} onComoLlego={nada} />);
  const explorar = (r) => ({ ...r, evidencia: { ...r.evidencia, nivel: 'para explorar' } });
  const conEvidencia = (r) => ({ ...r, evidencia: { ...r.evidencia, nivel: 'con evidencia' } });

  it('el tipo y la duración van cada uno en su pastilla, con su texto (el separador se lee para lectores de pantalla)', () => {
    const r = rutas[0];
    const h = ver(conEvidencia(r));
    expect(h).toContain(`<span class="dato dato-tipo">${r.catalogo.tipo}</span>`);
    expect(h).toContain(`<span class="dato dato-duracion">${r.catalogo.duracionAnios} años</span>`);
    expect(h).toContain('<span class="solo-lector"> · </span>');
  });
  it('el tipo es una pastilla llena y la duración una pastilla con borde (se distinguen sin depender del color)', () => {
    expect(regla('.dato-tipo')).toMatch(/background:\s*#1f4e6b/i);
    expect(regla('.dato-duracion')).toMatch(/border:\s*2px solid #1f4e6b/i);
    expect(contraste(resolver('var(--sobre-acento)'), resolver('var(--acento)'))).toBeGreaterThanOrEqual(4.5);
  });
  it('las que COINCIDEN con intereses: borde dorado sólido de 3 px, sombra dorada y la etiqueta «Encaja con lo que dijiste»', () => {
    const r = rutas[0];
    expect(r.evidencia.interesesCoinciden.length).toBeGreaterThan(0); // dato real de la app: P01 sí coincide
    const h = ver(r);
    expect(h).toMatch(/<article class="tarjeta-ruta encaja"[^>]*><p class="etq etq-encaja">Encaja con lo que dijiste<\/p><h2/);
    expect(h).not.toContain('Para explorar');
    expect(ETIQUETA_ENCAJA).toBe('Encaja con lo que dijiste');
    expect(regla('.tarjeta-ruta.encaja')).toMatch(/border:\s*3px solid #f2b84b/i);
    expect(regla('.tarjeta-ruta.encaja')).toMatch(/box-shadow:/);
  });
  it('las «para explorar» (sin intereses en común): borde punteado de 2,5 px, fondo suave y la etiqueta que ya existía', () => {
    const h = ver(explorar(rutas[0]));
    expect(h).toMatch(/<article class="tarjeta-ruta explorar"[^>]*><p class="etq etq-explorar">Para explorar: todavía sabemos poco<\/p><h2/);
    expect(h).not.toContain('Encaja con lo que dijiste');
    expect(regla('.tarjeta-ruta.explorar')).toMatch(/border:\s*2\.5px dashed #7c9bb0/i);
    expect(regla('.tarjeta-ruta.explorar')).toMatch(/background:\s*linear-gradient\(180deg, #eef3f7, #f7f3ea\)/i);
  });
  it('el dato que decide es el que ya trae la ruta (evidencia.nivel): ninguna ruta lleva las dos etiquetas ni ninguna', () => {
    for (const r of [rutas[0], explorar(rutas[0]), conEvidencia(rutas[1])]) {
      const h = ver(r);
      expect(Number(h.includes('etq-encaja')) + Number(h.includes('etq-explorar')), r.id).toBe(1);
    }
    const n = rutas.filter((r) => r.evidencia.nivel !== 'para explorar').length;
    const h = renderToStaticMarkup(<ListaRutas rutas={rutas} modo="bedrock" presupuesto={null} onNinguna={nada} onReiniciar={nada} />);
    expect((h.match(/etq-encaja/g) ?? []).length).toBe(n);
  });
  it('las etiquetas se leen: texto sobre fondo con contraste AA, y no dependen solo del borde', () => {
    expect(contraste(resolver('var(--texto)'), resolver('var(--dorado)'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(resolver('var(--azul-medio)'), resolver('var(--etq-explorar)'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(resolver('var(--texto)'), resolver('var(--explorar-1)'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(resolver('var(--texto)'), resolver('var(--explorar-2)'))).toBeGreaterThanOrEqual(4.5);
    expect(contraste(resolver('var(--texto-suave)'), resolver('var(--explorar-2)'))).toBeGreaterThanOrEqual(4.5);
  });
  it('la tarjeta de ruta ya no comparte clase con la tarjeta de actividad (antes se pisaban los estilos)', () => {
    expect(ver(rutas[0])).not.toMatch(/class="tarjeta"/);
    expect(actividades([])).not.toContain('tarjeta-ruta');
  });
  it('sigue habiendo ≥ 3 tarjetas, el botón "Cómo llego" y los textos de siempre', () => {
    const h = renderToStaticMarkup(<ListaRutas rutas={rutas} modo="bedrock" presupuesto={null} onNinguna={nada} onReiniciar={nada} onComoLlego={nada} onHoja={nada} />);
    expect((h.match(/<article/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(h).toContain('Cómo llego');
    expect(h).toContain('Es una guía para conversar, no una decisión.');
    expect(h).toContain('Salidas laborales · del catálogo');
  });
});

describe('hoja para casa: legible al imprimir', () => {
  let h;
  beforeAll(() => {
    h = renderToStaticMarkup(<HojaCasa perfil={perfil} rutas={rutas} modo="bedrock" onVolver={nada} />);
  });
  const impresion = css.slice(css.indexOf('@media print'));
  const impreso = resolver(APP.slice(APP.indexOf('@media print')), VARIABLES_IMPRESION);
  it('conserva su contenido y su aria-label', () => {
    expect(h).toContain('aria-label="Hoja para conversar en casa"');
    expect(h).toContain('Tres preguntas para conversar en casa');
    expect(h).toContain('Lo que piensa mi familia');
  });
  it('en pantalla es blanca con texto oscuro; al imprimir: fondo blanco y negro sobre blanco, sin sombra ni borde', () => {
    expect(resolver('var(--superficie)', VARIABLES).toLowerCase()).toBe('#ffffff');
    expect(resolver('var(--fondo)', VARIABLES_IMPRESION)).toBe('#ffffff');
    expect(impreso).toMatch(/\.hoja \{[^}]*background:\s*#ffffff/);
    expect(impreso).toMatch(/\.hoja \{[^}]*color:\s*#111111/);
    expect(impreso).toMatch(/\.hoja \{[^}]*border:\s*0/);
    expect(impreso).toMatch(/\.hoja \{[^}]*box-shadow:\s*none/);
    expect(contraste('#111111', '#ffffff')).toBeGreaterThanOrEqual(15);
  });
  it('al imprimir no salen cabecera, pasos, banda de prueba, paisaje, mascota ni botones', () => {
    const bloque = impresion.slice(0, impresion.indexOf('}') + 1);
    for (const sel of ['.noprint', '.cabecera', '.pasos', '.banda-prueba', '.paisaje', '.mascota']) expect(bloque, sel).toContain(sel);
    expect(bloque).toMatch(/display:\s*none/);
  });
  it('el texto suave de la hoja también se imprime en tinta fuerte', () => {
    expect(impreso).toMatch(/\.hoja \.suave, \.hoja \.lista \{[^}]*color:\s*#111111/);
  });
});

describe('todo lo tocable mide al menos 44 px', () => {
  const botones = (html) => [...html.matchAll(/<button[^>]*class="([^"]*)"/g)].map((m) => m[1].split(' '));
  const pantallas = () => ({
    portada: renderToStaticMarkup(<Portada modo="bedrock" ejemplos={ejemplos.slice(0, 1)} ocupado={false} error={{ mensaje: 'x' }} onEmpezar={nada} onEjemplo={nada} onReintentar={nada} />),
    chat: renderToStaticMarkup(<Chat modo="bedrock" mensajes={[]} sugerencias={['a']} ocupado={false} error={{ mensaje: 'x' }} aviso="y" desdeConfirmacion={false} onEnviar={nada} onReintentar={nada} onReiniciar={nada} />),
    confirmar: renderToStaticMarkup(<Confirmacion modo="bedrock" etiquetas={catalogo.etiquetas} perfil={perfil} ocupado={false} error={null} aviso={null} onCambiar={nada} onConfirmar={nada} onCorregir={nada} onReintentar={nada} />),
    rutas: renderToStaticMarkup(<ListaRutas rutas={rutas} modo="bedrock" presupuesto={null} onNinguna={nada} onReiniciar={nada} onComoLlego={nada} onHoja={nada} onContarMas={nada} />),
    comoLlego: renderToStaticMarkup(<ComoLlego ruta={rutas[0]} modo="bedrock" glosario={[]} onVolver={nada} onHoja={nada} />),
    hoja: renderToStaticMarkup(<HojaCasa perfil={perfil} rutas={rutas} modo="bedrock" onVolver={nada} />),
    riesgo: renderToStaticMarkup(<Riesgo onReiniciar={nada} />),
  });
  // Alto mínimo más pequeño entre las reglas que aplican a esa combinación de clases (.a o .a.b): si una la achica, falla.
  const alto = (clases) => {
    const altos = [];
    for (const l of css.split('\n')) {
      const m = l.match(/^((?:\.[\w-]+)+) \{.*?min-height:\s*(\d+)px/);
      if (m && m[1].split('.').filter(Boolean).every((c) => clases.includes(c))) altos.push(Number(m[2]));
    }
    return altos.length ? Math.min(...altos) : 0;
  };
  it.each(['portada', 'chat', 'confirmar', 'rutas', 'comoLlego', 'hoja', 'riesgo'])('en %s todos los botones tienen una clase con alto mínimo ≥ 44 px', (nombre) => {
    const lista = botones(pantallas()[nombre]);
    expect(lista.length).toBeGreaterThan(0);
    for (const clases of lista) expect(alto(clases), clases.join(' ')).toBeGreaterThanOrEqual(44);
  });
  it('campos, menús y casillas de texto: 48 px', () => {
    expect(Number(regla('input, select, textarea').match(/min-height:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(44);
  });
});
