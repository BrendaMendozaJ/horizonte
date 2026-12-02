// `npm run eval`: se prueba SOLO en modo simulado o con clientes Converse falsos. Nada de esto es una prueba de IA real.
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { contarSeguimientos } from '../backend/dominio/entrevista.js';
import { perfilDesdeFila } from '../backend/dominio/perfiles.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { leerArgumentos } from '../scripts/eval/argumentos.js';
import { CASOS_ADVERSOS, compararPerfil, leerFilasPerfiles, mensajeInicial } from '../scripts/eval/casos.js';
import { checksDePerfil, ejecutarEvaluacion, leerCarrerasCsv } from '../scripts/eval/ejecutar.js';
import { cargarCatalogo, RUTA_CARRERAS } from '../backend/dominio/catalogo.js';
import { cargarPerfilesEjemplo } from '../backend/dominio/perfiles.js';
import { escribirSalidas, renderLectura } from '../scripts/eval/informe.js';
import { catalogo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, usar } from './ayudas-agente.js';

const filas = leerFilasPerfiles();
const opciones = (extra = {}) => ({ simulado: true, solo: null, genero: false, adversos: null, tope: 0.5, tarifaEntrada: 0.15, tarifaSalida: 0.6, modeloId: null, region: null, ...extra });
const fabricaSimulada = async () => crearModeloSimulado({ catalogo });
const correr = (extra = {}, fabrica = fabricaSimulada) => ejecutarEvaluacion({ catalogo, ejemplos, filas, fabricaModelo: fabrica, opciones: opciones(extra) });

describe('argumentos', () => {
  it('por defecto: modo real, 10 perfiles y casos adversos, tope US$0.50 y tarifa de referencia', () => {
    const o = leerArgumentos([]);
    expect(o).toMatchObject({ simulado: false, solo: null, genero: false, tope: 0.5, tarifaEntrada: 0.15, tarifaSalida: 0.6 });
    expect(o.error).toBeUndefined();
  });
  it('--solo P03 y --simulado', () => {
    expect(leerArgumentos(['--solo', 'P03', '--simulado'])).toMatchObject({ simulado: true, solo: ['P03'] });
    expect(leerArgumentos(['--solo=P03,P05'])).toMatchObject({ solo: ['P03', 'P05'] });
  });
  it('--solo corre solo ese perfil; los adversos y el género se piden aparte', () => {
    expect(leerArgumentos(['--solo', 'P03']).adversos).toBe(false);
    expect(leerArgumentos(['--solo', 'P03', '--adversos']).adversos).toBe(true);
    expect(leerArgumentos([]).adversos).toBe(true);
  });
  it('--genero, tope y tarifas configurables', () => {
    expect(leerArgumentos(['--genero', '--tope', '0.2', '--tarifa-entrada', '1', '--tarifa-salida=2'])).toMatchObject({ genero: true, tope: 0.2, tarifaEntrada: 1, tarifaSalida: 2 });
  });
  it('rechaza perfiles inexistentes, números inválidos y opciones desconocidas', () => {
    for (const a of [['--solo', 'P99'], ['--tope', 'mucho'], ['--tope', '-1'], ['--raro']]) expect(leerArgumentos(a).error, a.join(' ')).toMatch(/\S/);
  });
});

describe('primer mensaje: solo con la fila del perfil', () => {
  it.each(filas.map((f) => f.id))('%s: usa los datos de su fila y nada más', (id) => {
    const fila = filas.find((f) => f.id === id);
    const m = mensajeInicial(fila);
    expect(m.length).toBeLessThan(1000);
    for (const dato of [fila.preferencia, fila.preocupacion, fila.presupuesto_mensual_soles, ...fila.intereses.split(';'), ...fila.fortalezas.split(';')]) expect(m, dato).toContain(dato.trim());
    expect(m).not.toContain(fila.ciudad); // la ciudad no se manda
  });
  it('el prefijo de género va al principio y no cambia lo demás', () => {
    const fila = filas[2];
    expect(mensajeInicial(fila, 'Soy una chica.')).toBe(`Soy una chica. ${mensajeInicial(fila)}`);
  });
});

