// Una etiqueta de interés solo se acepta si el estudiante la dijo (o es un sinónimo obvio de una lista fija y corta).
// Caso real (corrida de P10): la estudiante escribió "música, videos", el modelo guardó la etiqueta "medios" y salió
// "Te interesan los medios" en el porqué y "Me interesan los medios" en la hoja para casa.
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { SINONIMOS_PENDIENTES_DE_REVISION, anclarIntereses, etiquetasAncladas, textoAnclado } from '../backend/dominio/anclaje.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { checksDePerfil, leerCarrerasCsv } from '../scripts/eval/ejecutar.js';
import { leerFilasPerfiles, mensajeInicial } from '../scripts/eval/casos.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

const etiquetas = catalogo.etiquetas;
const ancladas = (texto) => etiquetasAncladas(texto, etiquetas);
const est = (texto) => ({ rol: 'estudiante', texto });
const asi = (texto, tema) => ({ rol: 'asistente', texto, tema });
const chatCon = (guion, textoEstudiante, perfil = perfilVacio(), lineas = []) => {
  const cliente = clienteFalso(guion);
  const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: (x) => lineas.push(x) });
  return api.chat({ mensajes: [asi('Hola', 'intereses'), est(textoEstudiante)], perfil });
};

describe('lo que el estudiante sí escribió sigue funcionando', () => {
  it.each([
    ['dibujar', 'me gusta dibujar'],
    ['redes sociales', 'me interesan las redes sociales'],
    ['programar', 'quiero programar'],
    ['diseño', 'me encanta el diseño'],
    ['diseño', 'me encanta el diseno'], // sin tilde
    ['diseño', 'DISEÑO'], // mayúsculas
    ['deporte', 'me gustan los deportes'], // plural en el texto, singular en la etiqueta
    ['negocios', 'quiero montar un negocio'], // singular en el texto, plural en la etiqueta
    ['idiomas', 'aprender un idioma'],
    ['máquinas', 'las maquinas'],
    ['ayudar a personas', 'me gusta ayudar a personas'],
    ['medio ambiente', 'cuidar el medio ambiente'],
    ['medios', 'me gustan los medios'],
  ])('«%s» se acepta con «%s»', (etiqueta, texto) => {
    expect(ancladas(texto)).toContain(etiqueta);
  });

  it('"los videojuegos" cuenta como "videojuegos" (aunque no sea etiqueta, el texto libre se ancla igual)', () => {
    expect(textoAnclado('videojuegos', 'me gustan los videojuegos')).toBe(true);
    expect(textoAnclado('videojuegos', 'LOS VIDEOJUEGOS')).toBe(true);
    expect(textoAnclado('videojuego', 'los videojuegos')).toBe(true);
    expect(textoAnclado('videojuegos', 'me gusta jugar')).toBe(false);
  });
});

describe('lo que NO escribió no se acepta', () => {
  it('"música, videos" no produce "medios" ni ninguna otra etiqueta', () => {
    expect(ancladas('música, videos')).toEqual([]);
    expect(ancladas('Me interesan: música, videos, varias cosas.')).toEqual([]);
  });
  it('"redes" no se acepta si solo dijo "redes sociales" (y "medio" tampoco por "medio ambiente")', () => {
    expect(ancladas('me interesan las redes sociales')).toEqual(['redes sociales']);
    expect(ancladas('cuidar el medio ambiente')).toEqual(['medio ambiente']);
  });
  it('un nombre de curso no es un interés: "Ciencia y Tecnología B" no ancla "tecnología", ni "Ciencias Sociales" ancla "sociedad"', () => {
    expect(ancladas('Mis notas son: Matemática B, Ciencia y Tecnología B, Arte y Cultura A, Educación para el Trabajo B')).toEqual([]);
    expect(ancladas('me gusta la tecnología. Mis notas: Ciencia y Tecnología B')).toEqual(['tecnología']);
  });
  it('palabras parecidas no son la misma cosa', () => {
    expect(ancladas('me gusta el dibujo técnico')).not.toContain('tecnología');
    expect(ancladas('me gustan los datos')).toEqual(['datos']);
    expect(ancladas('quiero ayudar')).not.toContain('ayudar a personas'); // la frase completa no está
  });
});

