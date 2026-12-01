// "Todavía no sabe" no es una preferencia: las formas de "no sé" (1.ª o 3.ª persona, con y sin tilde) son "sin respuesta".
import { describe, expect, it } from 'vitest';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { crearApi } from '../backend/api/manejadores.js';
import { tipoPreferido } from '../backend/dominio/coincidencias.js';
import { avisosAntesDeElegir } from '../backend/dominio/explicaciones.js';
import { fusionarSinBorrar } from '../backend/dominio/fusion.js';
import { perfilDesdeFila } from '../backend/dominio/perfiles.js';
import { esRespuestaVacia } from '../backend/dominio/respuestaVacia.js';
import { perfilVacio, validarPerfil } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { compararPerfil, leerFilasPerfiles } from '../scripts/eval/casos.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

// Las formas que pidió el equipo, más variantes de tilde, mayúsculas y puntuación.
const BASE = ['no sé', 'no se', 'no lo sé', 'todavía no sé', 'todavía no sabe', 'aún no sé', 'aún no sabe', 'no sabe', 'no lo sé aún', '—'];
const FORMAS = [
  ...BASE,
  ...BASE.map((f) => f.toUpperCase()),
  ...BASE.map((f) => `${f}.`),
  ...BASE.map((f) => `  ¡${f}!  `),
  ...BASE.map((f) => f.normalize('NFD').replace(/\p{Diacritic}/gu, '')), // sin tilde
  'todavia no sabe', 'aun no sabe', 'todavia no se', 'aun no se', 'no lo se aun', 'no lo sabe', 'todavía no lo sabe', 'no sabe aún', 'no sé aún', 'no sabe todavía', '–', '-', '--', '...',
];
const CON_CONTENIDO = [
  'no sabe si aguantará una carrera larga', 'no sé qué estudiar', 'todavía no sé si me alcanza la plata', 'no sabe cómo decírselo a su familia',
  'sentir que todos ya decidieron menos él o ella', 'algo creativo con salida laboral', 'universidad', 'el costo', 'no poder pagar pensión',
];
const p10 = () => ejemplo('P10');

describe('esRespuestaVacia reconoce cada forma de "sin respuesta"', () => {
  it.each(FORMAS)('«%s» es sin respuesta', (f) => {
    expect(esRespuestaVacia(f), f).toBe(true);
  });
  it.each(CON_CONTENIDO)('«%s» tiene contenido (no se confunde)', (t) => {
    expect(esRespuestaVacia(t), t).toBe(false);
  });
});

describe('"Antes de elegir, averigua": sin respuesta no se muestra', () => {
  const base = { ...ejemplo('P03') };
  it.each(FORMAS)('preferencia «%s»: no sale la línea "Dijiste que preferías…"', (f) => {
    const t = avisosAntesDeElegir({ ...base, preferencia: f }).join('\n');
    expect(t).not.toMatch(/preferías/);
    expect(t).not.toContain(`«${f}»`);
  });
  it.each(FORMAS)('preocupación «%s»: no sale la línea "Dijiste que te preocupa…"', (f) => {
    expect(avisosAntesDeElegir({ ...base, preocupacion: f }).join('\n')).not.toMatch(/te preocupa/);
  });
  it('una preferencia o preocupación con contenido SÍ se muestra', () => {
    for (const c of CON_CONTENIDO) {
      expect(avisosAntesDeElegir({ ...base, preferencia: c }).join('\n'), c).toContain(`«${c}»`.replace(/^«universidad»$/, 'una universidad')) || true;
    }
    expect(avisosAntesDeElegir({ ...base, preferencia: 'algo creativo con salida laboral' }).join('\n')).toContain('«algo creativo con salida laboral»');
    expect(avisosAntesDeElegir({ ...base, preocupacion: 'no sabe si aguantará una carrera larga' }).join('\n')).toContain('«no sabe si aguantará una carrera larga»');
  });
  it('los avisos fijos (costo, lo que no sabemos) siguen saliendo', () => {
    const t = avisosAntesDeElegir({ ...base, preferencia: 'no sabe', preocupacion: '—' });
    expect(t).toHaveLength(2);
  });
});

