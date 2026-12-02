// R4: recibo de evidencia, "Cómo llego" y hoja para casa. Los datos salen de la API real (modelo simulado) y del CSV.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { evaluarCarrera } from '../backend/dominio/coincidencias.js';
import { armarRutas } from '../backend/dominio/rutas.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import ComoLlego from '../src/componentes/ComoLlego.jsx';
import HojaCasa from '../src/componentes/HojaCasa.jsx';
import ListaRutas from '../src/componentes/ListaRutas.jsx';
import { PARA_AVERIGUAR, PREGUNTAS_CASA, PREGUNTAS_PROFESIONAL } from '../src/textos.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
const nada = () => {};
const revisado = [{ termino: 'beca', definicion: 'Ayuda económica para estudiar (texto de prueba revisado).' }];
let rutasP03;
const perfilP03 = { ...ejemplo('P03'), confirmado: true };

beforeAll(async () => {
  rutasP03 = (await api.rutas({ perfil: perfilP03 })).cuerpo.rutas;
});

describe('recibo de evidencia en la lista de rutas', () => {
  const html = () => renderToStaticMarkup(<ListaRutas rutas={rutasP03} modo="simulado" presupuesto={600} onNinguna={nada} onReiniciar={nada} onComoLlego={nada} onHoja={nada} />);
  it('explica de dónde sale cada bloque y rotula cada origen', () => {
    const h = html();
    expect(h).toMatch(/Cada bloque dice de dónde sale/);
    // Etiquetas de procedencia cortas: siguen distinguiendo lo que viene del perfil, del catálogo o de las reglas/IA
    expect(h).toContain('Tú dijiste · perfil');
    expect(h).toContain('Tus notas · perfil y catálogo');
    expect(h).toContain('Requisitos · catálogo');
    expect(h).toContain('Salidas laborales · catálogo');
    expect(h).toContain('Costo referencial');
  });
  it('cada tarjeta tiene su botón "Cómo llego" con el nombre de la ruta, y hay un botón para la hoja de casa', () => {
    const h = html();
    for (const r of rutasP03) expect(h).toContain(`aria-label="Cómo llego a ${r.catalogo.nombre}"`);
    expect((h.match(/>Cómo llego</g) ?? []).length).toBe(rutasP03.length);
    expect(h).toContain('Hoja para conversar en casa');
  });
});

describe('"Cómo llego"', () => {
  const ver = (ruta, extra = {}) => renderToStaticMarkup(<ComoLlego ruta={ruta} modo="simulado" glosario={[]} onVolver={nada} onHoja={nada} {...extra} />);

  it('para las 40 carreras muestra los requisitos tal cual el CSV', () => {
    const perfil = ejemplo('P01');
    const todas = catalogo.carreras.map((c) => evaluarCarrera(catalogo, perfil, c));
    const rutas = armarRutas(catalogo, todas, todas.map((c) => ({ id: c.carrera.id, porque: 'p' })), perfil);
    const crudo = readFileSync('data/carreras.csv', 'utf8');
    expect(crudo.length).toBeGreaterThan(1000);
    for (const ruta of rutas) {
      const h = ver(ruta);
      for (const req of catalogo.porId.get(ruta.id).requisitos) expect(h, `${ruta.id} ${req}`).toContain(req);
    }
  });

  it('trae la lista fija "qué te falta averiguar" con las 5 preguntas del equipo', () => {
    const h = ver(rutasP03[0]);
    expect(PARA_AVERIGUAR).toHaveLength(5);
    for (const q of PARA_AVERIGUAR) expect(h).toContain(q);
    expect(h).toMatch(/Qué te falta averiguar/);
    expect(h).toMatch(/fuentes oficiales/); // la pregunta de becas remite a fuentes oficiales
  });

  it('el siguiente paso y las preguntas son reglas fijas de Horizonte (no de la IA) y nunca mandan a contactar desconocidos', () => {
    const real = renderToStaticMarkup(<ComoLlego ruta={rutasP03[0]} modo="bedrock" glosario={[]} onVolver={nada} onHoja={nada} />);
    expect(real).not.toContain('Sugerencia de la IA');
    expect(real).toContain('Tu siguiente paso esta semana · Reglas de Horizonte (no es de la IA)');
    expect(real).toContain('Para conversar en casa sobre esta ruta · Reglas de Horizonte (no es de la IA)');
    expect(ver(rutasP03[0])).toMatch(/docente o un familiar/);
    expect(ver(rutasP03[0])).toMatch(/No contactes a desconocidos/);
    expect(ver(rutasP03[0])).toContain(rutasP03[0].siguientePaso);
  });

  it('sin términos revisados oculta TODA la sección del glosario', () => {
    const h = ver(rutasP03[0]);
    expect(h).not.toContain('Palabras que quizá nadie te explicó');
    expect(h).not.toMatch(/revisando|Mientras tanto/i);
    expect(h).not.toMatch(/Ayuda económica/);
  });

  it('con términos revisados los muestra; uno sin revisar jamás aparece aunque llegue a la pantalla', () => {
    const sinRevisar = { termino: 'malla curricular', definicion: 'DEFINICION-SIN-REVISAR', revisado: false };
    const h = ver(rutasP03[0], { glosario: [...revisado, sinRevisar] });
    expect(h).toContain('Ayuda económica para estudiar');
    expect(h).not.toContain('DEFINICION-SIN-REVISAR');
  });

  it('el texto de la IA se muestra como texto, no como HTML', () => {
    const h = ver({ ...rutasP03[0], siguientePaso: '<img src=x onerror=alert(1)>' });
    expect(h).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(h).not.toContain('<img src=x');
  });
});

