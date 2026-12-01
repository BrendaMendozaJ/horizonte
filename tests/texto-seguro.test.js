// Ningún texto escrito por el modelo se muestra si trae marcas de herramienta, etiquetas o parece JSON.
// Caso real (corrida de P03, 1 de dic): el modelo escribió una llamada a herramienta COMO TEXTO y la app la mostró como pregunta.
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { crearApi } from '../backend/api/manejadores.js';
import { contarSeguimientos } from '../backend/dominio/entrevista.js';
import { evaluarCarrera } from '../backend/dominio/coincidencias.js';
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

describe('el agente: texto inválido → descarta, reintenta UNA vez y, si vuelve a fallar, no muestra nada', () => {
  const conversar = (guion, mensajes = [est('dibujar')]) => {
    const cliente = clienteFalso(guion);
    const eventos = [];
    const agente = crearAgente({ converse: cliente.converse, catalogo, registrar: (m) => eventos.push(m) });
    return agente.conversar({ mensajes, perfil: conInteres }).then((r) => ({ r, cliente, eventos }));
  };

  it('si el reintento sale bien, se muestra la pregunta buena y la mala jamás', async () => {
    const { r, cliente, eventos } = await conversar([decir(EXACTA), decir('¿En qué cursos te va mejor?')]);
    expect(r).toMatchObject({ accion: 'pregunta', texto: '¿En qué cursos te va mejor?' });
    expect(JSON.stringify(r)).not.toContain('functions');
    expect(cliente.solicitudes).toHaveLength(2);
    expect(eventos[0].descartados).toBe(1);
  });

  it('el reintento le dice qué pasó, sin repetir el texto malo como instrucción', async () => {
    const { cliente } = await conversar([decir(EXACTA), decir('¿Cursos?')]);
    const ultimo = cliente.solicitudes[1].messages.at(-1);
    expect(ultimo.role).toBe('user');
    expect(ultimo.content[0].text).toMatch(/marcas de herramienta|etiquetas/i);
  });

  it('si vuelve a fallar, devuelve accion "invalida" (sin texto) y lo cuenta', async () => {
    const { r, cliente, eventos } = await conversar([decir(EXACTA), decir('{}')]);
    expect(r).toMatchObject({ accion: 'invalida' });
    expect(r.texto).toBeUndefined();
    expect(JSON.stringify(r)).not.toContain('functions');
    expect(Object.keys(r).sort()).toEqual(['accion', 'motivo', 'perfil']); // ninguna clave de texto
    expect(cliente.solicitudes).toHaveLength(2); // un solo reintento
    expect(eventos[0].descartados).toBe(2);
    expect(eventos[0].codigoError).toBe(null); // no es una falla del modelo: se resuelve con la pregunta de respaldo
  });

  it('un texto malo junto a una llamada a herramienta válida no se muestra: solo cuenta la herramienta', async () => {
    const { r } = await conversar([usar('pedir_confirmacion', {}, { texto: EXACTA })]);
    expect(r.accion).toBe('confirmar');
    expect(JSON.stringify(r)).not.toContain('functions');
  });
});