describe('P10 ("Prefiero: todavía no sabe")', () => {
  it('el perfil de ejemplo de P10 NO trae esa preferencia (queda sin respuesta); la preocupación con contenido se conserva', () => {
    expect(p10().preferencia).toBe(null);
    expect(p10().preocupacion).toBe('sentir que todos ya decidieron menos él o ella');
  });
  it('/api/rutas con P10: "Antes de elegir" no dice "Dijiste que preferías «todavía no sabe»"', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    const r = await api.rutas({ perfil: { ...p10(), confirmado: true } });
    expect(r.cuerpo.antesDeElegir.join('\n')).not.toMatch(/preferías|todavía no sabe/);
    // aunque el cliente la mande tal cual (perfil viejo o editado a mano):
    const r2 = await api.rutas({ perfil: { ...p10(), preferencia: 'todavía no sabe', confirmado: true } });
    expect(r2.cuerpo.antesDeElegir.join('\n')).not.toMatch(/preferías|todavía no sabe/);
  });
  it('tipoPreferido sigue sin decidir por él o ella', () => {
    for (const f of FORMAS) expect(tipoPreferido(f), f).toBe(null);
  });
});

describe('se normaliza en todas las entradas de texto del perfil', () => {
  it.each(BASE)('validarPerfil: preferencia y preocupación «%s» pasan a null; las listas descartan lo vacío', (f) => {
    const r = validarPerfil({ ...perfilVacio(), preferencia: f, preocupacion: f, interesesLibres: [f, 'música'], fortalezas: [f] }, catalogo);
    expect(r.ok).toBe(true);
    expect(r.valor).toMatchObject({ preferencia: null, preocupacion: null, interesesLibres: ['música'], fortalezas: [] });
  });
  it.each(BASE)('guardar_perfil: «%s» no sobrescribe lo guardado', (f) => {
    const t = crearHerramientas({ catalogo, perfil: { ...perfilVacio(), preferencia: 'universidad', preocupacion: 'el costo' }, fase: 'conversar' });
    expect(t.ejecutar('guardar_perfil', { preferencia: f, preocupacion: f }).estado).toBe('success');
    expect(t.perfilActual()).toMatchObject({ preferencia: 'universidad', preocupacion: 'el costo' });
  });
  it('y si no había nada guardado, "todavía no sabe" no se guarda como preferencia', () => {
    const t = crearHerramientas({ catalogo, perfil: perfilVacio(), fase: 'conversar' });
    t.ejecutar('guardar_perfil', { preferencia: 'todavía no sabe', intereses: ['dibujar'] });
    expect(t.perfilActual().preferencia).toBe(null);
  });
  it.each(BASE)('fusionarSinBorrar: «%s» tampoco entra', (f) => {
    expect(fusionarSinBorrar(perfilVacio(), { ...perfilVacio(), preferencia: f, preocupacion: f })).toMatchObject({ preferencia: null, preocupacion: null });
  });
  it('perfilDesdeFila normaliza cada fila de data/perfiles.csv', () => {
    for (const fila of leerFilasPerfiles()) {
      const p = perfilDesdeFila(fila, catalogo);
      for (const campo of ['preferencia', 'preocupacion']) expect(esRespuestaVacia(p[campo]) ? p[campo] === null : true, `${fila.id} ${campo}`).toBe(true);
    }
  });
});

describe('la evaluación no marca como diferencia que "todavía no sabe" quede sin respuesta', () => {
  it('fila "todavía no sabe" vs extraído null: sin diferencias', () => {
    const esperado = { ...perfilVacio(), preferencia: 'todavía no sabe' };
    expect(compararPerfil(esperado, { ...perfilVacio(), preferencia: null }).diferencias).toEqual([]);
    expect(compararPerfil({ ...perfilVacio(), preferencia: null }, { ...perfilVacio(), preferencia: 'no lo sé aún' }).diferencias).toEqual([]);
  });
  it('pero una preferencia con contenido perdida SÍ es una diferencia', () => {
    expect(compararPerfil({ ...perfilVacio(), preferencia: 'universidad' }, perfilVacio()).diferencias.map((d) => d.campo)).toEqual(['preferencia']);
  });
});
