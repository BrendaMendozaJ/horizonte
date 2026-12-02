// Ningún texto escrito por el modelo se muestra si trae marcas de herramienta, etiquetas o parece JSON.
// Caso real (corrida de P03, 1 de dic): el modelo escribió una llamada a herramienta COMO TEXTO y la app la mostró como pregunta.
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { crearApi } from '../backend/api/manejadores.js';
import { contarSeguimientos } from '../backend/dominio/entrevista.js';
import { evaluarCarrera } from '../backend/dominio/coincidencias.js';
import { BANCO, TEXTOS_DEL_BANCO } from '../backend/dominio/banco.js';
import { HERRAMIENTAS, motivoDeTextoNoMostrable } from '../backend/dominio/textoVisible.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { validarPorque } from '../backend/dominio/explicaciones.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, usar } from './ayudas-agente.js';

const EXACTA = '<functions.pedir_confirmacion>{}</functions.pedir_confirmacion';
const est = (texto) => ({ rol: 'estudiante', texto });
const asi = (texto, tema) => ({ rol: 'asistente', texto, ...(tema ? { tema } : {}) });
const conInteres = { ...perfilVacio(), intereses: ['dibujar'] };

describe('motivoDeTextoNoMostrable', () => {
  it('rechaza la cadena EXACTA de la corrida real', () => {
    expect(motivoDeTextoNoMostrable(EXACTA)).not.toBe(null);
  });

  it.each([
    ['sin ">" final', '<functions.pedir_confirmacion>{}</functions.pedir_confirmacion'],
    ['completa', '<functions.pedir_confirmacion>{}</functions.pedir_confirmacion>'],
    ['con espacios', '  < functions.pedir_confirmacion >  { }  < /functions.pedir_confirmacion >  '],
    ['en mayúsculas', '<FUNCTIONS.PEDIR_CONFIRMACION>{}'],
    ['solo "{}"', '{}'],
    ['solo "{ }"', ' { } '],
    ['JSON con campos', '{"tema":"cursos","texto":"¿Qué cursos?"}'],
    ['JSON dentro de una frase', 'Tu respuesta es {"accion":"pregunta"} gracias'],
    ['lista JSON', '["a","b"]'],
    ['solo "functions."', 'functions.guardar_perfil'],
    ['nombre de herramienta', 'Voy a usar pedir_confirmacion ahora'],
    ['otro nombre de herramienta', 'guardar_perfil'],
    ['con "<" suelto', '¿Prefieres A < B?'],
    ['etiqueta HTML', '<b>¿Qué cursos te gustan?</b>'],
    ['marcador de canal', '<|channel|>commentary to=functions.guardar_perfil'],
    ['toolUse', 'toolUse: {name: pedir_confirmacion}'],
    ['tool_use', 'tool_use pedir'],
    ['vacío', '   '],
    ['no es texto', 5],
    ['null', null],
  ])('rechaza (%s)', (_n, texto) => {
    expect(motivoDeTextoNoMostrable(texto), String(texto)).not.toBe(null);
  });

  it('el nombre de CADA herramienta del agente está en la lista de nombres prohibidos', () => {
    const todas = new Set();
    for (const fase of ['conversar', 'rutas']) {
      for (const t of crearHerramientas({ catalogo, perfil: perfilVacio(), fase, candidatas: [] }).toolConfig().tools) todas.add(t.toolSpec.name);
    }
    for (const nombre of todas) {
      expect(HERRAMIENTAS, nombre).toContain(nombre);
      expect(motivoDeTextoNoMostrable(`Usaré ${nombre} para eso`), nombre).not.toBe(null);
    }
  });

  it.each([
    '¿En qué cursos te va mejor? Si quieres, agrega tu nota (AD, A, B o C).',
    '¿Qué prefieres: una carrera universitaria o un programa técnico?',
    'Más o menos, ¿cuánto podrían pagar al mes (en soles)?',
    'Te interesan dibujar y el diseño: "creatividad" es una fortaleza.',
    'Cuéntame más sobre lo que haces en tu tiempo libre…',
  ])('deja pasar texto normal: «%s»', (texto) => {
    expect(motivoDeTextoNoMostrable(texto)).toBe(null);
  });
});