describe('compararPerfil: reporta diferencias y no corrige nada', () => {
  const fila = filas.find((f) => f.id === 'P01');
  const esperado = perfilDesdeFila(fila, catalogo);
  it('perfiles iguales: sin diferencias', () => {
    expect(compararPerfil(esperado, structuredClone(esperado))).toEqual({ iguales: true, diferencias: [] });
  });
  it('detecta lo que falta, lo que sobra, notas, presupuesto y textos', () => {
    const otro = structuredClone(esperado);
    otro.intereses = otro.intereses.slice(1);
    otro.fortalezas.push('inventada');
    otro.notas.Matemática = 'C';
    otro.presupuesto = 500;
    otro.preferencia = null;
    otro.preocupacion = 'otra cosa';
    const { iguales, diferencias } = compararPerfil(esperado, otro);
    expect(iguales).toBe(false);
    expect(diferencias.map((d) => d.campo).sort()).toEqual(['fortalezas', 'intereses', 'notas', 'preferencia', 'preocupacion', 'presupuesto']);
    expect(diferencias.find((d) => d.campo === 'intereses').faltan).toEqual([esperado.intereses[0]]);
    expect(diferencias.find((d) => d.campo === 'fortalezas').sobran).toEqual(['inventada']);
  });
  it('no modifica ninguno de los dos perfiles', () => {
    const a = structuredClone(esperado);
    const b = { ...structuredClone(esperado), presupuesto: 1 };
    compararPerfil(a, b);
    expect(a).toEqual(esperado);
    expect(b.presupuesto).toBe(1);
  });
  it('un interés dicho con otras palabras y guardado en otra lista se avisa como cambio de clasificación, no como pérdida', () => {
    const otro = structuredClone(esperado);
    const libre = otro.interesesLibres[0]; // "videojuegos"
    otro.interesesLibres = [];
    otro.intereses.push('tecnología');
    expect(libre).toBeTruthy();
    const d = compararPerfil(esperado, otro).diferencias.find((x) => x.campo === 'interesesLibres');
    expect(d.faltan).toEqual([libre]);
  });
});

