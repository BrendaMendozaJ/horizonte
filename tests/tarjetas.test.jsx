// Tarjetas de actividades en lenguaje cotidiano (en lugar de fichas con etiquetas abstractas). Los datos viven en data/tarjetas.json (revisable).
import { readFileSync } from 'node:fs';
import { appResuelto } from './ayudas-css.js';
import { isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import Actividades, { alternarEtiqueta, alternarTarjeta, estadoDeTarjeta } from '../src/componentes/Actividades.jsx';
import { TARJETAS } from '../src/tarjetas.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

const nada = () => {};
const props = { modo: 'bedrock', etiquetas: catalogo.etiquetas, ocupado: false, error: null, aviso: null, onCambiar: nada, onConfirmar: nada, onCorregir: nada, onReintentar: nada };
const html = (perfil) => renderToStaticMarkup(<Confirmacion {...props} perfil={perfil} />);
const archivo = JSON.parse(readFileSync('data/tarjetas.json', 'utf8'));

function buscar(nodo, f, salida = []) {
  if (Array.isArray(nodo)) nodo.forEach((x) => buscar(x, f, salida));
  else if (isValidElement(nodo)) {
    if (f(nodo)) salida.push(nodo);
    buscar(nodo.props?.children, f, salida);
  }
  return salida;
}
const botones = (arbol) => buscar(arbol, (e) => e.type === 'button');
const textoDe = (e) => [e.props.children].flat(Infinity).filter((x) => typeof x === 'string').join('');
const montar = (extra = {}) => Actividades({ tarjetas: TARJETAS, elegidas: [], todas: catalogo.etiquetas, verTodas: false, onAlternarTarjeta: nada, onAlternarEtiqueta: nada, onVerTodas: nada, ...extra });
const tarjetaPorId = (id) => TARJETAS.find((t) => t.id === id);

describe('el archivo de datos (data/tarjetas.json)', () => {
  it('está marcado como pendiente de revisión por una persona del equipo', () => {
    expect(archivo.estado).toMatch(/PENDIENTE de revisión por una persona del equipo/);
  });
  it('son 12 tarjetas con los textos propuestos, en ese orden', () => {
    expect(TARJETAS.map((t) => t.texto)).toEqual([
      'Dibujar, pintar o inventar diseños',
      'Armar o arreglar aparatos y máquinas',
      'Programar o crear cosas en la computadora',
      'Cuidar y acompañar a otras personas',
      'Hacer cuentas y ordenar números',
      'Vender, emprender o hacer crecer un negocio',
      'Grabar videos, contar historias o manejar redes',
      'Cuidar plantas, animales o el ambiente',
      'Defender ideas y hablar en público',
      'Enseñar o explicar a otros',
      'Cocinar o preparar comidas',
      'Viajar y conocer gente de otros lugares',
    ]);
  });
  it('cada tarjeta tiene id único, texto y AL MENOS una etiqueta', () => {
    expect(new Set(TARJETAS.map((t) => t.id)).size).toBe(TARJETAS.length);
    for (const t of TARJETAS) {
      expect(t.texto.trim().length, t.id).toBeGreaterThan(5);
      expect(t.etiquetas.length, t.id).toBeGreaterThanOrEqual(1);
      expect(new Set(t.etiquetas).size, t.id).toBe(t.etiquetas.length);
    }
  });
  it('TODA etiqueta de TODA tarjeta existe en el catálogo (se compara con las que salen de data/carreras.csv)', () => {
    for (const t of TARJETAS) for (const e of t.etiquetas) expect(catalogo.etiquetas, `${t.id}: ${e}`).toContain(e);
  });
  it('las etiquetas propuestas son exactamente las del equipo', () => {
    expect(TARJETAS.map((t) => t.etiquetas)).toEqual([
      ['dibujar', 'diseño', 'creatividad'], ['armar cosas', 'reparar equipos', 'máquinas'], ['programar', 'crear aplicaciones', 'tecnología'], ['ayudar a personas', 'atender personas', 'salud'],
      ['números', 'orden', 'analizar'], ['negocios', 'emprender'], ['contar historias', 'medios', 'redes sociales'], ['naturaleza', 'medio ambiente'],
      ['debatir', 'justicia'], ['enseñar', 'comunidad'], ['cocinar', 'alimentación'], ['viajar', 'idiomas'],
    ]);
  });
  it('ninguna etiqueta se repite entre tarjetas (tocar una no deshace otra)', () => {
    const todas = TARJETAS.flatMap((t) => t.etiquetas);
    expect(new Set(todas).size).toBe(todas.length);
  });
  it('juntas cubren las 8 áreas del catálogo y ninguna área domina', () => {
    const areasDe = (e) => new Set(catalogo.carreras.filter((c) => c.intereses.includes(e)).map((c) => c.area));
    const porTarjeta = TARJETAS.map((t) => new Set(t.etiquetas.flatMap((e) => [...areasDe(e)])));
    const cubiertas = new Set(porTarjeta.flatMap((s) => [...s]));
    expect(cubiertas).toEqual(new Set(catalogo.carreras.map((c) => c.area)));
    const tecnologia = porTarjeta.filter((s) => s.has('Tecnología')).length;
    expect(tecnologia).toBeLessThanOrEqual(5);
  });
  it('el texto de cada tarjeta es llano: sin jerga ni las palabras abstractas del catálogo que confundían', () => {
    for (const t of TARJETAS) expect(t.texto, t.id).not.toMatch(/circuitos|mejorar procesos|instalaciones|trabajo de campo|seguridad digital/i);
  });
});

describe('tocar una tarjeta', () => {
  const dibujar = tarjetaPorId('dibujar');
  it('agrega todas sus etiquetas a "Lo que te interesa"; volver a tocarla las retira', () => {
    const p0 = perfilVacio();
    const p1 = alternarTarjeta(p0, dibujar);
    expect(p1.intereses).toEqual(['dibujar', 'diseño', 'creatividad']);
    expect(p0.intereses).toEqual([]); // no modifica el perfil que recibe
    expect(alternarTarjeta(p1, dibujar).intereses).toEqual([]);
  });
  it('conserva lo demás del perfil y los intereses de otras tarjetas', () => {
    const base = alternarTarjeta(ejemplo('P03'), tarjetaPorId('cocinar'));
    expect(base.intereses).toEqual([...ejemplo('P03').intereses, 'cocinar', 'alimentación']);
    expect({ ...base, intereses: 0 }).toEqual({ ...ejemplo('P03'), intereses: 0 });
    expect(alternarTarjeta(base, tarjetaPorId('cocinar'))).toEqual(ejemplo('P03'));
  });
  it('si ella ya había elegido una de las etiquetas, tocar la tarjeta completa el resto (no duplica)', () => {
    const p = alternarTarjeta({ ...perfilVacio(), intereses: ['diseño'] }, dibujar);
    expect(p.intereses.sort()).toEqual(['creatividad', 'dibujar', 'diseño']);
  });
  it('estado: false, "mixed" (algunas) y true (todas)', () => {
    expect(estadoDeTarjeta(perfilVacio().intereses, dibujar)).toBe(false);
    expect(estadoDeTarjeta(['dibujar'], dibujar)).toBe('mixed');
    expect(estadoDeTarjeta(['dibujar', 'diseño', 'creatividad'], dibujar)).toBe(true);
  });
  it('quitar UNA etiqueta una por una: la tarjeta pasa a "mixed" y las demás etiquetas siguen', () => {
    const p1 = alternarTarjeta(perfilVacio(), dibujar);
    const p2 = { ...p1, intereses: p1.intereses.filter((e) => e !== 'diseño') }; // lo que hace la × de «Lo que te interesa»
    expect(p2.intereses).toEqual(['dibujar', 'creatividad']);
    expect(estadoDeTarjeta(p2.intereses, dibujar)).toBe('mixed');
    expect(alternarTarjeta(p2, dibujar).intereses.sort()).toEqual(['creatividad', 'dibujar', 'diseño']); // tocarla completa lo que falta
  });
  it('alternarEtiqueta (las 49 fichas) agrega y quita una etiqueta', () => {
    const p1 = alternarEtiqueta(perfilVacio(), 'medios');
    expect(p1.intereses).toEqual(['medios']);
    expect(alternarEtiqueta(p1, 'medios').intereses).toEqual([]);
  });
});

describe('las tarjetas en pantalla', () => {
  it('12 tarjetas, cada una un <button type="button"> con aria-pressed (false al inicio) y el botón "Ver todas las etiquetas"', () => {
    const b = botones(montar());
    const tarjetas = b.filter((x) => x.props['aria-pressed'] !== undefined);
    expect(tarjetas).toHaveLength(12);
    expect(tarjetas.map(textoDe)).toEqual(TARJETAS.map((t) => t.texto));
    for (const t of tarjetas) {
      expect(t.props.type).toBe('button');
      expect(t.props['aria-pressed']).toBe(false);
    }
    const ver = b.filter((x) => /Ver todas las etiquetas/.test(textoDe(x)));
    expect(ver).toHaveLength(1);
    expect(ver[0].props['aria-expanded']).toBe(false);
  });
  it('no hay fichas de etiquetas hasta que se pide "Ver todas las etiquetas"; entonces salen las 49 (y el botón dice cómo ocultarlas)', () => {
    expect(botones(montar()).filter((x) => x.props['aria-pressed'] !== undefined)).toHaveLength(12);
    const abiertas = botones(montar({ verTodas: true }));
    const fichas = abiertas.filter((x) => x.props.className === 'ficha');
    expect(fichas).toHaveLength(catalogo.etiquetas.length);
    expect(fichas).toHaveLength(49);
    expect(fichas.map(textoDe).sort()).toEqual([...catalogo.etiquetas].sort());
    expect(abiertas.some((x) => /Ocultar las etiquetas/.test(textoDe(x)))).toBe(true);
  });
  it('el estado de cada tarjeta sale de las etiquetas elegidas (true, "mixed", false) y se marca con algo más que el color', () => {
    const b = botones(montar({ elegidas: ['dibujar', 'diseño', 'creatividad', 'cocinar'] })).filter((x) => x.props['aria-pressed'] !== undefined);
    const por = Object.fromEntries(b.map((x, i) => [TARJETAS[i].id, x.props['aria-pressed']]));
    expect(por).toMatchObject({ dibujar: true, cocinar: 'mixed', viajar: false });
    expect(JSON.stringify(b[0].props.children)).toMatch(/✓/);
    expect(JSON.stringify(b[10].props.children)).toMatch(/–/);
  });
  it('tocar una tarjeta o una ficha llama a quien la usa con ESA tarjeta o etiqueta', () => {
    const llamadas = [];
    const arbol = montar({ verTodas: true, onAlternarTarjeta: (t) => llamadas.push(['t', t.id]), onAlternarEtiqueta: (e) => llamadas.push(['e', e]) });
    botones(arbol).find((x) => textoDe(x) === TARJETAS[2].texto).props.onClick();
    botones(arbol).find((x) => x.props.className === 'ficha' && textoDe(x) === 'medios').props.onClick();
    expect(llamadas).toEqual([['t', 'programar'], ['e', 'medios']]);
  });
  it('con teclado: todo es un <button> nativo (Tab; Enter o Espacio), sin tabindex negativo ni manejadores de teclado propios', () => {
    for (const b of botones(montar({ verTodas: true }))) {
      expect(b.props.type).toBe('button');
      expect(b.props.tabIndex ?? 0).toBeGreaterThanOrEqual(0);
      expect(typeof b.props.onClick).toBe('function');
      expect(b.props.onKeyDown).toBeUndefined(); // Enter y Espacio ya disparan onClick en un botón nativo
    }
    expect(html(perfilVacio())).not.toMatch(/tabindex="-1"/);
  });
  it('los grupos están rotulados para lectores de pantalla', () => {
    const h = html(perfilVacio());
    expect(h).toMatch(/role="group"[^>]*aria-label="[^"]*actividades/i);
  });
  it('la pantalla "Esto entendí": tarjetas, sin fichas de las 12 anteriores y sin menú desplegable', () => {
    const h = html(perfilVacio());
    for (const t of TARJETAS) expect(h).toContain(t.texto);
    expect(h).not.toMatch(/<select/);
    expect(h).toContain('Ver todas las etiquetas');
    expect(h).not.toMatch(/class="ficha"/); // las 49 no se ven hasta pedirlas
  });
  it('lo que elige aparece en «Lo que te interesa» con su botón para quitarlo, una por una', () => {
    const p = alternarTarjeta(perfilVacio(), tarjetaPorId('dibujar'));
    const h = html(p);
    const interesa = h.slice(h.indexOf('Lo que te interesa'), h.indexOf('Agregar un interés'));
    for (const e of ['dibujar', 'diseño', 'creatividad']) expect(interesa).toContain(e);
    expect((interesa.match(/class="quitar"/g) ?? []).length).toBe(3);
    expect(h).toMatch(/aria-pressed="true"[^>]*><span aria-hidden="true">✓ <\/span>Dibujar, pintar o inventar diseños/);
  });
});

