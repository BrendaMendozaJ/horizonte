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
  it('solo habla con la propia API (/api/...), nunca con otros servidores', () => {
    for (const f of fuentes.filter((x) => x.endsWith('.js') || x.endsWith('.jsx'))) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
    }
  });
});