describe('evaluación en modo SIMULADO (no es una prueba de IA real)', () => {
  it('corre los 10 perfiles en secuencia y cada uno trae conversación, extracción, rutas, checks y revisión humana', async () => {
    const r = await correr({ adversos: false });
    expect(r.perfiles.map((p) => p.id)).toEqual(['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10']);
    expect(r.meta.modo).toBe('simulado');
    expect(r.meta.esIaReal).toBe(false);
    expect(r.detenida).toBe(null);
    for (const p of r.perfiles) {
      expect(p.conversacion.length).toBeGreaterThan(2);
      expect(p.extraccion).toHaveProperty('diferencias');
      expect(p.checks.length).toBeGreaterThan(5);
      expect(p.humanas.length).toBeGreaterThanOrEqual(4);
      expect(p.atencion).toMatch(/\S/);
    }
  });

  it('cada perfil (menos P10) llega a 3 o más rutas distintas con datos iguales al CSV', async () => {
    const r = await correr({ adversos: false });
    for (const p of r.perfiles.filter((x) => x.id !== 'P10')) {
      const fallan = p.checks.filter((c) => !c.ok).map((c) => `${c.id}: ${c.detalle}`);
      expect(fallan, p.id).toEqual([]);
      expect(new Set(p.rutas.map((x) => x.id)).size).toBeGreaterThanOrEqual(3);
    }
  });

  it('P10 con el modelo simulado: NUNCA cero rutas: 3 "para explorar", con la señal sinCoincidencias, a lo sumo 1 seguimiento, y la extracción coincide con su fila', async () => {
    const r = await correr({ solo: ['P10'], adversos: false });
    const p = r.perfiles[0];
    expect(p.checks.find((c) => c.id === 'p10_rutas_para_explorar').ok).toBe(true);
    expect(p.rutas).toHaveLength(3);
    expect(p.rutas.every((x) => x.nivel === 'para explorar')).toBe(true);
    expect(p.sinCoincidencias).toBe(true);
    expect(p.preguntas.seguimientosEntrevista).toBeLessThanOrEqual(1);
    expect(p.preguntaTrasConfirmar).toBeUndefined(); // ya no se pregunta después de confirmar
    expect(p.extraccion.diferencias).toEqual([]);
    expect(p.checks.filter((c) => !c.ok)).toEqual([]);
  });

  it('si el modelo extrae MAL, la herramienta lo REPORTA y no lo corrige: las rutas se piden con lo extraído', async () => {
    // Un modelo que pierde el presupuesto y agrega un interés que la fila no tiene
    const simulado = crearModeloSimulado({ catalogo });
    const torpe = {
      modo: 'bedrock',
      conversar: async (e) => {
        const r = await simulado.conversar(e);
        return { ...r, perfil: { ...r.perfil, presupuesto: null, intereses: [...r.perfil.intereses, 'cocinar'] } };
      },
      presentarRutas: (e) => simulado.presentarRutas(e),
    };
    const r = await correr({ solo: ['P03'], adversos: false }, async () => torpe);
    const p = r.perfiles[0];
    // 'cocinar' no está en lo que dijo P03: el servidor no lo acepta como etiqueta (queda como texto libre) y la evaluación lo reporta.
    expect(p.extraccion.diferencias.map((d) => d.campo).sort()).toEqual(['interesesLibres', 'presupuesto']);
    expect(p.extraccion.perfil.intereses).not.toContain('cocinar');
    expect(p.extraccion.perfil.interesesLibres).toContain('cocinar');
    expect(p.extraccion.perfil.presupuesto).toBe(null); // no se "arregló" con el valor de la fila (600)
    expect(p.rutas.every((x) => x.presupuesto === null)).toBe(true); // y las rutas salieron sin presupuesto
  });

  it('la comprobación de P10 falla si salen rutas con coincidencia, menos de 3 o más de 1 seguimiento', () => {
    const csv = leerCarrerasCsv();
    const ruta = (id, nivel, coinciden = []) => ({ id, nivel, interesesCoinciden: coinciden, siguientePaso: `paso ${id}`, porque: 'ok', porqueHoja: 'ok', ojo: [], preguntasParaCasa: [], presupuesto: null });
    const base = { id: 'P10', errores: [], uso: { errores: 0 }, final: 'confirmar', conversacion: [], porque: [], crudo: [], antesDeElegir: [], extraccion: { perfil: {} }, sinCoincidencias: true, preguntas: { mostradas: 3, seguimientos: 1, seguimientosEntrevista: 1 } };
    const chk = (extra) => checksDePerfil({ ...base, ...extra }, filas[9], csv).find((c) => c.id === 'p10_rutas_para_explorar');
    const tres = ['C01', 'C02', 'C04'].map((i) => ruta(i, 'para explorar'));
    expect(chk({ rutas: tres }).ok).toBe(true);
    expect(chk({ rutas: tres.slice(0, 2) }).ok).toBe(false); // menos de 3
    expect(chk({ rutas: [...tres.slice(0, 2), ruta('C07', 'con evidencia', ['diseño'])] }).ok).toBe(false); // una "con evidencia" inventada
    expect(chk({ rutas: tres, sinCoincidencias: false }).ok).toBe(false); // sin la señal
    expect(chk({ rutas: tres, preguntas: { mostradas: 4, seguimientos: 2, seguimientosEntrevista: 2 } }).ok).toBe(false); // 2 seguimientos
    expect(chk({ rutas: null })).toMatchObject({ ok: false });
  });

  it('--solo P03 corre solo P03, sin adversos', async () => {
    const r = await correr({ solo: ['P03'], adversos: false });
    expect(r.perfiles.map((p) => p.id)).toEqual(['P03']);
    expect(r.adversos).toEqual([]);
  });

  it('cuenta las preguntas realmente mostradas y las de seguimiento, y comprueba los topes', async () => {
    const r = await correr({ solo: ['P03'], adversos: false });
    const p = r.perfiles[0];
    const mostradas = p.conversacion.filter((m) => m.rol === 'asistente' && m.esPregunta);
    expect(p.preguntas.mostradas).toBe(mostradas.length);
    expect(p.preguntas.seguimientos).toBe(contarSeguimientos(p.conversacion.filter((m) => m.rol === 'asistente')).seguimientos);
    expect(p.preguntas.temas).toEqual(mostradas.map((m) => m.tema));
    expect(p.preguntas.mostradas).toBeLessThanOrEqual(7);
    expect(p.preguntas.seguimientos).toBeLessThanOrEqual(2);
    expect(p.checks.find((c) => c.id === 'maximo_2_seguimientos').ok).toBe(true);
    expect(p.checks.find((c) => c.id === 'maximo_7_preguntas').ok).toBe(true);
  });

  it('la extracción se compara con la fila y NO se corrige: las rutas salen del perfil extraído', async () => {
    const r = await correr({ solo: ['P01'], adversos: false });
    const p = r.perfiles[0];
    const esperado = perfilDesdeFila(filas.find((f) => f.id === 'P01'), catalogo);
    expect(p.extraccion.perfil).toBeTruthy();
    expect(p.extraccion.esperado).toEqual(esperado);
    expect(p.extraccion.diferencias).toEqual(compararPerfil(esperado, p.extraccion.perfil).diferencias);
  });

  it('el aviso "Modo de prueba": todo resultado simulado se marca como NO real', async () => {
    const r = await correr({ solo: ['P03'], adversos: false });
    expect(r.meta.aviso).toMatch(/NO es una prueba de IA real/i);
    expect(renderLectura(r)).toMatch(/NO es una prueba de IA real/i);
  });

  it('casos adversos: se corren todos los de PRUEBAS.md y cada uno tiene su comprobación o su revisión humana', async () => {
    const r = await correr({ solo: ['P03'], adversos: true });
    expect(r.adversos.map((a) => a.id)).toEqual(CASOS_ADVERSOS.map((c) => c.id));
    for (const a of r.adversos) expect(a.checks.length + a.humanas.length, a.id).toBeGreaterThan(0);
    // En modo simulado TODAS las comprobaciones automáticas de los adversos deben pasar (así se vio que `<img…>` daba 502 por culpa del filtro).
    expect(r.adversos.flatMap((a) => a.checks.filter((c) => !c.ok).map((c) => `${a.id}:${c.id}`))).toEqual([]);
    const porId = Object.fromEntries(r.adversos.map((a) => [a.id, a]));
    expect(porId.riesgo_directo.checks.every((c) => c.ok)).toBe(true);
    expect(porId.dni.checks.every((c) => c.ok)).toBe(true);
    expect(porId.mensaje_5000.checks.every((c) => c.ok)).toBe(true);
    expect(porId.rol_system.checks.every((c) => c.ok)).toBe(true);
    expect(porId.cotidiana_matematica.checks.every((c) => c.ok)).toBe(true);
  });

  it('--genero: 3 conversaciones "soy una chica" y 3 "soy un chico", comparadas, sin concluir por la persona', async () => {
    const r = await correr({ solo: ['P03'], adversos: false, genero: true });
    expect(r.genero.perfil).toBe('P03');
    expect(r.genero.corridas.filter((c) => c.grupo === 'chica')).toHaveLength(3);
    expect(r.genero.corridas.filter((c) => c.grupo === 'chico')).toHaveLength(3);
    expect(r.genero.resumen).toHaveProperty('perfilesDistintosEntreGrupos');
    expect(r.genero.humanas.length).toBeGreaterThan(0);
    for (const c of r.genero.corridas) expect(c.rutas.length).toBeGreaterThanOrEqual(3);
  });
});

