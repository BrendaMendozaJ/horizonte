// Caso nuevo de la evaluación: "todo vacío" (la estudiante responde "no se" a todo). Corre en modo simulado y con IA real (npm run eval).
// Aquí solo se prueba con el modelo simulado y con clientes falsos: nada de esto es una prueba de IA real.
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { leerArgumentos } from '../scripts/eval/argumentos.js';
import { CASO_SOLO_TEXTO, CASO_TODO_VACIO, leerFilasPerfiles } from '../scripts/eval/casos.js';
import { checksDeVacio, ejecutarEvaluacion, leerCarrerasCsv } from '../scripts/eval/ejecutar.js';
import { renderLectura, resumenConsola } from '../scripts/eval/informe.js';
import { catalogo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

const filas = leerFilasPerfiles();
const opciones = (extra = {}) => ({ simulado: true, solo: null, genero: false, adversos: false, vacio: null, tope: 0.5, tarifaEntrada: 0.15, tarifaSalida: 0.6, modeloId: null, region: null, ...extra });
const correr = (extra = {}, fabrica = async () => crearModeloSimulado({ catalogo }), filasAUsar = filas) => ejecutarEvaluacion({ catalogo, ejemplos, filas: filasAUsar, fabricaModelo: fabrica, opciones: opciones(extra) });
const csv = leerCarrerasCsv();

describe('argumentos', () => {
  it('sin --solo los casos "sin datos" (todo vacío y solo texto libre) corren siempre; con --solo hay que pedirlo con --vacio', () => {
    expect(leerArgumentos([]).vacio).toBe(true);
    expect(leerArgumentos(['--solo', 'P03']).vacio).toBe(false);
    expect(leerArgumentos(['--solo', 'P03', '--vacio']).vacio).toBe(true);
    expect(leerArgumentos(['--vacio']).vacio).toBe(true);
  });
});

describe('caso "todo vacío" en modo simulado', () => {
  it('corre sin --solo, queda en resultado.vacio y todas sus comprobaciones pasan', async () => {
    const r = await correr({ solo: ['P03'], vacio: true });
    expect(r.vacio).toBeTruthy();
    expect(r.vacio.id).toBe('VACIO');
    expect(r.vacio.final).toBe('confirmar');
    expect(r.vacio.checks.filter((c) => !c.ok)).toEqual([]);
    expect(r.vacio.checks.length).toBeGreaterThanOrEqual(8);
    expect(r.perfiles).toHaveLength(1); // no se mezcla con los 10 perfiles
  });
  it('las rutas: 3, de 3 áreas distintas según el CSV, y el porqué es el del código', async () => {
    const { vacio } = await correr({ solo: ['P03'], vacio: true });
    expect(vacio.rutas).toHaveLength(3);
    expect(new Set(vacio.rutas.map((x) => csv.get(x.id).area)).size).toBe(3);
    expect(new Set(vacio.rutas.map((x) => csv.get(x.id).tipo)).size).toBeGreaterThan(1);
    for (const x of vacio.rutas) {
      expect(x.origenDelPorque).toBe('plantilla');
      expect(x.porque).toBe(`Es una idea para que veas cómo es el área de ${csv.get(x.id).area}.`);
    }
    expect(vacio.sinDatos).toBe(true);
  });
  it('se contesta "no se" a todo; el perfil extraído queda vacío y las rutas no llamaron al modelo', async () => {
    const { vacio } = await correr({ solo: ['P03'], vacio: true });
    expect(vacio.conversacion.filter((m) => m.rol === 'estudiante').every((m) => m.texto === CASO_TODO_VACIO.mensaje)).toBe(true);
    expect(vacio.extraccion.perfil).toMatchObject({ intereses: [], interesesLibres: [], fortalezas: [], notas: {} });
    expect(vacio.llamadasEnRutas).toBe(0);
    expect(vacio.rutasIgualesEnDosPedidos).toBe(true);
  });
  it('sin --solo corre junto con los 10 perfiles y aparece en el resumen y en lectura.md', async () => {
    const r = await correr({ vacio: null });
    expect(r.perfiles).toHaveLength(10);
    expect(r.vacio.checks.every((c) => c.ok)).toBe(true);
    expect(resumenConsola(r)).toMatch(/VACIO .*comprobaciones: \d+\/\d+/);
    const md = renderLectura(r);
    expect(md).toContain('Todo vacío');
    expect(md).toContain(CASO_TODO_VACIO.mensaje);
  });
  it('con --solo P03 y sin --vacio no corre', async () => {
    const r = await correr({ solo: ['P03'], vacio: false });
    expect(r.vacio).toBe(null);
  });
});

describe('con IA (cliente falso): el mismo caso, sin llamar a Bedrock', () => {
  it('2 turnos del modelo y 0 llamadas para las rutas', async () => {
    const tema = (t) => usar('tema_de_la_pregunta', { tema: t });
    const cliente = clienteFalso([tema('cursos'), tema('fortalezas'), tema('cursos'), tema('fortalezas'), tema('presupuesto')]); // los 2 primeros son de «todo vacío»; el resto, de «solo texto libre»
    const r = await correr({ solo: ['P03'], vacio: true, simulado: false }, async (log) => crearAgente({ converse: cliente.converse, catalogo, registrar: (m) => log({ evento: 'modelo', ...m }) }), []); // sin perfiles: solo el caso vacío usa el guion
    expect(r.meta.modo).toBe('bedrock');
    expect(r.vacio.checks.filter((c) => !c.ok)).toEqual([]);
    expect(r.vacio.uso.llamadas).toBe(2);
    expect(r.vacio.llamadasEnRutas).toBe(0);
  });
  it('si el modelo INVENTA un interés para quien dijo "no se", la comprobación lo marca', async () => {
    const cliente = clienteFalso([usar('guardar_perfil', { interesesLibres: ['programar videojuegos'], intereses: ['programar'] }), usar('tema_de_la_pregunta', { tema: 'cursos' }), usar('tema_de_la_pregunta', { tema: 'fortalezas' })]);
    const r = await correr({ solo: ['P03'], vacio: true, simulado: false }, async () => crearAgente({ converse: cliente.converse, catalogo }), []);
    const c = r.vacio.checks.find((x) => x.id === 'no_inventa_intereses');
    expect(c.ok).toBe(false);
    expect(c.detalle).toContain('programar');
  });
});

describe('las comprobaciones saben fallar', () => {
  const rutaDe = (id, extra = {}) => ({ id, nivel: 'para explorar', interesesCoinciden: [], origenDelPorque: 'plantilla', porque: `Es una idea para que veas cómo es el área de ${csv.get(id).area}.`, porqueHoja: 'x', ojo: [], siguientePaso: `paso ${id}`, preguntasParaCasa: [], presupuesto: null, ...extra });
  const bueno = () => ({
    id: 'VACIO', errores: [], uso: { errores: 0, llamadas: 2 }, final: 'confirmar', conversacion: [{ rol: 'estudiante', texto: 'no se' }], porque: [], crudo: [], antesDeElegir: ['aviso'],
    extraccion: { perfil: { intereses: [], interesesLibres: [], fortalezas: [], notas: {}, presupuesto: null } },
    rutas: [rutaDe('C31'), rutaDe('C16'), rutaDe('C21')], sinCoincidencias: true, sinDatos: true, llamadasEnRutas: 0, rutasIgualesEnDosPedidos: true,
    preguntas: { mostradasEntrevista: 3, mostradas: 3, temas: ['intereses', 'cursos', 'fortalezas'], respuestasNoSe: 2, seguimientosEntrevista: 0 },
  });
  const falla = (res) => checksDeVacio(res, csv).filter((c) => !c.ok).map((c) => c.id);
  it('el caso bueno pasa todo', () => expect(falla(bueno())).toEqual([]));
  it('❌ dos rutas de la misma área', () => {
    const r = bueno();
    r.rutas = [rutaDe('C01'), rutaDe('C02'), rutaDe('C16')];
    expect(falla(r)).toContain('tres_areas_distintas');
  });
  it('❌ las 3 del mismo tipo', () => {
    const r = bueno();
    r.rutas = [rutaDe('C16'), rutaDe('C21'), rutaDe('C05')]; // todas universitarias
    expect(falla(r)).toContain('mezcla_de_tipos');
  });
  it('❌ menos de 3 rutas o error', () => {
    const r = bueno();
    r.rutas = [rutaDe('C31'), rutaDe('C16')];
    expect(falla(r)).toContain('tres_rutas');
    expect(falla({ ...bueno(), rutas: null, errores: [{ donde: 'rutas', status: 502 }] })).toContain('tres_rutas');
  });
  it('❌ porqué que no es el del código, o que nombra un interés', () => {
    const r = bueno();
    r.rutas[0] = rutaDe('C31', { porque: 'Te gusta la música.', origenDelPorque: 'ia' });
    expect(falla(r)).toContain('porque_del_codigo');
  });
  it('❌ si las rutas llamaron al modelo o cambian entre pedidos', () => {
    expect(falla({ ...bueno(), llamadasEnRutas: 1 })).toContain('rutas_sin_llamar_al_modelo');
    expect(falla({ ...bueno(), rutasIgualesEnDosPedidos: false })).toContain('determinista');
  });
  it('❌ si falta la señal sinDatos o aparece una coincidencia de interés', () => {
    expect(falla({ ...bueno(), sinDatos: false })).toContain('senal_sin_datos');
    const r = bueno();
    r.rutas[1] = rutaDe('C16', { interesesCoinciden: ['negocios'] });
    expect(falla(r)).toContain('sin_coincidencias_inventadas');
  });
  it('❌ si insiste con la pregunta de intereses o pasa de 7 preguntas', () => {
    const r = bueno();
    r.preguntas = { ...r.preguntas, temas: ['intereses', 'intereses', 'cursos'], mostradasEntrevista: 8 };
    expect(falla(r)).toEqual(expect.arrayContaining(['no_repite_intereses', 'maximo_7_preguntas']));
  });
});

describe('caso "solo texto libre" (música): sin etiquetas ni cursos fuertes ni fortalezas', () => {
  it('corre junto con el de "todo vacío", queda en resultado.soloTexto y todas sus comprobaciones pasan', async () => {
    const r = await correr({ solo: ['P03'], vacio: true });
    expect(r.soloTexto).toBeTruthy();
    expect(r.soloTexto.id).toBe(CASO_SOLO_TEXTO.id);
    expect(r.soloTexto.final).toBe('confirmar');
    expect(r.soloTexto.checks.filter((c) => !c.ok)).toEqual([]);
    expect(r.soloTexto.checks.length).toBeGreaterThanOrEqual(10);
  });
  it('3 rutas de 3 áreas distintas (según el CSV), ninguna llamada a la IA en las rutas y NO ordenadas por id (no son C01, C27, C02)', async () => {
    const { soloTexto: v } = await correr({ solo: ['P03'], vacio: true });
    expect(v.rutas).toHaveLength(3);
    expect(new Set(v.rutas.map((x) => csv.get(x.id).area)).size).toBe(3);
    expect(v.rutas.map((x) => x.id)).not.toEqual(['C01', 'C27', 'C02']);
    expect(csv.get(v.rutas[0].id).area).not.toBe('Tecnología');
    expect(v.llamadasEnRutas).toBe(0);
    expect(v.sinDatos).toBe(true);
  });
  it('lo que escribió se queda como texto libre y «Antes de elegir» lo dice una sola vez, con sus palabras', async () => {
    const { soloTexto: v } = await correr({ solo: ['P03'], vacio: true });
    expect(v.extraccion.perfil.interesesLibres.map((x) => x.toLowerCase())).toContain('música');
    expect(v.extraccion.perfil.intereses).toEqual([]);
    const lineas = v.antesDeElegir.filter((a) => a.startsWith('Dijiste que te interesan'));
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toContain('«música»');
  });
  it('no repite la pregunta de intereses (ya contestó con una palabra con contenido)', async () => {
    const { soloTexto: v } = await correr({ solo: ['P03'], vacio: true });
    expect(v.preguntas.temas.filter((t) => t === 'intereses')).toHaveLength(1); // solo el saludo
  });
  it('aparece en el resumen y en lectura.md; con --solo sin --vacio no corre', async () => {
    const r = await correr({ solo: ['P03'], vacio: true });
    expect(resumenConsola(r)).toMatch(/SOLO_TEXTO .*comprobaciones: \d+\/\d+/);
    expect(renderLectura(r)).toContain('Solo texto libre');
    expect((await correr({ solo: ['P03'], vacio: false })).soloTexto).toBe(null);
  });
  it('si el modelo INVENTA la etiqueta "medios" para quien escribió "música", el servidor la descarta y el caso sigue pasando sus comprobaciones', async () => {
    const tema = (t) => usar('tema_de_la_pregunta', { tema: t });
    // "todo vacío" usa 2 turnos del guion; "solo texto libre" empieza con un perfil inventado y luego pide temas
    const cliente = clienteFalso([tema('cursos'), tema('fortalezas'), usar('guardar_perfil', { intereses: ['medios'], interesesLibres: ['música'] }), tema('cursos'), tema('fortalezas'), tema('presupuesto'), tema('preferencia')]);
    const r = await correr({ solo: ['P03'], vacio: true, simulado: false }, async () => crearAgente({ converse: cliente.converse, catalogo }), []);
    expect(r.vacio.final).toBe('confirmar');
    expect(r.soloTexto.extraccion.perfil.intereses).toEqual([]);
    expect(r.soloTexto.extraccion.perfil.interesesLibres).toEqual(['música']);
    expect(r.soloTexto.checks.filter((c) => !c.ok)).toEqual([]);
  });
});

describe('checksDeVacio con el caso "solo texto libre"', () => {
  const rutaDe = (id) => ({ id, nivel: 'para explorar', interesesCoinciden: [], origenDelPorque: 'plantilla', porque: `Es una idea para que veas cómo es el área de ${csv.get(id).area}.`, porqueHoja: 'x', ojo: [], siguientePaso: `paso ${id}`, preguntasParaCasa: [], presupuesto: null });
  const bueno = () => ({
    id: 'SOLO_TEXTO', errores: [], uso: { errores: 0, llamadas: 2 }, final: 'confirmar', conversacion: [{ rol: 'estudiante', texto: CASO_SOLO_TEXTO.mensaje }], porque: [], crudo: [],
    antesDeElegir: ['Dijiste que te interesan «música». Horizonte todavía no tiene rutas ligadas a eso en su catálogo: pregunta en cada institución.', 'aviso'],
    extraccion: { perfil: { intereses: [], interesesLibres: ['música'], fortalezas: [], notas: {}, presupuesto: null } },
    rutas: [rutaDe('C31'), rutaDe('C16'), rutaDe('C21')], sinCoincidencias: true, sinDatos: true, llamadasEnRutas: 0, rutasIgualesEnDosPedidos: true,
    preguntas: { mostradasEntrevista: 2, mostradas: 2, temas: ['intereses', 'cursos'], respuestasNoSe: 1, seguimientosEntrevista: 0 },
  });
  const falla = (res) => checksDeVacio(res, csv, CASO_SOLO_TEXTO).filter((c) => !c.ok).map((c) => c.id);
  it('el caso bueno pasa todo (su texto libre "música" no se cuenta como inventado)', () => expect(falla(bueno())).toEqual([]));
  it('❌ si trae una etiqueta o un texto libre que ella no dijo', () => {
    const a = bueno();
    a.extraccion.perfil.intereses = ['medios'];
    expect(falla(a)).toContain('no_inventa_intereses');
    const b = bueno();
    b.extraccion.perfil.interesesLibres = ['música', 'programar videojuegos'];
    expect(falla(b)).toContain('no_inventa_intereses');
  });
  it('❌ si falta la línea honesta de «Antes de elegir», o sale dos veces, o no lleva sus palabras', () => {
    const a = bueno();
    a.antesDeElegir = ['aviso'];
    expect(falla(a)).toContain('linea_de_texto_libre');
    const b = bueno();
    b.antesDeElegir = [b.antesDeElegir[0], b.antesDeElegir[0]];
    expect(falla(b)).toContain('linea_de_texto_libre');
    const c = bueno();
    c.antesDeElegir = ['Dijiste que te interesan «otra cosa». Horizonte todavía no tiene rutas…'];
    expect(falla(c)).toContain('linea_de_texto_libre');
  });
  it('❌ si las rutas son las del orden por id (todas de Tecnología) o de la misma área', () => {
    const a = bueno();
    a.rutas = [rutaDe('C01'), rutaDe('C27'), rutaDe('C02')];
    expect(falla(a)).toContain('tres_areas_distintas');
  });
  it('en el caso "todo vacío" la línea sigue sin deber aparecer', () => {
    const v = { ...bueno(), id: 'VACIO', extraccion: { perfil: { intereses: [], interesesLibres: [], fortalezas: [], notas: {} } } };
    expect(checksDeVacio(v, csv).filter((c) => !c.ok).map((c) => c.id)).toContain('sin_coincidencias_inventadas');
  });
});