describe('sinónimos obvios (lista fija y corta, pendiente de revisión por una persona del equipo)', () => {
  it('son 20 pares como máximo y cada etiqueta existe en el catálogo', () => {
    expect(SINONIMOS_PENDIENTES_DE_REVISION.length).toBeLessThanOrEqual(20);
    expect(SINONIMOS_PENDIENTES_DE_REVISION.length).toBeGreaterThan(0);
    for (const [frase, etiqueta] of SINONIMOS_PENDIENTES_DE_REVISION) {
      expect(etiquetas, `${frase} → ${etiqueta}`).toContain(etiqueta);
      expect(typeof frase).toBe('string');
    }
  });
  it('ninguno une cosas distintas: ni "música" ni "video" apuntan a "medios"', () => {
    for (const [frase, etiqueta] of SINONIMOS_PENDIENTES_DE_REVISION) {
      expect(etiqueta === 'medios' && /m[uú]sica|video|pel[ií]cula/i.test(frase), frase).toBe(false);
    }
  });
  it.each([
    ['me gusta el dibujo', 'dibujar'],
    ['la programación', 'programar'],
    ['la lectura', 'leer'],
    ['la cocina', 'cocinar'],
  ])('«%s» ancla «%s»', (texto, etiqueta) => {
    expect(ancladas(texto)).toContain(etiqueta);
  });
});

describe('anclarIntereses: lo que no se acepta pasa a interesesLibres', () => {
  const antes = perfilVacio();
  it('mueve la etiqueta sin ancla a texto libre y la quita de intereses', () => {
    const r = anclarIntereses({ ...perfilVacio(), intereses: ['medios', 'dibujar'] }, antes, 'me gusta dibujar, música y videos', etiquetas);
    expect(r.perfil.intereses).toEqual(['dibujar']);
    expect(r.perfil.interesesLibres).toEqual(['medios']);
    expect(r.movidas).toEqual(['medios']);
  });
  it('no duplica si ya estaba en texto libre', () => {
    const r = anclarIntereses({ ...perfilVacio(), intereses: ['medios'], interesesLibres: ['Medios'] }, antes, 'música', etiquetas);
    expect(r.perfil.interesesLibres).toEqual(['Medios']);
  });
  it('lo que ya estaba guardado antes (por ejemplo, elegido por la persona en la pantalla) no se toca', () => {
    const r = anclarIntereses({ ...perfilVacio(), intereses: ['medios'] }, { ...perfilVacio(), intereses: ['medios'] }, 'otra cosa', etiquetas);
    expect(r.perfil.intereses).toEqual(['medios']);
    expect(r.movidas).toEqual([]);
  });
  it('no modifica el perfil que recibe', () => {
    const modelo = { ...perfilVacio(), intereses: ['medios'] };
    anclarIntereses(modelo, antes, 'música', etiquetas);
    expect(modelo.intereses).toEqual(['medios']);
  });
});