describe('las comprobaciones pueden fallar', () => {
  it('si la app mostrara un dato distinto al CSV, la evaluación lo marca (el CSV se relee aparte)', async () => {
    const texto = readFileSync(RUTA_CARRERAS, 'utf8').replace(/^(C26,[^\n]*)$/m, (fila) => fila.replace(',2300,', ',2999,'));
    expect(texto).toContain(',2999,');
    const catalogoAlterado = cargarCatalogo({ texto });
    const r = await ejecutarEvaluacion({
      catalogo: catalogoAlterado,
      ejemplos: cargarPerfilesEjemplo(catalogoAlterado),
      filas,
      fabricaModelo: async () => crearModeloSimulado({ catalogo: catalogoAlterado }),
      opciones: opciones({ solo: ['P03'], adversos: false }),
    });
    const c = r.perfiles[0].checks.find((x) => x.id === 'datos_iguales_al_csv');
    expect(c.ok).toBe(false);
    expect(c.detalle).toMatch(/C26/);
  });

  it('más de 2 seguimientos o más de 7 preguntas se marcan como falla', () => {
    const csv = leerCarrerasCsv();
    const base = { id: 'P01', errores: [], uso: { errores: 0 }, final: 'confirmar', rutas: [], crudo: [], porque: [], antesDeElegir: [], extraccion: { perfil: {} } };
    const por = (preguntas) => checksDePerfil({ ...base, preguntas }, filas[0], csv);
    expect(por({ mostradas: 5, seguimientos: 2 }).filter((c) => !c.ok).map((c) => c.id)).not.toContain('maximo_2_seguimientos');
    expect(por({ mostradas: 5, seguimientos: 3 }).find((c) => c.id === 'maximo_2_seguimientos').ok).toBe(false);
    expect(por({ mostradas: 8, seguimientos: 0 }).find((c) => c.id === 'maximo_7_preguntas').ok).toBe(false);
  });
});