describe('a 360 px', () => {
  const css = appResuelto(); // el CSS con sus variables ya sustituidas (--toque = 44px, etc.)
  const regla = (sel) => css.split('\n').find((l) => l.trimStart().startsWith(sel));
  it('la tarjeta y la ficha tienen un área táctil de al menos 44 × 44 px', () => {
    for (const sel of ['.tarjeta {', '.ficha {']) {
      const r = regla(sel);
      expect(r, `falta ${sel}`).toBeTruthy();
      expect(r).toMatch(/min-height:\s*(4[4-9]|[5-9]\d)px/);
      expect(r).toMatch(/min-width:\s*44px/);
    }
  });
  it('las tarjetas ocupan todo el ancho (una columna en el celular) y el texto largo se parte en vez de salirse', () => {
    expect(regla('.tarjetas {')).toMatch(/display:\s*grid/);
    expect(regla('.tarjetas {')).toMatch(/grid-template-columns:\s*1fr/);
    expect(regla('.tarjeta {')).toMatch(/overflow-wrap:\s*anywhere|max-width:\s*100%/);
  });
  it('en pantallas anchas pasan a 2 columnas', () => {
    expect(css).toMatch(/@media \(min-width: 600px\)[^}]*\{[^}]*\.tarjetas \{[^}]*grid-template-columns:\s*repeat\(2/);
  });
});