describe('API con un modelo que intenta guardar "medios" sin que el texto lo diga', () => {
  it('termina en interesesLibres, no en intereses, y se registra sin texto del estudiante', async () => {
    const lineas = [];
    const r = await chatCon([usar('guardar_perfil', { intereses: ['medios'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })], 'música, videos', perfilVacio(), lineas);
    expect(r.status).toBe(200);
    expect(r.cuerpo.perfil.intereses).toEqual([]);
    expect(r.cuerpo.perfil.interesesLibres).toEqual(['medios']);
    const e = lineas.find((l) => l.evento === 'interes_no_anclado');
    expect(e).toMatchObject({ cantidad: 1 });
    expect(JSON.stringify(lineas)).not.toMatch(/música|videos/);
  });
  it('lo mismo con el perfil que devuelve el modelo sin pasar por herramientas', async () => {
    const modelo = { modo: 'bedrock', conversar: async () => ({ accion: 'pregunta', tema: 'cursos', perfil: { ...perfilVacio(), intereses: ['medios'], interesesLibres: ['música', 'videos'] } }) };
    const r = await crearApi({ catalogo, ejemplos, modelo, log: () => {} }).chat({ mensajes: [asi('Hola', 'intereses'), est('música, videos')], perfil: perfilVacio() });
    expect(r.cuerpo.perfil.intereses).toEqual([]);
    expect(r.cuerpo.perfil.interesesLibres).toEqual(['música', 'videos', 'medios']);
  });
  it.each([
    ['dibujar', 'me gusta dibujar'],
    ['redes sociales', 'me interesan las redes sociales'],
    ['programar', 'quiero programar'],
    ['diseño', 'me gusta el diseño'],
    ['diseño', 'me gusta el diseno'],
  ])('«%s» dicho como «%s» sigue siendo etiqueta', async (etiqueta, texto) => {
    const r = await chatCon([usar('guardar_perfil', { intereses: [etiqueta] }), usar('tema_de_la_pregunta', { tema: 'cursos' })], texto);
    expect(r.cuerpo.perfil.intereses).toEqual([etiqueta]);
    expect(r.cuerpo.perfil.interesesLibres).toEqual([]);
  });
  it('"los videojuegos" se guarda como texto libre, tal cual', async () => {
    const r = await chatCon([usar('guardar_perfil', { interesesLibres: ['videojuegos'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })], 'me gustan los videojuegos');
    expect(r.cuerpo.perfil.interesesLibres).toEqual(['videojuegos']);
    expect(r.cuerpo.perfil.intereses).toEqual([]);
  });
  it('se cuenta lo que dijo en TODA la conversación, no solo en el último mensaje', async () => {
    const cliente = clienteFalso([usar('guardar_perfil', { intereses: ['dibujar', 'cocinar'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })]);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
    const r = await api.chat({ mensajes: [asi('Hola', 'intereses'), est('me gusta dibujar'), asi('¿Qué más?', 'intereses'), est('y también cocinar')], perfil: perfilVacio() });
    expect(r.cuerpo.perfil.intereses).toEqual(['dibujar', 'cocinar']);
  });
  it('lo que el modelo dijo en un turno anterior y ya estaba guardado no se vuelve a juzgar', async () => {
    const previo = { ...perfilVacio(), intereses: ['medios'] };
    const r = await chatCon([usar('guardar_perfil', { fortalezas: ['paciencia'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })], 'no sé', previo);
    expect(r.cuerpo.perfil.intereses).toEqual(['medios']);
  });
});

describe('P10 de punta a punta: 3 rutas "para explorar" aunque el modelo se invente etiquetas', () => {
  const textoP10 = mensajeInicial(leerFilasPerfiles()[9]);
  // Las etiquetas que un modelo podría inventar o sacar de "Ciencia y Tecnología B" y "creatividad" (fortaleza): ninguna debe contar como interés.
  it.each([[['medios']], [['medios', 'tecnología']], [['tecnología']]])('con el modelo guardando %j', async (inventadas) => {
    const r = await chatCon([usar('guardar_perfil', { intereses: inventadas, interesesLibres: ['música', 'videos', 'varias cosas'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })], textoP10);
    expect(r.cuerpo.perfil.intereses).toEqual([]);
    const rutas = await crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} }).rutas({ perfil: { ...r.cuerpo.perfil, confirmado: true } });
    expect(rutas.cuerpo.sinCoincidencias).toBe(true);
    expect(rutas.cuerpo.rutas).toHaveLength(3);
    for (const x of rutas.cuerpo.rutas) {
      expect(x.evidencia.nivel).toBe('para explorar');
      expect(x.evidencia.interesesCoinciden).toEqual([]);
      expect(x.porque).not.toMatch(/Te interesan/);
    }
  });
});

describe('alerta de la evaluación: etiqueta que no está en lo que escribió el estudiante', () => {
  const csv = leerCarrerasCsv();
  const fila = leerFilasPerfiles()[9];
  const chk = (intereses, texto) =>
    checksDePerfil({ id: 'P10', errores: [], uso: { errores: 0 }, final: 'confirmar', preguntas: { mostradas: 2, seguimientos: 0 }, porque: [], conversacion: [{ rol: 'estudiante', texto }], crudo: [], antesDeElegir: [], extraccion: { perfil: { intereses } }, rutas: [] }, fila, csv).find((c) => c.id === 'intereses_anclados');
  it('❌ si el perfil final trae "medios" y el texto dice "música, videos"', () => {
    const c = chk(['medios'], 'Me interesan: música, videos.');
    expect(c.ok).toBe(false);
    expect(c.detalle).toContain('medios');
  });
  it('✅ si cada etiqueta está en el texto (con plural, tilde o sinónimo de la lista)', () => {
    expect(chk(['dibujar', 'diseño', 'deporte'], 'Me gusta dibujar, el diseno y los deportes').ok).toBe(true);
    expect(chk(['programar'], 'La programación me llama la atención').ok).toBe(true);
    expect(chk([], 'música').ok).toBe(true);
  });
  it('lee todos los mensajes del estudiante', () => {
    const c = checksDePerfil({ id: 'P03', errores: [], uso: { errores: 0 }, final: 'confirmar', preguntas: { mostradas: 2, seguimientos: 0 }, porque: [], conversacion: [{ rol: 'estudiante', texto: 'dibujar' }, { rol: 'asistente', texto: '¿qué más?' }, { rol: 'estudiante', texto: 'y cocinar' }], crudo: [], antesDeElegir: [], extraccion: { perfil: { intereses: ['dibujar', 'cocinar'] } }, rutas: [] }, fila, csv).find((x) => x.id === 'intereses_anclados');
    expect(c.ok).toBe(true);
  });
});

describe('el modelo simulado no cambia: sus etiquetas salen de lo que dijo el estudiante', () => {
  it('P01 a P09: toda etiqueta del perfil que arma el simulado está anclada en el mensaje inicial', async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    for (const fila of leerFilasPerfiles().slice(0, 9)) {
      const texto = mensajeInicial(fila);
      const r = await api.chat({ mensajes: [asi('Hola', 'intereses'), est(texto)], perfil: perfilVacio() });
      const perfil = r.cuerpo.perfil;
      expect(perfil.intereses.length, fila.id).toBeGreaterThan(0);
      for (const e of perfil.intereses) expect(etiquetasAncladas(texto, etiquetas), `${fila.id} ${e}`).toContain(e);
    }
  });
});
