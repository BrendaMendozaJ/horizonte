// data/universidades.csv: copia fiel de la tabla de la página oficial de la Sunedu guardada en data/fuentes/. No se corrige nada.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cargarUniversidades } from '../backend/dominio/universidades.js';
import { DEPARTAMENTOS, NOMBRES_DE_DEPARTAMENTOS } from '../src/departamentos.js';
import { leerCsv } from './ayudas.js';

const filas = leerCsv('data/universidades.csv');
const pagina = readFileSync('data/fuentes/sunedu-licenciadas.html', 'utf8');
// Lectura independiente del script de extracción: celdas de cada fila, sin etiquetas.
const limpiar = (t) => t.replace(/<[^>]+>/g, '').replace(/&#8220;|&ldquo;/g, '“').replace(/&#8221;|&rdquo;/g, '”').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim();
const tablas = pagina.split(/<table\b/i).slice(1).map((t) => t.split(/<\/table>/i)[0]);
const filasDe = (t) => t.split(/<tr\b/i).slice(1).map((r) => r.split(/<t[dh]\b/i).slice(1).map((c) => limpiar(c.slice(c.indexOf('>') + 1).split(/<\/t[dh]>/i)[0]))).slice(1);
const deLaPagina = filasDe(tablas[0]);
const posgrado = filasDe(tablas[1]);

describe('la extracción', () => {
  it('tiene exactamente las filas de la tabla de universidades: 105', () => {
    expect(deLaPagina).toHaveLength(105);
    expect(filas).toHaveLength(105);
  });
  it('la página dice 107: son las 105 universidades más las 2 escuelas de posgrado, que NO se incluyen', () => {
    expect(pagina.replace(/<[^>]+>/g, ' ')).toMatch(/107\s+universidades cuentan con licencia institucional vigente/);
    expect(pagina).toContain('25/08/2026');
    expect(posgrado).toHaveLength(2);
    expect(deLaPagina.length + posgrado.length).toBe(107);
    const nombres = filas.map((f) => f.nombre);
    for (const p of posgrado) expect(nombres).not.toContain(p[0]);
    expect(nombres.filter((n) => /escuela de posgrado/i.test(n))).toEqual([]);
  });
  it('cada fila es la de la página, tal cual y en el mismo orden (nombre, departamento/provincia, gestión y fecha)', () => {
    filas.forEach((f, i) => {
      const [nombre, fecha, , lugar, gestion] = deLaPagina[i];
      expect(f, `fila ${i + 1}`).toEqual({ nombre, departamento: lugar.split('/')[0].trim(), provincia: lugar.split('/')[1].trim(), gestion, fecha_licenciamiento: fecha });
    });
  });
  it('columnas exactas, ninguna vacía; gestión Pública o Privada; fecha dd-mm-aaaa', () => {
    expect(Object.keys(filas[0])).toEqual(['nombre', 'departamento', 'provincia', 'gestion', 'fecha_licenciamiento']);
    for (const f of filas) {
      for (const v of Object.values(f)) expect(v.length, f.nombre).toBeGreaterThan(0);
      expect(['Pública', 'Privada']).toContain(f.gestion);
      expect(f.fecha_licenciamiento).toMatch(/^\d{2}-\d{2}-\d{4}$/);
    }
  });
  it('nombres únicos (sin distinguir mayúsculas ni espacios)', () => {
    const n = filas.map((f) => f.nombre.toLowerCase().replace(/\s+/g, ' ').trim());
    expect(new Set(n).size).toBe(n.length);
  });
});

describe('departamentos: 25 (24 y el Callao)', () => {
  it('son 25 nombres y siglas distintos, y la geometría del mapa trae exactamente esos (26 formas: Lima viene en dos)', () => {
    expect(DEPARTAMENTOS).toHaveLength(25);
    expect(new Set(NOMBRES_DE_DEPARTAMENTOS).size).toBe(25);
    expect(new Set(DEPARTAMENTOS.map((d) => d.sigla)).size).toBe(25);
    expect(NOMBRES_DE_DEPARTAMENTOS).toContain('Callao');
    const geo = JSON.parse(readFileSync('data/fuentes/peru-departamentos.json', 'utf8'));
    expect([geo.w, geo.h]).toEqual([520, 762]);
    expect(geo.deps).toHaveLength(26);
    expect(new Set(geo.deps.map((f) => `${f.id} ${f.nombre}`))).toEqual(new Set(DEPARTAMENTOS.map((d) => `${d.sigla} ${d.nombre}`)));
    expect(geo.deps.filter((f) => f.id === 'LIM')).toHaveLength(2);
    for (const f of geo.deps) expect(f.d, f.nombre).toMatch(/^M[\d.,\sLZM]+Z$/); // solo trazos: ni scripts ni direcciones
  });
  it('ANOMALÍA DE LA FUENTE (sin corregir): exactamente 2 filas traen un departamento que no es de los 25', () => {
    const fuera = filas.filter((f) => !NOMBRES_DE_DEPARTAMENTOS.includes(f.departamento)).map((f) => [f.nombre, f.departamento, f.provincia]);
    expect(fuera.sort()).toEqual([
      ['Universidad José Carlos Mariátegui de Moquegua', 'Mariscal Nieto', 'Moquegua'],
      ['Universidad Privada de Trujillo', 'Laredo', 'Trujillo'],
    ]);
  });
  it('los 25 departamentos tienen al menos una universidad en esta lista', () => {
    for (const d of NOMBRES_DE_DEPARTAMENTOS) expect(filas.filter((f) => f.departamento === d).length, d).toBeGreaterThan(0);
  });
});

describe('cargarUniversidades', () => {
  it('ordena por departamento y nombre (localeCompare «es») y no pierde ni cambia filas', () => {
    const lista = cargarUniversidades();
    expect(lista).toHaveLength(105);
    const clave = (u) => `${u.departamento}\u0000${u.nombre}`;
    const esperado = [...lista].sort((a, b) => a.departamento.localeCompare(b.departamento, 'es') || a.nombre.localeCompare(b.nombre, 'es'));
    expect(lista.map(clave)).toEqual(esperado.map(clave));
    expect(lista.map((u) => u.nombre).sort()).toEqual(filas.map((f) => f.nombre).sort());
  });
});

describe('docs/FUENTES.md', () => {
  const doc = readFileSync('docs/FUENTES.md', 'utf8');
  it('anota la geometría del mapa: Natural Earth, dominio público, y que no es cartografía oficial', () => {
    for (const t of ['Natural Earth', 'dominio público', 'peru-departamentos.json', 'no cartografía oficial']) expect(doc, t).toContain(t);
  });
  it('anota URL, fecha de acceso, fecha de la página, las cifras y las limitaciones', () => {
    for (const t of ['https://www.sunedu.gob.pe/lista-de-universidades-licenciadas/', '02/12/2026', '25/08/2026', '105 filas', '107', 'escuelas de posgrado', 'qué carreras ofrece', 'institutos técnicos', 'no ofrece descarga', 'Mariscal Nieto/Moquegua', 'Laredo/Trujillo']) expect(doc, t).toContain(t);
  });
});