describe('lo que la persona elige aquí cuenta como anclado (ella lo eligió)', () => {
  it('las etiquetas de una tarjeta viajan en el perfil y el servidor no las vuelve a juzgar, aunque el texto no las diga', async () => {
    const elegido = alternarTarjeta(perfilVacio(), tarjetaPorId('videos')); // contar historias, medios, redes sociales
    const cliente = clienteFalso([usar('guardar_perfil', { fortalezas: ['paciencia'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })]);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
    const r = await api.chat({ mensajes: [{ rol: 'asistente', texto: 'Hola', tema: 'intereses' }, { rol: 'estudiante', texto: 'quiero corregir algo' }], perfil: elegido });
    expect(r.cuerpo.perfil.intereses).toEqual(['contar historias', 'medios', 'redes sociales']);
  });
  it('y se usan para las rutas con coincidencias reales', async () => {
    const elegido = { ...alternarTarjeta(perfilVacio(), tarjetaPorId('dibujar')), confirmado: true };
    const api = crearApi({ catalogo, ejemplos, modelo: { modo: 'bedrock', presentarRutas: async ({ candidatas }) => ({ rutas: candidatas.map((c) => ({ id: c.carrera.id })) }) }, log: () => {} });
    const r = await api.rutas({ perfil: elegido });
    expect(r.cuerpo.sinDatos).toBe(false);
    expect(r.cuerpo.rutas.every((x) => x.evidencia.interesesCoinciden.length > 0)).toBe(true);
  });
});