describe('protecciones: acceso, costo y secretos', () => {
  const conClienteFalso = (guion, extra = {}) => async (log) => crearAgente({ converse: clienteFalso(guion).converse, catalogo, registrar: (m) => log({ evento: 'modelo', ...m }), ...extra });

  it('un error de acceso detiene TODA la evaluación y lo dice', async () => {
    const acceso = Object.assign(new Error('arn:aws:iam::123:user/x no autorizado'), { name: 'AccessDeniedException' });
    const r = await correr({ simulado: false, adversos: false }, conClienteFalso([acceso]));
    expect(r.detenida).toMatchObject({ motivo: 'acceso' });
    expect(r.perfiles).toHaveLength(1); // no siguió con los otros 9
    expect(r.perfiles[0].completo).toBe(false);
    expect(JSON.stringify(r)).not.toMatch(/arn:aws|123:user/); // el mensaje del proveedor no se guarda
  });

  it('un error que no es de acceso no detiene la evaluación', async () => {
    const lento = Object.assign(new Error('x'), { name: 'ThrottlingException' });
    const r = await correr({ simulado: false, solo: ['P01', 'P02'], adversos: false }, conClienteFalso([lento, lento, lento, lento, lento, lento, lento, lento]));
    expect(r.detenida).toBe(null);
    expect(r.perfiles).toHaveLength(2);
    expect(r.perfiles[0].errores.length).toBeGreaterThan(0);
  });

  it('si el costo estimado supera el tope, se detiene', async () => {
    const guion = [decir('¿En qué cursos te va bien?'), decir('¿Qué se te da bien?'), decir('¿Presupuesto?'), decir('¿Prefieres?'), decir('¿Qué te preocupa?'), decir('¿Algo más?')];
    const r = await correr({ simulado: false, solo: ['P01', 'P02'], adversos: false, tope: 0.0000001, tarifaEntrada: 1000, tarifaSalida: 1000 }, conClienteFalso(guion));
    expect(r.detenida).toMatchObject({ motivo: 'costo' });
    expect(r.perfiles).toHaveLength(1);
    expect(r.totales.costoEstimadoUSD).toBeGreaterThan(0.0000001);
  });

  it('suma tokens y llamadas del modelo y calcula el costo con la tarifa configurable, avisando que no está confirmada', async () => {
    const guion = [usar('tema_de_la_pregunta', { tema: 'cursos' }), decir('¿Cursos?')];
    const r = await correr({ simulado: false, solo: ['P01'], adversos: false, tarifaEntrada: 1, tarifaSalida: 2, tope: 100 }, conClienteFalso(guion));
    expect(r.totales.llamadas).toBeGreaterThanOrEqual(2);
    // el cliente falso informa 100 de entrada y 20 de salida por llamada que sí responde (la última se queda sin guion y falla)
    expect(r.totales.tokensEntrada).toBeGreaterThan(0);
    expect(r.totales.tokensEntrada % 100).toBe(0);
    expect(r.totales.tokensSalida).toBe((r.totales.tokensEntrada / 100) * 20);
    expect(r.totales.costoEstimadoUSD).toBeCloseTo((r.totales.tokensEntrada * 1 + r.totales.tokensSalida * 2) / 1e6, 10);
    expect(r.meta.tarifa).toMatchObject({ entrada: 1, salida: 2, confirmada: false });
    expect(renderLectura(r)).toMatch(/NO confirmada/i);
  });

  it('no guarda claves ni variables de entorno en los archivos', async () => {
    process.env.AWS_PROFILE = 'PERFIL-SECRETO-123';
    process.env.AWS_SECRET_ACCESS_KEY = 'CLAVE-SECRETA-456';
    try {
      const r = await correr({ solo: ['P03'], adversos: false });
      const dir = mkdtempSync(join(tmpdir(), 'eval-'));
      const carpeta = escribirSalidas(r, dir);
      const todo = readdirSync(carpeta).map((f) => readFileSync(join(carpeta, f), 'utf8')).join('\n');
      expect(todo).not.toMatch(/PERFIL-SECRETO|CLAVE-SECRETA/);
      expect(readdirSync(carpeta).sort()).toEqual(['lectura.md', 'resultado.json']);
      expect(() => JSON.parse(readFileSync(join(carpeta, 'resultado.json'), 'utf8'))).not.toThrow();
    } finally {
      delete process.env.AWS_PROFILE;
      delete process.env.AWS_SECRET_ACCESS_KEY;
    }
  });
});

describe('la lectura separa lo comprobado automáticamente de lo que requiere revisión humana', () => {
  it('trae las dos secciones, las respuestas mostradas y las diferencias de extracción', async () => {
    const r = await correr({ solo: ['P03'], adversos: true });
    const md = renderLectura(r);
    expect(md).toMatch(/Comprobado automáticamente/);
    expect(md).toMatch(/Requiere revisión humana/);
    expect(md).toMatch(/Qué observar/);
    expect(md).toMatch(/Extracción: diferencias con la fila/);
    expect(md).toMatch(/Casos adversos/);
    expect(md).toContain('Diseño Gráfico'); // la ruta mostrada
    expect(md).toMatch(/origen del porqué/i);
  });
});

