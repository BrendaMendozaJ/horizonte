// Una etiqueta de interés solo se acepta si el estudiante la dijo (o es un sinónimo obvio de una lista fija y corta). Si no, se DESCARTA.
// Caso real (corrida de P10): la estudiante escribió "música, videos", el modelo guardó la etiqueta "medios" y salió
// "Te interesan los medios" en el porqué y "Me interesan los medios" en la hoja para casa.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { promptConversar } from '../backend/agente/prompt.js';
import { SINONIMOS_PENDIENTES_DE_REVISION, anclarIntereses, etiquetasAncladas, textoAnclado } from '../backend/dominio/anclaje.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { checksDePerfil, leerCarrerasCsv } from '../scripts/eval/ejecutar.js';
import { leerFilasPerfiles, mensajeInicial } from '../scripts/eval/casos.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import HojaCasa from '../src/componentes/HojaCasa.jsx';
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

describe('anclarIntereses: lo que no se acepta se DESCARTA (no pasa a interesesLibres)', () => {
  const antes = perfilVacio();
  it('quita la etiqueta sin ancla de intereses y NO la agrega al texto libre', () => {
    const r = anclarIntereses({ ...perfilVacio(), intereses: ['medios', 'dibujar'], interesesLibres: ['música'] }, antes, 'me gusta dibujar, música y videos', etiquetas);
    expect(r.perfil.intereses).toEqual(['dibujar']);
    expect(r.perfil.interesesLibres).toEqual(['música']); // las palabras que ella escribió se quedan tal cual
    expect(r.descartadas).toEqual(['medios']);
  });
  it('las palabras que escribió se conservan tal como las escribió (mayúsculas, tildes, orden)', () => {
    const libres = ['Música', 'videos', 'varias cosas'];
    const r = anclarIntereses({ ...perfilVacio(), intereses: ['medios'], interesesLibres: libres }, antes, 'Música, videos, varias cosas', etiquetas);
    expect(r.perfil.interesesLibres).toEqual(libres);
    expect(r.perfil.interesesLibres.join(' ').toLowerCase()).not.toContain('medios');
  });
  it('lo que ya estaba guardado antes (por ejemplo, elegido por la persona en la pantalla) no se toca', () => {
    const r = anclarIntereses({ ...perfilVacio(), intereses: ['medios'] }, { ...perfilVacio(), intereses: ['medios'] }, 'otra cosa', etiquetas);
    expect(r.perfil.intereses).toEqual(['medios']);
    expect(r.descartadas).toEqual([]);
  });
  it('no modifica el perfil que recibe', () => {
    const modelo = { ...perfilVacio(), intereses: ['medios'] };
    anclarIntereses(modelo, antes, 'música', etiquetas);
    expect(modelo.intereses).toEqual(['medios']);
  });
});

