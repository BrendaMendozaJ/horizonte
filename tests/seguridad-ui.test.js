// Reglas de seguridad del código del navegador (ARQUITECTURA y CLAUDE.md), vigiladas por prueba.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const archivos = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
const fuentes = archivos('src').filter((f) => /\.(jsx?|css|html)$/.test(f));

describe('código de la interfaz (src/)', () => {
  it('hay archivos que revisar', () => {
    expect(fuentes.length).toBeGreaterThan(5);
  });
  it('nunca inserta HTML crudo', () => {
    for (const f of fuentes) expect(readFileSync(f, 'utf8'), f).not.toMatch(/dangerouslySetInnerHTML|\.innerHTML|insertAdjacentHTML/);
  });
  it('no guarda la conversación en el navegador', () => {
    for (const f of fuentes) expect(readFileSync(f, 'utf8'), f).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie/);
  });
  it('no usa variables VITE_* ni credenciales', () => {
    for (const f of fuentes) {
      const t = readFileSync(f, 'utf8');
      expect(t, f).not.toMatch(/VITE_|import\.meta\.env|AWS_|BEDROCK|secret|apiKey/i);
    }
  });
  // Las ÚNICAS direcciones externas permitidas son los enlaces de «Dónde mirar» (Explorar): son <a href> que la persona abre por su cuenta,
  // fuera de Horizonte. La interfaz sigue sin pedirle nada a otro servidor.
  const ENLACES_PERMITIDOS = ['https://www.tuni.pe/', 'https://www.gob.pe/institucion/sunedu/pages/11262-consultar-si-una-universidad-esta-licenciada-por-la-sunedu'];
  it('solo habla con la propia API (/api/...), nunca con otros servidores', () => {
    for (const f of fuentes.filter((x) => x.endsWith('.js') || x.endsWith('.jsx'))) {
      const texto = readFileSync(f, 'utf8');
      for (const url of texto.match(/https?:\/\/(?!www\.w3\.org)[^\s'"`)<>]+/g) ?? []) {
        expect(f.replaceAll('\\', '/') ==='src/textos.js' && ENLACES_PERMITIDOS.includes(url), `${f}: ${url}`).toBe(true); // Windows usa «\» en las rutas
      }
      // Ninguna petición sale a otro servidor: solo rutas /api/... del propio sitio
      expect(texto, f).not.toMatch(/\b(?:fetch|axios\.\w+|import)\(\s*['"`]https?:|new\s+(?:WebSocket|EventSource)\(|XMLHttpRequest|sendBeacon/);
    }
  });
  it('los enlaces externos de «Dónde mirar» son solo esos dos y se abren fuera, sin pasar datos (rel noopener noreferrer, target _blank)', () => {
    const textos = readFileSync('src/textos.js', 'utf8');
    for (const u of ENLACES_PERMITIDOS) expect(textos).toContain(u);
    const explorar = readFileSync('src/componentes/Explorar.jsx', 'utf8');
    expect(explorar).toContain('target="_blank"');
    expect(explorar).toContain('rel="noopener noreferrer"');
    for (const url of ENLACES_PERMITIDOS) expect(url).not.toMatch(/[?#]/); // sin parámetros: no viaja nada de la persona
  });
});