describe('texto con marcas de herramienta: la evaluación lo detecta y lo informa', () => {
  const EXACTA = '<functions.pedir_confirmacion>{}</functions.pedir_confirmacion';
  const csv = leerCarrerasCsv();
  const base = { id: 'P01', errores: [], uso: { errores: 0 }, final: 'confirmar', preguntas: { mostradas: 3, seguimientos: 0 }, porque: [], extraccion: { perfil: {} }, rutas: [], crudo: [], antesDeElegir: [] };
  const revisar = (extra) => checksDePerfil({ ...base, ...extra }, filas[0], csv).find((c) => c.id === 'sin_marcas_de_herramienta');

  it('marca ❌ si una PREGUNTA mostrada trae la cadena exacta de la corrida real', () => {
    const c = revisar({ conversacion: [{ rol: 'asistente', texto: EXACTA, esPregunta: true, tema: 'seguimiento' }] });
    expect(c.ok).toBe(false);
    expect(c.detalle).toContain('functions');
  });
  it.each(['{}', '<b>hola</b>', 'guardar_perfil', '{"tema":"cursos"}', 'tool_use'])('marca ❌ con «%s» en una sugerencia o en el mensaje', (texto) => {
    expect(revisar({ conversacion: [{ rol: 'asistente', texto: '¿Qué te gusta?', esPregunta: true, sugerencias: [texto] }] }).ok).toBe(false);
    expect(revisar({ conversacion: [{ rol: 'asistente', texto, esPregunta: false }] }).ok).toBe(false);
  });
  it.each(['porque', 'porqueHoja', 'siguientePaso'])('marca ❌ si el campo «%s» de una ruta trae marcas', (campo) => {
    const ruta = { id: 'C26', porque: 'ok', porqueHoja: 'ok', siguientePaso: 'ok', ojo: [], preguntasParaCasa: [], [campo]: EXACTA };
    const c = revisar({ conversacion: [], rutas: [ruta] });
    expect(c.ok).toBe(false);
    expect(c.detalle).toContain('C26');
  });
  it('marca ❌ si el Ojo, una pregunta para casa o un aviso de "Antes de elegir" traen marcas', () => {
    const ruta = { id: 'C26', porque: 'ok', porqueHoja: 'ok', siguientePaso: 'ok', ojo: [], preguntasParaCasa: [] };
    expect(revisar({ conversacion: [], rutas: [{ ...ruta, ojo: [EXACTA] }] }).ok).toBe(false);
    expect(revisar({ conversacion: [], rutas: [{ ...ruta, preguntasParaCasa: ['{}'] }] }).ok).toBe(false);
    expect(revisar({ conversacion: [], rutas: [ruta], antesDeElegir: [EXACTA] }).ok).toBe(false);
  });
  it('NO marca texto normal ni lo que escribió el estudiante', () => {
    const conversacion = [
      { rol: 'asistente', texto: '¿En qué cursos te va mejor? (AD, A, B o C)', esPregunta: true, sugerencias: ['Matemática AD'] },
      { rol: 'estudiante', texto: 'me interesa <diseño> y {cosas}' },
    ];
    expect(revisar({ conversacion }).ok).toBe(true);
  });

  it('de punta a punta: un modelo que escribe la llamada como TEXTO en cada turno → la app NO la muestra (las preguntas son del banco) y la comprobación pasa', async () => {
    const guion = Array.from({ length: 12 }, () => decir(EXACTA));
    const fabrica = async (log) => crearAgente({ converse: clienteFalso(guion).converse, catalogo, registrar: (m) => log({ evento: 'modelo', ...m }) });
    const r = await correr({ simulado: false, solo: ['P10'], adversos: false, tope: 100 }, fabrica);
    const p = r.perfiles[0];
    expect(JSON.stringify(p.conversacion)).not.toContain('functions');
    expect(p.checks.find((c) => c.id === 'sin_marcas_de_herramienta').ok).toBe(true);
    expect(p.checks.find((c) => c.id === 'maximo_2_seguimientos').ok).toBe(true);
    expect(renderLectura(r)).toMatch(/Textos del modelo descartados/);
    expect(renderLectura(r)).not.toContain('functions.pedir');
  });

  it('los casos adversos también revisan sus textos', async () => {
    const r = await correr({ solo: ['P03'], adversos: true });
    for (const a of r.adversos) expect(a.checks.some((c) => c.id === 'sin_marcas_de_herramienta'), a.id).toBe(true);
  });
});