describe('API con un modelo que intenta guardar "medios" sin que el texto lo diga', () => {
  it('se descarta (no queda ni en intereses ni en interesesLibres) y se registra sin texto del estudiante', async () => {
    const lineas = [];
    const r = await chatCon([usar('guardar_perfil', { intereses: ['medios'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })], 'música, videos', perfilVacio(), lineas);
    expect(r.status).toBe(200);
    expect(r.cuerpo.perfil.intereses).toEqual([]);
    expect(r.cuerpo.perfil.interesesLibres).toEqual([]);
    expect(JSON.stringify(r.cuerpo.perfil)).not.toMatch(/medios/);
    const e = lineas.find((l) => l.evento === 'interes_no_anclado');
    expect(e).toEqual({ evento: 'interes_no_anclado', cantidad: 1, etiquetas: ['medios'] }); // solo cantidad y etiquetas del catálogo
    expect(JSON.stringify(lineas)).not.toMatch(/música|videos/);
  });
  it('lo mismo con el perfil que devuelve el modelo sin pasar por herramientas', async () => {
    const modelo = { modo: 'bedrock', conversar: async () => ({ accion: 'pregunta', tema: 'cursos', perfil: { ...perfilVacio(), intereses: ['medios'], interesesLibres: ['música', 'videos'] } }) };
    const r = await crearApi({ catalogo, ejemplos, modelo, log: () => {} }).chat({ mensajes: [asi('Hola', 'intereses'), est('música, videos')], perfil: perfilVacio() });
    expect(r.cuerpo.perfil.intereses).toEqual([]);
    expect(r.cuerpo.perfil.interesesLibres).toEqual(['música', 'videos']); // lo que escribió, tal cual; sin "medios"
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
    expect(r.cuerpo.perfil.interesesLibres).toEqual(['música', 'videos', 'varias cosas']); // tal como los escribió; sin "medios"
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

describe('con "música, videos, varias cosas" nada menciona "medios": ni el texto libre, ni "Esto entendí", ni la hoja para casa', () => {
  const textoP10 = mensajeInicial(leerFilasPerfiles()[9]);
  const nada = () => {};
  it('el perfil, "Esto entendí" y la hoja para casa', async () => {
    const r = await chatCon([usar('guardar_perfil', { intereses: ['medios'], interesesLibres: ['música', 'videos', 'varias cosas'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })], textoP10);
    const perfil = r.cuerpo.perfil;
    expect(perfil.interesesLibres.join(' ')).not.toMatch(/medios/i);
    const confirmacion = renderToStaticMarkup(<Confirmacion modo="bedrock" etiquetas={catalogo.etiquetas} ocupado={false} error={null} aviso={null} perfil={perfil} onCambiar={nada} onConfirmar={nada} onCorregir={nada} onReintentar={nada} />);
    // «medios» sí sale como OPCIÓN del desplegable "Agregar un interés" (es una etiqueta del catálogo); lo que no puede salir es entre lo que ella contó.
    // Tampoco entre las PROPUESTAS ("+ medios (por «videos»)"): esas son botones que ella decide tocar, no algo que dijo.
    const finDeLoContado = confirmacion.includes('Temas parecidos') ? confirmacion.indexOf('Temas parecidos') : confirmacion.indexOf('Agregar un interés');
    const loQueContó = confirmacion.slice(confirmacion.indexOf('Lo que te interesa'), finDeLoContado);
    expect(loQueContó).not.toMatch(/medios/i);
    const propuestas = confirmacion.slice(finDeLoContado, confirmacion.indexOf('Agregar un interés'));
    expect(propuestas).toMatch(/<button[^>]*aria-label="Sumar medios, parecido a videos"/); // solo como botón, si ella quiere
    expect(loQueContó).toContain('música'); // lo que sí escribió se ve tal cual
    expect(loQueContó).toContain('varias cosas');
    const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
    const rutas = (await api.rutas({ perfil: { ...perfil, confirmado: true } })).cuerpo;
    const hoja = renderToStaticMarkup(<HojaCasa perfil={{ ...perfil, confirmado: true }} rutas={rutas.rutas} modo="bedrock" onVolver={nada} />);
    expect(hoja).not.toMatch(/medios/i);
    expect(hoja).toMatch(/Me interesa:<\/strong>[^<]*música, videos, varias cosas/);
    expect(JSON.stringify(rutas)).not.toMatch(/medios/i); // ni en los porqués, ni en los avisos, ni en las tarjetas
  });
});

describe('el prompt de la conversación trae la regla de los intereses', () => {
  const prompt = promptConversar({ catalogo });
  it('dice qué es un interés y que no se guardan etiquetas que la persona no dijo', () => {
    expect(prompt).toContain('Los intereses son lo que la persona dice que le gusta o disfruta.');
    expect(prompt).toContain('Lo que se le da bien (fortalezas) y sus notas no son intereses.');
    expect(prompt).toContain('No guardes etiquetas que la persona no haya dicho.');
  });
  it('está en la parte de CÓMO GUARDAR, junto a la regla de "intereses"', () => {
    const guardar = prompt.slice(prompt.indexOf('CÓMO GUARDAR'));
    expect(guardar).toContain('No guardes etiquetas que la persona no haya dicho.');
  });
});