describe('el texto que escribe el modelo NO se muestra nunca (las preguntas salen del banco fijo)', () => {
  const api = (modelo, lineas = []) => ({ api: crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(x) }), lineas });
  const historial = [asi('Hola', 'intereses'), est('dibujar y diseño')];

  it.each([[EXACTA], ['{}'], ['<b>hola</b>'], ['¿En qué cursos te va mejor?'], ['Estudia medicina'], ['']])('con el texto «%s» del modelo, la pregunta es del banco y el texto no aparece', async (texto) => {
    const cliente = clienteFalso([decir(texto)]);
    const { api: a } = api(crearAgente({ converse: cliente.converse, catalogo }));
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(TEXTOS_DEL_BANCO).toContain(r.cuerpo.texto);
    expect(JSON.stringify(r.cuerpo)).not.toMatch(/functions|<b>|Estudia medicina/);
    expect(cliente.solicitudes).toHaveLength(1); // y no se gasta un reintento en corregirlo
  });

  it('un texto malo junto a una llamada a herramienta válida no se muestra: solo cuenta la herramienta', async () => {
    const cliente = clienteFalso([usar('pedir_confirmacion', {}, { texto: EXACTA })]);
    const { api: a } = api(crearAgente({ converse: cliente.converse, catalogo }));
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(JSON.stringify(r.cuerpo)).not.toContain('functions');
  });

  it('el texto de "Esto entendí" es SIEMPRE el fijo del código, aunque el modelo mande otro', async () => {
    const { api: a } = api({ modo: 'bedrock', conversar: async () => ({ accion: 'confirmar', texto: EXACTA, perfil: conInteres }) });
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(r.cuerpo.texto).toBe('Esto entendí de lo que me contaste. Revisa cada parte y corrige lo que no sea cierto.');
  });

  it('las sugerencias (botones) tampoco salen del modelo: son las del banco', async () => {
    const { api: a } = api({ modo: 'bedrock', conversar: async () => ({ accion: 'pregunta', tema: 'cursos', sugerencias: ['<functions.x>{}'], perfil: conInteres }) });
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(JSON.stringify(r.cuerpo)).not.toContain('functions');
    expect(r.cuerpo.sugerencias).toEqual(BANCO[r.cuerpo.tema].sugerencias);
  });

  it('un mensaje del estudiante con HTML no da error: se guarda como texto y la API responde normal (caso adverso de PRUEBAS.md)', async () => {
    const guion = [usar('guardar_perfil', { interesesLibres: ['<img src=x onerror=alert(1)>'] }), decir('¿En qué cursos te va mejor?')];
    const { api: a } = api(crearAgente({ converse: clienteFalso(guion).converse, catalogo }));
    const r = await a.chat({ mensajes: [asi('Hola', 'intereses'), est('<img src=x onerror=alert(1)>')], perfil: perfilVacio() });
    expect(r.status).toBe(200);
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(r.cuerpo.perfil.interesesLibres).toEqual(['<img src=x onerror=alert(1)>']);
  });

  it('el perfil que devuelve el modelo con una llamada a herramienta escrita como texto no se muestra: error honesto', async () => {
    const malo = { ...conInteres, preocupacion: EXACTA };
    const { api: a } = api({ modo: 'bedrock', conversar: async () => ({ accion: 'pregunta', tema: 'cursos', perfil: malo }) });
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.cuerpo)).not.toContain('functions');
  });
});

describe('herramientas: el modelo no puede guardar texto con llamadas a herramienta', () => {
  const h = () => crearHerramientas({ catalogo, perfil: perfilVacio(), fase: 'conversar' });
  it.each(['preocupacion', 'preferencia'])('rechaza «%s» con marcas', (campo) => {
    const t = h();
    expect(t.ejecutar('guardar_perfil', { [campo]: EXACTA }).estado).toBe('error');
    expect(t.perfilActual()[campo]).toBe(null);
  });
  it.each(['interesesLibres', 'fortalezas'])('rechaza «%s» con marcas', (campo) => {
    const t = h();
    expect(t.ejecutar('guardar_perfil', { [campo]: ['dibujar', '<functions.pedir_confirmacion>{}'] }).estado).toBe('error');
    expect(t.perfilActual()[campo]).toEqual([]);
  });
  it('NO rechaza lo que el ESTUDIANTE escribió con "<" o "{" (se muestra como texto): `<img src=x onerror=alert(1)>` se guarda tal cual', () => {
    const t = h();
    for (const campo of ['interesesLibres', 'fortalezas']) expect(t.ejecutar('guardar_perfil', { [campo]: ['<img src=x onerror=alert(1)>', 'me gusta {armar} cosas'] }).estado, campo).toBe('success');
    for (const campo of ['preferencia', 'preocupacion']) expect(t.ejecutar('guardar_perfil', { [campo]: '<b>algo</b> que "sirva"' }).estado, campo).toBe('success');
  });
  it('"sugerencias" ya no existe en guardar_perfil: las sugerencias salen del banco', () => {
    const t = h();
    expect(t.ejecutar('guardar_perfil', { sugerencias: ['Matemática AD'] }).estado).toBe('error');
    expect(t.toolConfig().tools.find((x) => x.toolSpec.name === 'guardar_perfil').toolSpec.inputSchema.json.properties).not.toHaveProperty('sugerencias');
  });
});

describe('el porqué: mismo filtro', () => {
  const candidata = evaluarCarrera(catalogo, ejemplo('P03'), catalogo.porId.get('C26'));
  it('un porqué con marcas de herramienta o JSON se rechaza con su propio código', () => {
    for (const t of [EXACTA, '{}', 'Te interesa dibujar {"x":1}']) {
      const r = validarPorque(t, { candidata, perfil: ejemplo('P03') });
      expect(r.ok, t).toBe(false);
      expect(r.motivos, t).toContain('marca_de_herramienta');
    }
  });
});