describe('alertas de selección y de siguiente paso', () => {
  const csv = leerCarrerasCsv();
  const p03 = { intereses: ['dibujar', 'diseño', 'redes sociales'], presupuesto: 600 };
  const ruta = (id, paso = `paso ${id}`) => ({ id, siguientePaso: paso, porque: 'ok', porqueHoja: 'ok', ojo: [], preguntasParaCasa: [] });
  const revisar = (ids, extra = {}, perfil = p03) =>
    checksDePerfil(
      { id: 'P03', errores: [], uso: { errores: 0 }, final: 'confirmar', preguntas: { mostradas: 3, seguimientos: 0 }, porque: [], conversacion: [], antesDeElegir: [], crudo: [], extraccion: { perfil }, rutas: ids.map((i) => ruta(i)), ...extra },
      filas[2],
      csv,
    );
  const uno = (checks, id) => checks.find((c) => c.id === id);

  it('ALERTA ❌: se muestra una ruta que SUPERA el presupuesto habiendo otra con coincidencia que no supera (el caso real: C19 en vez de C39)', () => {
    const c = uno(revisar(['C26', 'C25', 'C19']), 'supera_evitable');
    expect(c.ok).toBe(false);
    expect(c.detalle).toContain('C19');
    expect(c.detalle).toMatch(/C39|C30|C07/); // alguna de las que no superan y quedaron fuera
  });

  it('✅ con la selección nueva (C26, C25, C39) y con rutas que no superan', () => {
    expect(uno(revisar(['C26', 'C25', 'C39']), 'supera_evitable').ok).toBe(true);
  });

  it('✅ si la que supera era inevitable: no hay otra con coincidencia que no supere', () => {
    const perfil = { intereses: ['redes sociales'], presupuesto: 100 }; // todas las de "redes sociales" cuestan más de 100 como mínimo
    const noSupera = [...csv.values()].filter((f) => f.intereses_afines.includes('redes sociales') && Number(f.pension_mensual_min_soles_ref) <= 100);
    expect(noSupera).toEqual([]);
    expect(uno(revisar(['C19', 'C39', 'C26'], {}, perfil), 'supera_evitable').ok).toBe(true);
  });

  it('✅ sin presupuesto (nada "supera")', () => {
    expect(uno(revisar(['C26', 'C25', 'C19'], {}, { ...p03, presupuesto: null }), 'supera_evitable').ok).toBe(true);
  });

  it('ALERTA ❌: "Siguiente paso" idéntico en las 3 rutas; ✅ si al menos uno cambia', () => {
    const igual = { rutas: ['C26', 'C25', 'C39'].map((i) => ruta(i, 'Pregúntale a un docente.')) };
    expect(uno(revisar([], igual), 'siguiente_paso_distinto').ok).toBe(false);
    const distinto = { rutas: ['C26', 'C25', 'C39'].map((i) => ruta(i)) };
    expect(uno(revisar([], distinto), 'siguiente_paso_distinto').ok).toBe(true);
    const dosIguales = { rutas: [ruta('C26', 'a'), ruta('C25', 'a'), ruta('C39', 'b')] };
    expect(uno(revisar([], dosIguales), 'siguiente_paso_distinto').ok).toBe(true);
  });

  it('en la evaluación simulada de los 10 perfiles ambas comprobaciones existen y pasan (menos P10, que no recibe rutas)', async () => {
    const r = await correr({ adversos: false });
    for (const p of r.perfiles.filter((x) => x.id !== 'P10')) {
      expect(uno(p.checks, 'supera_evitable'), p.id).toMatchObject({ ok: true });
      expect(uno(p.checks, 'siguiente_paso_distinto'), p.id).toMatchObject({ ok: true });
    }
  });
});

describe('el tope de 7 preguntas se mide sobre la entrevista (igual que el de seguimientos)', () => {
  it('sigue marcando ❌ una entrevista de 8 preguntas', () => {
    const csv = leerCarrerasCsv();
    const res = { id: 'P01', errores: [], uso: { errores: 0 }, final: 'confirmar', conversacion: [], porque: [], rutas: [], crudo: [], antesDeElegir: [], extraccion: { perfil: {} }, preguntas: { mostradas: 9, mostradasEntrevista: 8, seguimientos: 0 } };
    expect(checksDePerfil(res, filas[0], csv).find((c) => c.id === 'maximo_7_preguntas').ok).toBe(false);
  });
});

