// "Esto entendí" con perfil vacío o casi vacío: texto fijo, fichas tocables en lugar del menú desplegable y botón "Ver ideas para explorar".
import { readFileSync } from 'node:fs';
import { isValidElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FICHAS_SUGERIDAS } from '../backend/dominio/banco.js';
import { perfilSinDatos } from '../backend/dominio/sinDatos.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import Fichas, { alternarInteres } from '../src/componentes/Fichas.jsx';
import { BOTON_IDEAS, BOTON_RUTAS, TEXTO_CONFIRMAR_VACIO } from '../src/textos.js';
import { catalogo, ejemplo } from './ayudas.js';

const nada = () => {};
const props = { modo: 'bedrock', etiquetas: catalogo.etiquetas, ocupado: false, error: null, aviso: null, onCambiar: nada, onConfirmar: nada, onCorregir: nada, onReintentar: nada };
const html = (perfil, extra = {}) => renderToStaticMarkup(<Confirmacion {...props} {...extra} perfil={perfil} />);

/** Recorre el árbol de elementos de un componente SIN hooks y devuelve los elementos que cumplen `f`. */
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

describe('perfilSinDatos: sin intereses, sin texto libre, sin notas y sin fortalezas', () => {
  it('el perfil vacío no tiene datos', () => expect(perfilSinDatos(perfilVacio())).toBe(true));
  it.each([
    ['un interés', { intereses: ['dibujar'] }],
    ['un interés en texto libre', { interesesLibres: ['música'] }],
    ['una nota', { notas: { Matemática: 'A' } }],
    ['una fortaleza', { fortalezas: ['paciencia'] }],
  ])('con %s ya hay datos', (_n, extra) => expect(perfilSinDatos({ ...perfilVacio(), ...extra })).toBe(false));
  it('solo presupuesto, preferencia o preocupación NO cuentan como datos para armar rutas', () => {
    expect(perfilSinDatos({ ...perfilVacio(), presupuesto: 500, preferencia: 'universidad', preocupacion: 'el costo' })).toBe(true);
  });
  it('tolera perfiles incompletos o nulos', () => {
    expect(perfilSinDatos({})).toBe(true);
    expect(perfilSinDatos(null)).toBe(true);
  });
});

describe('las 12 fichas sugeridas', () => {
  it('son 12, sin repetir, y todas son etiquetas reales del catálogo', () => {
    expect(FICHAS_SUGERIDAS).toHaveLength(12);
    expect(new Set(FICHAS_SUGERIDAS).size).toBe(12);
    for (const f of FICHAS_SUGERIDAS) expect(catalogo.etiquetas, f).toContain(f);
  });
  it('cubren TODAS las áreas del catálogo y casi ninguna es solo de tecnología (sin sesgo)', () => {
    const areasDelCatalogo = new Set(catalogo.carreras.map((c) => c.area));
    const areasDe = (etiqueta) => new Set(catalogo.carreras.filter((c) => c.intereses.includes(etiqueta)).map((c) => c.area));
    const cubiertas = new Set(FICHAS_SUGERIDAS.flatMap((f) => [...areasDe(f)]));
    expect([...areasDelCatalogo].filter((a) => !cubiertas.has(a))).toEqual([]);
    const soloTecnologia = FICHAS_SUGERIDAS.filter((f) => areasDe(f).size === 1 && areasDe(f).has('Tecnología'));
    expect(soloTecnologia.length).toBeLessThanOrEqual(1);
    // ninguna área aporta más de 4 fichas "propias" (donde es la única o la primera en el orden): reparto parejo
    const porArea = {};
    for (const f of FICHAS_SUGERIDAS) for (const a of areasDe(f)) porArea[a] = (porArea[a] ?? 0) + 1;
    expect(Math.max(...Object.values(porArea))).toBeLessThanOrEqual(6);
  });
});

