// "Antes de elegir, averigua": si hay intereses escritos con sus palabras que el catálogo no cubre, una línea fija lo dice (una sola vez, con sus palabras).
import { describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { avisosAntesDeElegir } from '../backend/dominio/explicaciones.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const linea = (libres) => `Dijiste que te interesan «${libres}». Horizonte todavía no tiene rutas ligadas a eso en su catálogo: pregunta en cada institución.`;
const avisos = (extra) => avisosAntesDeElegir({ ...perfilVacio(), ...extra }, catalogo.etiquetas);
const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });

describe('la línea de intereses sin cobertura', () => {
  it('con sus palabras, tal como las escribió, una sola vez', () => {
    const a = avisos({ interesesLibres: ['música', 'videos'] });
    expect(a).toContain(linea('música, videos'));
    expect(a.filter((x) => x.startsWith('Dijiste que te interesan'))).toHaveLength(1);
  });
  it('no cambia mayúsculas ni tildes de lo que escribió', () => {
    expect(avisos({ interesesLibres: ['Música Clásica', 'Los Videojuegos'] })).toContain(linea('Música Clásica, Los Videojuegos'));
  });
  it('un solo interés: «Dijiste que te interesan «videojuegos»»', () => {
    expect(avisos({ interesesLibres: ['videojuegos'] })).toContain(linea('videojuegos'));
  });
  it('sin texto libre no hay línea (el perfil vacío no inventa nada)', () => {
    expect(avisos({}).join('\n')).not.toMatch(/Dijiste que te interesan/);
    expect(avisos({ interesesLibres: ['', '  '] }).join('\n')).not.toMatch(/Dijiste que te interesan/);
  });
  it('lo que el catálogo SÍ cubre (una etiqueta o un sinónimo de la lista) no entra en la línea', () => {
    const a = avisos({ interesesLibres: ['dibujo', 'música'] }); // "dibujo" ancla con la etiqueta «dibujar»
    expect(a).toContain(linea('música'));
    expect(a.join('\n')).not.toContain('dibujo');
    expect(avisos({ interesesLibres: ['dibujo'] }).join('\n')).not.toMatch(/Dijiste que te interesan/);
  });
  it('no repite el mismo interés escrito dos veces', () => {
    expect(avisos({ interesesLibres: ['música', 'Música'] })).toContain(linea('música'));
  });
  it('va junto a los avisos de siempre: no reemplaza el del costo ni el de lo que Horizonte no sabe', () => {
    const a = avisos({ interesesLibres: ['música'] });
    expect(a.some((x) => /costo y los requisitos del catálogo son referenciales/.test(x))).toBe(true);
    expect(a.some((x) => /no sabe si hay becas/.test(x))).toBe(true);
  });
  it('sin la lista de etiquetas (llamada vieja) también funciona: todo el texto libre se avisa', () => {
    expect(avisosAntesDeElegir({ ...perfilVacio(), interesesLibres: ['música'] })).toContain(linea('música'));
  });
});

describe('en la API', () => {
  it('P10 ("música, videos, varias cosas"): la línea sale una vez y con sus palabras', async () => {
    const r = await api.rutas({ perfil: { ...ejemplo('P10'), confirmado: true } });
    const lineas = r.cuerpo.antesDeElegir.filter((x) => x.startsWith('Dijiste que te interesan'));
    expect(lineas).toEqual([linea('música, videos, varias cosas')]);
    expect(new Set(r.cuerpo.antesDeElegir).size).toBe(r.cuerpo.antesDeElegir.length);
  });
  it('P01 (con "videojuegos" en texto libre) también la trae; P03 (todo con etiquetas) no', async () => {
    const p01 = await api.rutas({ perfil: { ...ejemplo('P01'), confirmado: true } });
    expect(p01.cuerpo.antesDeElegir).toContain(linea('videojuegos'));
    const p03 = await api.rutas({ perfil: { ...ejemplo('P03'), confirmado: true } });
    expect(p03.cuerpo.antesDeElegir.join('\n')).not.toMatch(/Dijiste que te interesan/);
  });
  it('un texto libre que el catálogo sí cubre ("dibujo" = «dibujar») no genera la línea; el que no, sí', async () => {
    const base = { ...ejemplo('P03'), interesesLibres: ['dibujo'], confirmado: true };
    const a = await api.rutas({ perfil: base });
    expect(a.cuerpo.antesDeElegir.join('\n')).not.toMatch(/Dijiste que te interesan/);
    const b = await api.rutas({ perfil: { ...base, interesesLibres: ['dibujo', 'música'] } });
    expect(b.cuerpo.antesDeElegir).toContain(linea('música'));
  });
  it('la línea no sale en las tarjetas (una sola vez, solo en «Antes de elegir»)', async () => {
    const r = await api.rutas({ perfil: { ...ejemplo('P10'), confirmado: true } });
    expect(JSON.stringify(r.cuerpo.rutas)).not.toMatch(/Horizonte todavía no tiene rutas ligadas/);
  });
  it('el registro no guarda lo que escribió', async () => {
    const lineas = [];
    const a = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: (x) => lineas.push(x) });
    await a.rutas({ perfil: { ...ejemplo('P10'), confirmado: true } });
    expect(JSON.stringify(lineas)).not.toMatch(/música|videos|varias cosas/);
  });
});