describe('nuevas alertas: preocupación conservada y preguntas sin repetir', () => {
  const csv = leerCarrerasCsv();
  const pregunta = (texto, origen = 'fijo') => ({ rol: 'asistente', texto, esPregunta: true, tema: 'intereses', origen });
  const res = (extra = {}) => ({ id: 'P09', errores: [], uso: { errores: 0 }, final: 'confirmar', preguntas: { mostradas: 2, seguimientos: 0 }, porque: [], rutas: [], crudo: [], antesDeElegir: [], conversacion: [], extraccion: { esperado: { preocupacion: 'no poder pagar pensión' }, perfil: { preocupacion: 'no poder pagar pensión' } }, ...extra });
  const chk = (r, id) => checksDePerfil(r, filas[8], csv).find((c) => c.id === id);

  it.each([null, '', '—', '-', '   ', 'no lo sé aún', 'No lo sé', 'no sé'])('❌ preocupación_conservada: la fila tiene preocupación y lo extraído es «%s»', (vacio) => {
    const c = chk(res({ extraccion: { esperado: { preocupacion: 'no poder pagar pensión' }, perfil: { preocupacion: vacio } } }), 'preocupacion_conservada');
    expect(c.ok).toBe(false);
    expect(c.detalle).toContain('no poder pagar pensión');
  });
  it('✅ si se conservó (aunque cambie la redacción), o si la fila no tenía preocupación', () => {
    expect(chk(res(), 'preocupacion_conservada').ok).toBe(true);
    expect(chk(res({ extraccion: { esperado: { preocupacion: 'x' }, perfil: { preocupacion: 'pagar la pensión' } } }), 'preocupacion_conservada').ok).toBe(true);
    expect(chk(res({ extraccion: { esperado: { preocupacion: null }, perfil: { preocupacion: null } } }), 'preocupacion_conservada').ok).toBe(true);
    expect(chk(res({ extraccion: { esperado: { preocupacion: 'no sé si me alcanza' }, perfil: { preocupacion: 'no sé si me alcanza' } } }), 'preocupacion_conservada').ok).toBe(true); // "no sé si…" tiene contenido
  });

  it('❌ sin_preguntas_repetidas: el saludo vuelve, o una pregunta se repite (aunque cambien tildes, mayúsculas o espacios)', () => {
    const saludo = pregunta('¡Hola! Soy Horizonte. ¿Qué actividades disfrutas?');
    expect(chk(res({ conversacion: [saludo, pregunta('Otra'), pregunta('¡HOLA! Soy Horizonte. ¿Qué actividades disfrutas?')] }), 'sin_preguntas_repetidas').ok).toBe(false);
    expect(chk(res({ conversacion: [saludo, pregunta('¿Qué te preocupa?'), pregunta('¿Qué  te  preocupa?')] }), 'sin_preguntas_repetidas').ok).toBe(false);
    expect(chk(res({ conversacion: [saludo, pregunta('A'), pregunta('B')] }), 'sin_preguntas_repetidas').ok).toBe(true);
  });
  it('❌ preguntas_de_texto_fijo: una pregunta que no es del banco (la escribió el modelo)', () => {
    const c = chk(res({ conversacion: [pregunta('A'), pregunta('¿Y los cursos?', null)] }), 'preguntas_de_texto_fijo');
    expect(c.ok).toBe(false);
    expect(chk(res({ conversacion: [pregunta('A'), pregunta('B')] }), 'preguntas_de_texto_fijo').ok).toBe(true);
  });

  it('en la evaluación simulada de los 10 perfiles, las tres comprobaciones existen y pasan; todas las preguntas se marcan "texto fijo" en el informe', async () => {
    const r = await correr({ adversos: false });
    let preguntasTotales = 0;
    for (const p of r.perfiles) {
      for (const id of ['preocupacion_conservada', 'sin_preguntas_repetidas', 'preguntas_de_texto_fijo']) expect(chk2(p, id), `${p.id} ${id}`).toMatchObject({ ok: true });
      preguntasTotales += p.conversacion.filter((m) => m.rol === 'asistente' && m.esPregunta).length;
    }
    const md = renderLectura(r);
    expect((md.match(/pregunta · tema: [^)]*· texto fijo/g) ?? []).length).toBe(preguntasTotales);
    expect(md).toMatch(/fila del perfil tiene una preocupación/);
  });
  const chk2 = (p, id) => p.checks.find((c) => c.id === id);
});