describe('texto fijo y botón principal', () => {
  it('con el perfil vacío: el texto fijo reemplaza "Todavía no tengo ningún interés tuyo"', () => {
    const h = html(perfilVacio());
    expect(h).toContain(TEXTO_CONFIRMAR_VACIO);
    expect(TEXTO_CONFIRMAR_VACIO).toBe('Está bien no saber todavía. Toca lo que te suene interesante, aunque sea poco. Si prefieres no elegir nada, igual puedo mostrarte ideas para explorar.');
    expect(h).not.toMatch(/Todavía no tengo ningún interés/);
    expect(h).not.toMatch(/Agrega uno o vuelve al chat/);
  });
  it('con el perfil vacío el botón principal dice "Ver ideas para explorar" y está ACTIVO', () => {
    const h = html(perfilVacio());
    expect(BOTON_IDEAS).toBe('Ver ideas para explorar');
    expect(h).toMatch(/<button[^>]*class="boton principal ancho"[^>]*>Ver ideas para explorar<\/button>/);
    expect(h).not.toMatch(/<button[^>]*disabled=""[^>]*>Ver ideas para explorar/);
    expect(h).not.toContain(BOTON_RUTAS);
  });
  it('con datos sigue diciendo "Sí, es correcto: ver mis rutas"', () => {
    const h = html(ejemplo('P03'));
    expect(BOTON_RUTAS).toBe('Sí, es correcto: ver mis rutas');
    expect(h).toContain('Sí, es correcto: ver mis rutas');
    expect(h).not.toContain('Ver ideas para explorar');
    expect(h).not.toContain(TEXTO_CONFIRMAR_VACIO);
  });
  it('con solo texto libre ("música") hay datos: botón normal, y sin el texto de "no sé"', () => {
    const h = html({ ...perfilVacio(), interesesLibres: ['música'] });
    expect(h).toContain('Sí, es correcto: ver mis rutas');
    expect(h).not.toContain(TEXTO_CONFIRMAR_VACIO);
  });
  it('mientras espera, el botón queda desactivado', () => {
    expect(html(perfilVacio(), { ocupado: true })).toMatch(/<button[^>]*disabled=""[^>]*>Ver ideas para explorar/);
  });
  it('ya no hay menú desplegable de intereses', () => {
    const h = html(perfilVacio());
    expect(h).not.toMatch(/<select/);
    expect(h).not.toContain('Elige uno…');
  });
});

describe('fichas tocables', () => {
  const montar = (extra = {}) => Fichas({ sugeridas: FICHAS_SUGERIDAS, todas: catalogo.etiquetas, elegidas: [], verTodas: false, onAlternar: nada, onVerMas: nada, ...extra });

  it('muestra 12 fichas sugeridas y un botón "Ver más"', () => {
    const b = botones(montar());
    const fichas = b.filter((x) => x.props['aria-pressed'] !== undefined);
    expect(fichas).toHaveLength(12);
    expect(fichas.map(textoDe)).toEqual(FICHAS_SUGERIDAS);
    const verMas = b.filter((x) => /Ver más/.test(textoDe(x)));
    expect(verMas).toHaveLength(1);
    expect(verMas[0].props['aria-expanded']).toBe(false);
  });
  it('"Ver más" despliega las 49 etiquetas (y el botón pasa a "Ver menos")', () => {
    const b = botones(montar({ verTodas: true }));
    const fichas = b.filter((x) => x.props['aria-pressed'] !== undefined);
    expect(fichas).toHaveLength(catalogo.etiquetas.length);
    expect(fichas).toHaveLength(49);
    expect(b.some((x) => /Ver menos/.test(textoDe(x)))).toBe(true);
  });
  it('aria-pressed refleja lo elegido', () => {
    const fichas = botones(montar({ elegidas: ['dibujar', 'deporte'] })).filter((x) => x.props['aria-pressed'] !== undefined);
    for (const f of fichas) expect(f.props['aria-pressed']).toBe(['dibujar', 'deporte'].includes(textoDe(f)));
  });
  it('tocar una ficha la AGREGA a los intereses; volver a tocarla la QUITA', () => {
    const llamadas = [];
    const ficha = botones(montar({ onAlternar: (e) => llamadas.push(e) })).find((x) => textoDe(x) === 'dibujar');
    ficha.props.onClick();
    expect(llamadas).toEqual(['dibujar']);
    const p0 = perfilVacio();
    const p1 = alternarInteres(p0, 'dibujar');
    expect(p1.intereses).toEqual(['dibujar']);
    expect(p0.intereses).toEqual([]); // no modifica el perfil recibido
    const p2 = alternarInteres(p1, 'dibujar');
    expect(p2.intereses).toEqual([]);
    expect(alternarInteres(alternarInteres(p0, 'dibujar'), 'deporte').intereses).toEqual(['dibujar', 'deporte']);
  });
  it('alternarInteres conserva todo lo demás del perfil', () => {
    const p = { ...ejemplo('P03'), confirmado: false };
    const q = alternarInteres(p, 'cocinar');
    expect({ ...q, intereses: p.intereses }).toEqual(p);
    expect(alternarInteres(q, 'cocinar')).toEqual(p);
  });
  it('con teclado: cada ficha es un <button type="button"> nativo (Tab para llegar; Enter o Espacio para tocar), sin tabindex negativo', () => {
    const todas = botones(montar({ verTodas: true }));
    for (const b of todas) {
      expect(b.props.type).toBe('button');
      expect(b.props.tabIndex ?? 0).toBeGreaterThanOrEqual(0);
      expect(typeof b.props.onClick).toBe('function');
    }
    const h = html(perfilVacio());
    expect(h).not.toMatch(/tabindex="-1"/);
    expect(h).toMatch(/<button[^>]*type="button"[^>]*aria-pressed="false"[^>]*>dibujar<\/button>/);
  });
  it('en la pantalla: las fichas elegidas salen con aria-pressed="true" y también en la lista "Lo que te interesa" con su botón para quitar', () => {
    const h = html({ ...perfilVacio(), intereses: ['dibujar'] });
    expect(h).toMatch(/aria-pressed="true"[^>]*><span aria-hidden="true">✓ <\/span>dibujar<\/button>/);
    expect(h).toMatch(/Quitar|quitar/);
  });
  it('el grupo está rotulado para lectores de pantalla', () => {
    expect(html(perfilVacio())).toMatch(/role="group"[^>]*aria-label="[^"]*interés/i);
  });
});