describe('la API: nunca muestra el texto malo y no lo cuenta para el tope', () => {
  const api = (modelo, lineas = []) => ({ api: crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(x) }), lineas });
  const modeloQue = (respuesta) => ({ modo: 'bedrock', conversar: async () => respuesta });
  const historial = [asi('Hola', 'intereses'), est('dibujar y diseño')];

  it('con el perfil ya suficiente (hay un interés), pasa a "Esto entendí" en vez de mostrar el texto', async () => {
    const { api: a, lineas } = api(modeloQue({ accion: 'invalida', perfil: conInteres }));
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(r.cuerpo.texto).toBe('Esto entendí de lo que me contaste. Revisa cada parte y corrige lo que no sea cierto.');
    expect(lineas).toContainEqual({ evento: 'texto_descartado', donde: 'chat', motivo: 'invalido_tras_reintento' });
  });

  it('sin ningún interés, usa la pregunta fija de respaldo (marcada como seguimiento) y no el texto malo', async () => {
    const { api: a } = api(modeloQue({ accion: 'invalida', perfil: perfilVacio() }));
    const r = await a.chat({ mensajes: historial, perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(r.cuerpo.texto).toMatch(/necesito saber un poco más de ti/);
    expect(r.cuerpo.tema).toBe('seguimiento');
    expect(JSON.stringify(r.cuerpo)).not.toContain('functions');
  });

  it('sin interés y con el cupo de seguimientos agotado, pasa a "Esto entendí" (nunca una 3.ª pregunta de seguimiento)', async () => {
    const { api: a } = api(modeloQue({ accion: 'invalida', perfil: perfilVacio() }));
    const r = await a.chat({ mensajes: [asi('a', 'seguimiento'), est('x'), asi('b', 'seguimiento'), est('y')], perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('confirmar');
  });

  it('defensa en profundidad: si un modelo (no el agente) devuelve la cadena como "pregunta", tampoco se muestra', async () => {
    for (const texto of [EXACTA, '{}', '<b>hola</b>']) {
      const { api: a } = api(modeloQue({ accion: 'pregunta', texto, tema: 'cursos', perfil: conInteres }));
      const r = await a.chat({ mensajes: historial, perfil: conInteres });
      expect(JSON.stringify(r.cuerpo), texto).not.toMatch(/functions|<b>/);
      expect(r.cuerpo.texto, texto).toBe('Esto entendí de lo que me contaste. Revisa cada parte y corrige lo que no sea cierto.');
      expect(r.cuerpo.tipo).toBe('confirmar');
    }
  });

  it('el texto descartado NO cuenta como pregunta mostrada: no gasta el cupo de 2 seguimientos', async () => {
    // Se descartan 3 seguidas: si contaran, el cupo (2) se acabaría. Después, una pregunta de seguimiento válida sí se puede mostrar.
    const mensajes = [asi('Hola', 'intereses'), est('x')];
    let perfil = conInteres;
    for (let i = 0; i < 3; i++) {
      const { api: a } = api(modeloQue({ accion: 'pregunta', texto: EXACTA, tema: 'seguimiento', perfil }));
      const r = await a.chat({ mensajes, perfil });
      expect(r.cuerpo.tipo).toBe('confirmar'); // se descartó, no se agregó nada al historial
    }
    expect(contarSeguimientos(mensajes).seguimientos).toBe(0);
    const { api: b } = api(modeloQue({ accion: 'pregunta', texto: '¿Qué más te gusta?', tema: 'seguimiento', perfil }));
    const r = await b.chat({ mensajes, perfil });
    expect(r.cuerpo).toMatchObject({ tipo: 'pregunta', tema: 'seguimiento' }); // el 1.º seguimiento real
  });

  it('un fallback de pregunta fija SÍ cuenta (es una pregunta realmente mostrada)', async () => {
    const mensajes = [asi('Hola', 'intereses'), est('x')];
    const { api: a } = api(modeloQue({ accion: 'invalida', perfil: perfilVacio() }));
    const r = await a.chat({ mensajes, perfil: perfilVacio() });
    expect(contarSeguimientos([...mensajes, asi(r.cuerpo.texto, r.cuerpo.tema)]).seguimientos).toBe(1);
  });

  it('el texto de "Esto entendí" es SIEMPRE el fijo del código, aunque el modelo mande otro', async () => {
    const { api: a } = api(modeloQue({ accion: 'confirmar', texto: EXACTA, perfil: conInteres }));
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(r.cuerpo.texto).toBe('Esto entendí de lo que me contaste. Revisa cada parte y corrige lo que no sea cierto.');
  });

  it('las sugerencias con marcas se descartan (la pregunta buena se muestra sin ellas)', async () => {
    const { api: a } = api(modeloQue({ accion: 'pregunta', texto: '¿Qué cursos te gustan?', tema: 'cursos', sugerencias: ['Matemática', '<functions.x>{}'], perfil: conInteres }));
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('pregunta');
    expect(r.cuerpo.sugerencias).toBeUndefined();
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
    const { api: a } = api(modeloQue({ accion: 'pregunta', texto: '¿Qué cursos?', tema: 'cursos', perfil: malo }));
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.cuerpo)).not.toContain('functions');
  });

  it('con agente y cliente Converse falso, de punta a punta: texto malo ×2 → "Esto entendí" sin mostrar nada raro, con 2 llamadas', async () => {
    const cliente = clienteFalso([decir(EXACTA), decir(EXACTA)]);
    const { api: a, lineas } = api(crearAgente({ converse: cliente.converse, catalogo }));
    const r = await a.chat({ mensajes: historial, perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(cliente.solicitudes).toHaveLength(2);
    expect(JSON.stringify([r.cuerpo, lineas])).not.toContain('functions');
  });
});

describe('herramientas: el modelo no puede guardar texto con marcas ni sugerencias con marcas', () => {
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
  it('rechaza sugerencias con marcas y deja pasar las normales', () => {
    const t = h();
    expect(t.ejecutar('guardar_perfil', { sugerencias: ['<functions.x>'] }).estado).toBe('error');
    expect(t.ejecutar('guardar_perfil', { sugerencias: ['Matemática AD'] }).estado).toBe('success');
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
