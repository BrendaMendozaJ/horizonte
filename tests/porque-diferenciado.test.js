// Si las 3 tarjetas "para explorar" tendrían exactamente el mismo porqué, cada una suma dos datos reales de SU ruta en el catálogo (el área y la duración).
import { describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { armarRutas } from '../backend/dominio/rutas.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

// Un perfil con UN curso fuerte (Educación para el Trabajo AD) y sin coincidencias de interés: las 3 salen "para explorar" apuntando al mismo curso, con el mismo porqué.
const soloTexto = { ...perfilVacio(), interesesLibres: ['música'], notas: { 'Educación para el Trabajo': 'AD' }, confirmado: true };
const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
const rutasDe = async (perfil) => (await api.rutas({ perfil })).cuerpo.rutas;
const años = (n) => (n === 1 ? '1 año' : `${n} años`);

describe('porqués idénticos en "para explorar"', () => {
  it('sin el arreglo serían idénticos (el caso de partida)', () => {
    const { candidatas } = seleccionarRutas(catalogo, soloTexto);
    expect(candidatas.every((c) => c.motivoExplorar === 'cursos' && c.evidencia.nivel === 'para explorar')).toBe(true);
  });

  it('con 3 porqués iguales, cada tarjeta suma el área y la duración de SU ruta, tal como están en el catálogo', async () => {
    const rutas = await rutasDe(soloTexto);
    expect(rutas).toHaveLength(3);
    // tantos porqués distintos como combinaciones distintas de área y duración (si dos rutas comparten ambas, comparten el dato, no se inventa otro)
    expect(new Set(rutas.map((r) => r.porque)).size).toBe(new Set(rutas.map((r) => `${r.catalogo.area}|${r.catalogo.duracionAnios}`)).size);
    expect(new Set(rutas.map((r) => r.porque)).size).toBeGreaterThan(1);
    for (const r of rutas) {
      const c = catalogo.porId.get(r.id);
      expect(r.porque).toContain(`área de ${c.area}`);
      expect(r.porque).toContain(años(c.duracionAnios));
      expect(r.porque).toMatch(/^Todavía sabemos poco de lo que te interesa\. Aparece porque se relaciona con Educación para el Trabajo, un curso en el que tienes AD\./); // el texto base no cambia
      expect(r.origen).toEqual({ porque: 'plantilla' });
    }
  });

  it('la hoja para casa también se diferencia, en primera persona y sin notas', async () => {
    const rutas = await rutasDe(soloTexto);
    for (const r of rutas) {
      const c = catalogo.porId.get(r.id);
      expect(r.porqueHoja).toContain(`área de ${c.area}`);
      expect(r.porqueHoja).toContain(años(c.duracionAnios));
      expect(r.porqueHoja).not.toMatch(/Matemática|AD|nota/);
    }
  });

  it('no inventa nada: lo agregado sale solo del área y la duración del CSV', async () => {
    const rutas = await rutasDe(soloTexto);
    for (const r of rutas) {
      const c = catalogo.porId.get(r.id);
      const agregado = r.porque.slice(r.porque.indexOf(' Es del área')).trim();
      expect(agregado).toBe(`Es del área de ${c.area} y dura ${años(c.duracionAnios)}.`);
    }
  });

  it('P10 (las 3 apuntan al mismo curso fuerte, Arte y Cultura A): el texto base es el mismo y ahora cada tarjeta suma su área y su duración', async () => {
    const rutas = await rutasDe({ ...ejemplo('P10'), confirmado: true });
    expect(new Set(rutas.map((r) => r.porque.split(' Es del área')[0])).size).toBe(1); // antes: tres tarjetas iguales
    for (const r of rutas) {
      const c = catalogo.porId.get(r.id);
      expect(r.porque).toContain(`Es del área de ${c.area} y dura ${c.duracionAnios} años.`);
    }
    expect(new Set(rutas.map((r) => r.porque)).size).toBeGreaterThan(1);
  });

  it('si los porqués YA son distintos (perfil vacío: una idea por área), no se toca nada', async () => {
    const rutas = await rutasDe({ ...perfilVacio(), confirmado: true });
    expect(new Set(rutas.map((r) => r.porque)).size).toBe(3);
    expect(rutas.map((r) => r.porque).join(' ')).not.toMatch(/ y dura /);
  });

  it('las rutas "con evidencia" (P01 a P09) no cambian', async () => {
    for (const id of ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09']) {
      const rutas = await rutasDe({ ...ejemplo(id), confirmado: true });
      expect(rutas.map((r) => r.porque).join(' '), id).not.toMatch(/ y dura /);
    }
  });

  it('rutas "con evidencia" con el mismo porqué NO se tocan (solo se diferencian las "para explorar")', () => {
    const perfil = { ...perfilVacio(), intereses: ['tecnología'], confirmado: true };
    const { candidatas } = seleccionarRutas(catalogo, perfil);
    expect(candidatas.every((c) => c.evidencia.nivel === 'con evidencia')).toBe(true);
    const rutas = armarRutas(catalogo, candidatas, candidatas.map((c) => ({ id: c.carrera.id })), perfil);
    expect(new Set(rutas.map((r) => r.porque)).size).toBe(1); // idénticos…
    expect(rutas.map((r) => r.porque).join(' ')).not.toMatch(/ y dura /); // …y sin cambios
  });

  it('solo cuando las TRES son iguales: con dos iguales y una distinta no se agrega nada', () => {
    const perfil = { ...soloTexto };
    const { candidatas } = seleccionarRutas(catalogo, perfil);
    const distinta = [{ ...candidatas[0] }, { ...candidatas[1] }, { ...candidatas[2], motivoExplorar: 'area' }];
    const rutas = armarRutas(catalogo, distinta, distinta.map((c) => ({ id: c.carrera.id })), perfil);
    expect(new Set(rutas.map((r) => r.porque)).size).toBe(2);
    expect(rutas.map((r) => r.porque).join(' ')).not.toMatch(/ y dura /);
  });

  it('no se agrega a un porqué escrito por la IA', () => {
    const perfil = { ...ejemplo('P03'), confirmado: true };
    const { candidatas } = seleccionarRutas(catalogo, perfil);
    const rutas = armarRutas(catalogo, candidatas, candidatas.map((c) => ({ id: c.carrera.id })), perfil);
    expect(rutas.every((r) => r.origen.porque === 'plantilla')).toBe(true); // sin texto de la IA todas son plantilla…
    const conIa = armarRutas(catalogo, candidatas, candidatas.map((c) => ({ id: c.carrera.id, porque: `Dijiste que te interesa ${c.evidencia.interesesCoinciden[0]}. ${c.carrera.nombre} tiene que ver con ese tema.` })), perfil);
    for (const r of conIa) if (r.origen.porque === 'ia') expect(r.porque).not.toMatch(/ y dura /);
  });

  it('duración de 1 año en singular', () => {
    const carreras = catalogo.carreras.map((c) => ({ ...c, duracionAnios: 1 }));
    const uno = { ...catalogo, carreras, porId: new Map(carreras.map((c) => [c.id, c])) };
    const perfil = { ...soloTexto };
    const { candidatas } = seleccionarRutas(uno, perfil);
    const rutas = armarRutas(uno, candidatas, candidatas.map((c) => ({ id: c.carrera.id })), perfil);
    expect(rutas[0].porque).toMatch(/ y dura 1 año\.$/);
  });
});
