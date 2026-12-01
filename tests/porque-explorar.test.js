// Rutas "para explorar": el porqué lo arma SIEMPRE el código, con la razón real de selección. Nunca texto del modelo,
// y nunca un interés que el catálogo no relaciona con la ruta. (Caso real P10: la IA escribió "Te gustan la música y los videos…".)
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { elegirPorque, plantillaPorque } from '../backend/dominio/explicaciones.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { checksDePerfil, leerCarrerasCsv } from '../scripts/eval/ejecutar.js';
import { leerFilasPerfiles } from '../scripts/eval/casos.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

const MALO = 'Te gustan la música y los videos. Esta ruta se relaciona con Arte y Cultura, un curso en el que tienes A.';
const p10 = { ...ejemplo('P10'), confirmado: true };
const PALABRAS_PROHIBIDAS = /música|musica|videos|gustan|varias cosas/i; // intereses libres de P10 y verbos de interés

describe('elegirPorque: toda ruta "para explorar" usa la plantilla', () => {
  const { candidatas } = seleccionarRutas(catalogo, p10);

  it('aunque el texto del modelo sea válido para el filtro, NO se usa: sale la plantilla, con origen "plantilla"', () => {
    for (const c of candidatas) {
      expect(c.evidencia.nivel).toBe('para explorar');
      const r = elegirPorque({ candidata: c, perfil: p10, presentada: { id: c.carrera.id, porque: MALO } });
      expect(r.origen).toBe('plantilla');
      expect(r.porque).toBe(plantillaPorque({ candidata: c }));
      expect(r.codigos).toEqual(['para_explorar']);
      expect(r.porque).not.toMatch(PALABRAS_PROHIBIDAS);
    }
  });

  it('también cuando el modelo no escribe nada, o escribe cualquier cosa', () => {
    for (const porque of [undefined, '', 'x', 'Dijiste que te interesa dibujar']) {
      const r = elegirPorque({ candidata: candidatas[0], perfil: p10, presentada: { porque } });
      expect(r).toMatchObject({ origen: 'plantilla', porque: plantillaPorque({ candidata: candidatas[0] }) });
    }
  });

  it('la plantilla nunca menciona los intereses libres del estudiante, para las 40 carreras', () => {
    const perfil = { ...p10, interesesLibres: ['música', 'videos', 'varias cosas'] };
    for (const c of catalogo.carreras) {
      const cand = { ...seleccionarRutas(catalogo, perfil).candidatas[0], carrera: c };
      for (const motivoExplorar of ['cursos', 'area', null]) {
        const t = plantillaPorque({ candidata: { ...cand, motivoExplorar, evidencia: { ...cand.evidencia, cursosRelacionados: [{ curso: 'Arte y Cultura', nota: 'A' }] } } });
        expect(t, c.id).not.toMatch(PALABRAS_PROHIBIDAS);
      }
    }
  });

  it('la razón es la real: el curso fuerte con nota AD o A por el que el código la eligió', () => {
    const conCurso = candidatas.filter((c) => c.motivoExplorar === 'cursos');
    expect(conCurso.length).toBeGreaterThan(0);
    for (const c of conCurso) {
      const t = plantillaPorque({ candidata: c });
      expect(t).toMatch(/^Todavía sabemos poco de lo que te interesa\. Aparece porque se relaciona con Arte y Cultura, un curso en el que tienes A\./);
      expect(c.carrera.cursos).toContain('Arte y Cultura');
    }
  });

  it('las rutas con coincidencia de interés NO cambian: siguen pudiendo ser de la IA', () => {
    const p03 = ejemplo('P03');
    const [primera] = seleccionarRutas(catalogo, p03).candidatas;
    const r = elegirPorque({ candidata: primera, perfil: p03, presentada: { porque: 'Dijiste que te interesan dibujar y el diseño. Diseño Gráfico tiene que ver con esos temas.' } });
    expect(r.origen).toBe('ia');
  });
});