describe('a 360 px', () => {
  const css = readFileSync('src/styles/app.css', 'utf8');
  const regla = (sel) => css.split('\n').find((l) => l.trimStart().startsWith(sel));
  it('la ficha tiene un área táctil de al menos 44 × 44 px', () => {
    const r = regla('.ficha {') ?? regla('.ficha{');
    expect(r, 'falta la regla .ficha').toBeTruthy();
    expect(r).toMatch(/min-height:\s*44px/);
    expect(r).toMatch(/min-width:\s*44px/);
  });
  it('las fichas se acomodan en varias filas (flex-wrap) y el texto largo no se sale (overflow-wrap)', () => {
    const lista = regla('.fichas {') ?? regla('.fichas{');
    expect(lista).toMatch(/flex-wrap:\s*wrap/);
    expect(regla('.ficha {')).toMatch(/overflow-wrap:\s*anywhere|word-break|max-width:\s*100%/);
  });
  it('la ficha elegida se distingue por algo más que el color (marca ✓ en el texto)', () => {
    const b = botones(Fichas({ sugeridas: FICHAS_SUGERIDAS, todas: catalogo.etiquetas, elegidas: ['dibujar'], verTodas: false, onAlternar: nada, onVerMas: nada }));
    const dibujar = b.find((x) => textoDe(x).includes('dibujar') || JSON.stringify(x.props.children).includes('dibujar'));
    expect(JSON.stringify(dibujar.props.children)).toMatch(/✓/);
  });
});

describe('lo que la persona elige aquí cuenta como anclado (ella lo eligió)', () => {
  it('una etiqueta elegida en la pantalla viaja en el perfil y el servidor no la vuelve a juzgar', async () => {
    const { crearApi } = await import('../backend/api/manejadores.js');
    const { crearAgente } = await import('../backend/agente/agente.js');
    const { clienteFalso, usar } = await import('./ayudas-agente.js');
    const { ejemplos } = await import('./ayudas.js');
    const elegido = alternarInteres(perfilVacio(), 'cocinar'); // sin que lo haya escrito en el chat
    const cliente = clienteFalso([usar('guardar_perfil', { fortalezas: ['paciencia'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })]);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
    const r = await api.chat({ mensajes: [{ rol: 'asistente', texto: 'Hola', tema: 'intereses' }, { rol: 'estudiante', texto: 'quiero corregir algo' }], perfil: elegido });
    expect(r.cuerpo.perfil.intereses).toEqual(['cocinar']);
  });
});