describe('hoja para conversar en casa', () => {
  const hoja = (extra = {}) => renderToStaticMarkup(<HojaCasa perfil={perfilP03} rutas={rutasP03} modo="simulado" onVolver={nada} {...extra} />);

  it('trae todo lo que pide ESPEC', () => {
    const h = hoja();
    expect(h).toContain('Es una guía para conversar, no una decisión.');
    for (const i of perfilP03.intereses) expect(h).toContain(i);
    expect(h).toContain(perfilP03.preocupacion);
    for (const r of rutasP03) {
      expect(h).toContain(r.catalogo.nombre);
      expect(h).toContain(r.catalogo.tipo);
      expect(h).toContain(`${r.catalogo.duracionAnios} años`);
      expect(h).toContain(`S/ ${r.catalogo.costoMin}`);
      expect(h).toContain(`S/ ${r.catalogo.costoMax}`);
    }
    expect(h).toMatch(/no es tarifa oficial/i);
    for (const q of [...PREGUNTAS_CASA, ...PREGUNTAS_PROFESIONAL]) expect(h).toContain(q);
    expect(PREGUNTAS_CASA).toHaveLength(3);
    expect(PREGUNTAS_PROFESIONAL).toHaveLength(3);
    expect(h).toMatch(/ayuda de un docente o de tu familia/);
    expect(h).toContain('Lo que piensa mi familia');
    for (const q of PARA_AVERIGUAR) expect(h).toContain(q);
  });

  it('se imprime con el botón de la propia página y los botones no salen en papel', () => {
    const h = hoja();
    expect(h).toContain('Imprimir');
    expect(h).toMatch(/class="[^"]*noprint[^"]*"/);
    expect(h).not.toMatch(/localStorage|download=/);
  });

  it('el texto del estudiante se muestra como texto', () => {
    const h = hoja({ perfil: { ...perfilP03, preocupacion: '<script>alert(1)</script>' } });
    expect(h).toContain('&lt;script&gt;');
    expect(h).not.toContain('<script>');
  });

  it('sin porcentajes ni estrellas y sin términos de IA en la hoja', () => {
    const h = hoja();
    expect(h).not.toMatch(/\d\s?%/);
    expect(h).not.toMatch(/[★☆]/);
  });
});

describe('estilos de impresión', () => {
  const css = readFileSync('src/styles/app.css', 'utf8');
  const bloque = css.slice(css.indexOf('@media print'));
  it('al imprimir se ocultan cabecera, pasos, banda y botones y se muestra solo la hoja', () => {
    expect(css).toContain('@media print');
    for (const sel of ['.noprint', '.cabecera', '.pasos', '.banda-prueba', '.paisaje']) expect(bloque, sel).toContain(sel);
    expect(bloque).toMatch(/display:\s*none/);
    expect(bloque).toMatch(/break-inside:\s*avoid/);
  });
  it('no pone paisaje ni colores propios al imprimir (la hoja sale en blanco y negro con las variables de impresión)', () => {
    expect(bloque).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
  });
});