describe('P10 de punta a punta: la IA intenta escribir "Te gustan la música y los videos" y sale la plantilla', () => {
  const confirmar = (modelo, lineas = []) => crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(x) }).rutas({ perfil: p10 });

  it('con el modelo simulado', async () => {
    const r = await confirmar(crearModeloSimulado({ catalogo }));
    expect(r.cuerpo.sinCoincidencias).toBe(true);
    for (const x of r.cuerpo.rutas) {
      expect(x.origen).toEqual({ porque: 'plantilla' });
      expect(x.porque).toMatch(/^Todavía sabemos poco de lo que te interesa\./);
      expect(x.porque).not.toMatch(PALABRAS_PROHIBIDAS);
    }
  });

  it('con un modelo falso que escribe la frase mala en cada ruta', async () => {
    const lineas = [];
    const modelo = { modo: 'bedrock', presentarRutas: async ({ candidatas }) => ({ rutas: candidatas.map((c) => ({ id: c.carrera.id, porque: MALO })) }) };
    const r = await confirmar(modelo, lineas);
    for (const x of r.cuerpo.rutas) {
      expect(x.porque).not.toBe(MALO);
      expect(x.porque).not.toMatch(PALABRAS_PROHIBIDAS);
      expect(x.origen).toEqual({ porque: 'plantilla' });
    }
    const eventos = lineas.filter((l) => l.evento === 'porque_origen');
    expect(eventos).toHaveLength(3);
    expect(eventos.every((e) => e.origen === 'plantilla' && e.codigos.join() === 'para_explorar')).toBe(true);
    expect(JSON.stringify(lineas)).not.toMatch(PALABRAS_PROHIBIDAS); // y el registro no guarda texto
  });

  it('con el agente y un cliente Converse falso que escribe la frase mala: ni siquiera se le llama (todas son "para explorar")', async () => {
    const ids3 = seleccionarRutas(catalogo, p10).candidatas.map((c) => c.carrera.id);
    const cliente = clienteFalso([usar('buscar_carreras', {}), usar('presentar_rutas', { rutas: ids3.map((id) => ({ id, porque: MALO })) })]);
    const r = await confirmar(crearAgente({ converse: cliente.converse, catalogo }));
    expect(cliente.solicitudes).toHaveLength(0); // BLOQUE 3: sin llamada, la frase mala no puede llegar
    expect(r.status).toBe(200);
    for (const x of r.cuerpo.rutas) {
      expect(x.origen).toEqual({ porque: 'plantilla' });
      expect(x.porque).not.toMatch(PALABRAS_PROHIBIDAS);
    }
  });

  it('en las rutas "para explorar" de un perfil CON coincidencias (P08) también sale la plantilla', async () => {
    const modelo = { modo: 'bedrock', presentarRutas: async ({ candidatas }) => ({ rutas: candidatas.map((c) => ({ id: c.carrera.id, porque: `Dijiste que te interesa ${c.evidencia.interesesCoinciden[0] ?? 'debatir'}. ${c.carrera.nombre} tiene que ver con ese tema.` })) }) };
    const r = await crearApi({ catalogo, ejemplos, modelo, log: () => {} }).rutas({ perfil: { ...ejemplo('P08'), confirmado: true } });
    for (const x of r.cuerpo.rutas) expect(x.origen.porque).toBe(x.evidencia.nivel === 'para explorar' ? 'plantilla' : 'ia');
    expect(r.cuerpo.rutas.some((x) => x.evidencia.nivel === 'para explorar')).toBe(true);
    expect(r.cuerpo.rutas.some((x) => x.origen.porque === 'ia')).toBe(true);
  });
});

describe('alerta de la evaluación: una ruta "para explorar" con porqué de la IA', () => {
  const csv = leerCarrerasCsv();
  const filas = leerFilasPerfiles();
  const ruta = (id, nivel, origen) => ({ id, nivel, origenDelPorque: origen, interesesCoinciden: nivel === 'para explorar' ? [] : ['dibujar'], siguientePaso: `paso ${id}`, porque: 'ok', porqueHoja: 'ok', ojo: [], preguntasParaCasa: [], presupuesto: null });
  const chk = (rutas) =>
    checksDePerfil({ id: 'P10', errores: [], uso: { errores: 0 }, final: 'confirmar', preguntas: { mostradas: 2, seguimientos: 0 }, porque: [], conversacion: [], crudo: [], antesDeElegir: [], extraccion: { perfil: {} }, rutas }, filas[9], csv).find((c) => c.id === 'explorar_sin_ia');

  it('❌ si una ruta "para explorar" tiene origen "ia"', () => {
    const c = chk([ruta('C30', 'para explorar', 'ia'), ruta('C19', 'para explorar', 'plantilla'), ruta('C22', 'para explorar', 'plantilla')]);
    expect(c.ok).toBe(false);
    expect(c.detalle).toContain('C30');
  });
  it('✅ si todas las "para explorar" son plantilla, y las "con evidencia" pueden ser de la IA', () => {
    expect(chk([ruta('C30', 'para explorar', 'plantilla'), ruta('C19', 'con evidencia', 'ia'), ruta('C22', 'para explorar', 'plantilla')]).ok).toBe(true);
  });
});
