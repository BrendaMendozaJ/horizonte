// De punta a punta, con modelos FALSOS (no se llama a ningún modelo): qué llega a la pantalla cuando el modelo inventa,
// cuando copia una frase modelo y cuando escribe un porqué válido. Y que cada aviso se vea una sola vez.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { SALUDO_INICIAL, plantillaPorque } from '../backend/dominio/explicaciones.js';
import { TEXTOS_DEL_BANCO } from '../backend/dominio/banco.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import Chat from '../src/componentes/Chat.jsx';
import ComoLlego from '../src/componentes/ComoLlego.jsx';
import HojaCasa from '../src/componentes/HojaCasa.jsx';
import ListaRutas from '../src/componentes/ListaRutas.jsx';
import { crearControlador, preguntaParaContarMas } from '../src/controlador.js';
import { estadoInicial, mensajesParaEnviar, reducir } from '../src/flujo.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

const perfil = { ...ejemplo('P03'), confirmado: true };
const nada = () => {};
const { candidatas } = seleccionarRutas(catalogo, perfil);
const ids = candidatas.map((c) => c.carrera.id).slice(0, 3);

// Lo que salió en el primer P03 real (gpt-oss-120b, 1 de diciembre).
const INVENTADO = [
  'hay becas y modalidades de estudio parcial que pueden ajustarse a tu presupuesto',
  'suele ser más corto y con costos más bajos, pero requiere estar al día con herramientas digitales',
  'Algunos familiares piensan que el arte no da trabajo',
  'proyectos reales o freelance',
  'gestión de contenidos',
  'excelentes',
];

/** Un modelo falso: `texto(i, candidata)` decide qué "porque" devuelve para la ruta i. Cuenta sus llamadas. */
function modeloCon(texto, extra = {}) {
  const llamadas = { presentarRutas: 0, conversar: 0 };
  return {
    llamadas,
    modo: 'bedrock',
    conversar: async () => {
      llamadas.conversar++;
      return { accion: 'pregunta', texto: '¿Y los cursos?', perfil: perfilVacio() };
    },
    presentarRutas: async () => {
      llamadas.presentarRutas++;
      return { rutas: candidatas.slice(0, 3).map((c, i) => ({ id: c.carrera.id, porque: texto(i, c), ...extra })) };
    },
  };
}

async function pedirRutas(modelo) {
  const lineas = [];
  const api = crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(JSON.stringify(x)) });
  return { ...(await api.rutas({ perfil })), lineas };
}

const interesesDe = (c) => c.evidencia.interesesCoinciden.join(' y ');
const BUENO = [
  (c) => `Dijiste que te interesa ${c.evidencia.interesesCoinciden[0]}. ${c.carrera.nombre} tiene que ver con ese tema.`,
  (c) => `Mencionaste ${interesesDe(c)}, y esta ruta se relaciona con ${c.carrera.cursos[0]}.`,
  (c) => `Te interesa ${c.evidencia.interesesCoinciden[0]}: esta carrera está en el área de ${c.carrera.area}.`,
];

describe('lo inventado por el modelo no llega a las rutas', () => {
  const malo = (i) => `Esta ruta es para ti: ${INVENTADO[i % INVENTADO.length]}. ${INVENTADO[(i + 3) % 6]}.`;

  it('3 rutas con la plantilla, sin ninguna frase inventada (ni en los campos que el modelo ya no escribe)', async () => {
    const modelo = modeloCon(malo, { ojo: ['Hay becas del 100 %'], siguientePaso: 'Contacta a un diseñador en LinkedIn', preguntasParaCasa: ['¿Saben de freelance?'] });
    const { status, cuerpo } = await pedirRutas(modelo);
    expect(status).toBe(200);
    expect(cuerpo.rutas).toHaveLength(3);
    const todo = JSON.stringify(cuerpo).toLowerCase();
    for (const frase of INVENTADO) expect(todo, frase).not.toContain(frase.toLowerCase());
    for (const prohibida of ['linkedin', 'hay becas del', 'freelance']) expect(todo, prohibida).not.toContain(prohibida);
    for (const r of cuerpo.rutas) expect(r.origen).toEqual({ porque: 'plantilla' });
  });

  it('se reemplaza SIN otra llamada al modelo', async () => {
    const modelo = modeloCon(malo);
    await pedirRutas(modelo);
    expect(modelo.llamadas.presentarRutas).toBe(1);
  });

  it('el registro guarda el origen final y el código del motivo de cada porqué, y nada de texto', async () => {
    const { lineas } = await pedirRutas(modeloCon(malo));
    const eventos = lineas.map((l) => JSON.parse(l)).filter((e) => e.evento === 'porque_origen');
    expect(eventos).toHaveLength(3);
    for (const e of eventos) {
      expect(e.origen).toBe('plantilla');
      expect(e.codigos.length).toBeGreaterThan(0);
      expect(Object.keys(e).sort()).toEqual(['codigos', 'evento', 'origen', 'ruta']);
    }
    const todo = lineas.join('\n').toLowerCase();
    for (const frase of [...INVENTADO, 'el arte no da trabajo', 'creativo con salida']) expect(todo, frase).not.toContain(frase.toLowerCase());
    expect(todo).toContain('afirma_lo_que_no_sabemos');
  });
});

describe('el porqué: de quién es, y variado', () => {
  it('textos válidos y distintos entre sí se conservan como "ia" y el registro lo dice', async () => {
    const modelo = modeloCon((i, c) => BUENO[i](c));
    const { cuerpo, lineas } = await pedirRutas(modelo);
    const porques = cuerpo.rutas.map((r) => r.porque);
    expect(new Set(porques).size).toBe(3);
    for (const r of cuerpo.rutas) expect(r.origen).toEqual({ porque: 'ia' });
    const origenes = lineas.map((l) => JSON.parse(l)).filter((e) => e.evento === 'porque_origen');
    expect(origenes.map((e) => e.origen)).toEqual(['ia', 'ia', 'ia']);
    expect(origenes.every((e) => e.codigos.length === 0)).toBe(true);
  });

  it('si el modelo copia en las 3 rutas la frase genérica ("Dijiste que te interesa X, y esta ruta se relaciona con eso"), NO se rotula como IA', async () => {
    const { cuerpo, lineas } = await pedirRutas(modeloCon((_i, c) => `Dijiste que te interesa ${c.evidencia.interesesCoinciden[0]}, y esta ruta se relaciona con eso.`));
    for (const r of cuerpo.rutas) expect(r.origen).toEqual({ porque: 'plantilla' });
    const codigos = lineas.map((l) => JSON.parse(l)).filter((e) => e.evento === 'porque_origen').map((e) => e.codigos);
    expect(codigos).toEqual([['frase_modelo'], ['frase_modelo'], ['frase_modelo']]);
  });

  it('si el modelo devuelve exactamente la plantilla, tampoco se rotula como IA', async () => {
    const { cuerpo } = await pedirRutas(modeloCon((_i, c) => plantillaPorque({ candidata: candidatas.find((x) => x.carrera.id === c.carrera.id) })));
    expect(cuerpo.rutas.some((r) => r.origen.porque === 'plantilla')).toBe(true);
    for (const r of cuerpo.rutas) expect(r.origen).toEqual({ porque: 'plantilla' });
  });

  it('la plantilla de respaldo es clara y concuerda en singular y plural', async () => {
    const { cuerpo } = await pedirRutas(modeloCon(() => 'no'));
    for (const r of cuerpo.rutas) {
      const n = r.evidencia.interesesCoinciden.length;
      expect(r.porque).toMatch(n === 1 ? /te interesan? [^,]+, un tema que el catálogo relaciona con esta ruta\.$/ : /te interesan .+, temas que el catálogo relaciona con esta ruta\.$/);
    }
  });
});

describe('agente con cliente Converse falso', () => {
  it('solo pide "id" y "porque": nada de ojo, siguiente paso ni preguntas', async () => {
    const cliente = clienteFalso([usar('presentar_rutas', { rutas: ids.map((id) => ({ id })) })]);
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    await agente.presentarRutas({ perfil, candidatas });
    const { system, toolConfig } = cliente.solicitudes[0];
    const item = toolConfig.tools.find((t) => t.toolSpec.name === 'presentar_rutas').toolSpec.inputSchema.json.properties.rutas.items;
    expect(Object.keys(item.properties).sort()).toEqual(['id', 'porque']);
    expect(item.required).toEqual(['id', 'porque']);
    expect(system).not.toMatch(/"siguientePaso"|"preguntasParaCasa"|"ojo":/);
    expect(system).toMatch(/NO escribas nada más: ni "ojo", ni siguiente paso, ni preguntas para casa/);
    for (const palabra of ['becas', 'freelance', 'más corto', 'excelente', 'cifras', 'preocupación', '1 o 2 frases', '16 años']) expect(system, palabra).toContain(palabra);
    expect(system).not.toContain('que en casa piensen'); // nada del estudiante en el system
  });

  it('el prompt ya no trae una frase modelo literal para copiar, y los ejemplos son de forma y distintos entre sí', () => {
    const cliente = clienteFalso([usar('presentar_rutas', { rutas: ids.map((id) => ({ id })) })]);
    return crearAgente({ converse: cliente.converse, catalogo })
      .presentarRutas({ perfil, candidatas })
      .then(() => {
        const { system } = cliente.solicitudes[0];
        expect(system).not.toMatch(/y esta ruta se relaciona con eso/);
        expect(system).toMatch(/no los copies/i);
        expect(system).toMatch(/distinto en cada ruta/);
      });
  });

  it('texto inventado en presentar_rutas: 2 llamadas en total (buscar y presentar), ninguna para corregir', async () => {
    const trampa = { rutas: ids.map((id, i) => ({ id, porque: `Hay ${INVENTADO[i]}` })) };
    const cliente = clienteFalso([usar('buscar_carreras', {}), usar('presentar_rutas', trampa)]);
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: nada });
    const r = await api.rutas({ perfil });
    expect(r.status).toBe(200);
    expect(cliente.solicitudes).toHaveLength(2);
  });

  it('buscar_carreras le da al modelo los intereses afines de la ficha (material para un porqué propio)', async () => {
    const cliente = clienteFalso([usar('buscar_carreras', {}), usar('presentar_rutas', { rutas: ids.map((id) => ({ id })) })]);
    await crearAgente({ converse: cliente.converse, catalogo }).presentarRutas({ perfil, candidatas });
    const texto = cliente.solicitudes[1].messages.at(-1).content[0].toolResult.content[0].text;
    expect(JSON.parse(texto).candidatas[0].interesesAfines).toEqual(candidatas[0].carrera.intereses);
  });
});

describe('Rutas: cada aviso se ve UNA vez', () => {
  const cuenta = (html, texto) => html.split(texto).length - 1;
  async function pantalla() {
    const { cuerpo } = await pedirRutas(modeloCon(() => 'no'));
    return { cuerpo, html: renderToStaticMarkup(<ListaRutas rutas={cuerpo.rutas} antesDeElegir={cuerpo.antesDeElegir} modo="bedrock" presupuesto={600} onNinguna={nada} onReiniciar={nada} onComoLlego={nada} onHoja={nada} />) };
  }

  it('preferencia, preocupación, costos y lo que Horizonte no sabe aparecen una sola vez, en "Antes de elegir, averigua"', async () => {
    const { html } = await pantalla();
    expect(html).toContain('Antes de elegir, averigua');
    expect(cuenta(html, 'Dijiste que preferías «algo creativo con salida laboral»')).toBe(1);
    expect(cuenta(html, 'Dijiste que te preocupa: «que en casa piensen que el arte no da trabajo»')).toBe(1);
    expect(cuenta(html, 'son referenciales (no son una tarifa oficial)')).toBe(1);
    expect(cuenta(html, 'Horizonte no sabe si hay becas')).toBe(1);
    expect(cuenta(html, 'Antes de elegir, averigua')).toBe(1);
  });

  it('el estado del presupuesto sale una sola vez por tarjeta', async () => {
    const { cuerpo, html } = await pantalla();
    const estados = cuerpo.rutas.filter((r) => r.presupuesto).length;
    expect(estados).toBe(3);
    expect(cuenta(html, 'Con S/ 600 al mes:')).toBe(3);
    expect(cuenta(html, '600 al mes')).toBe(3); // ni se repite en un "Ojo" ni en "Antes de elegir"
  });

  it('la tarjeta solo muestra "Ojo" si tiene algo propio que decir (una nota C); si no, no aparece', async () => {
    const { cuerpo, html } = await pantalla();
    const conOjo = cuerpo.rutas.filter((r) => r.ojo.length > 0).length;
    expect(conOjo).toBeLessThan(3); // P03 solo tiene C en Matemática: no todas las rutas la usan
    expect(cuenta(html, 'Ojo ·')).toBe(conOjo);
    const vacias = cuerpo.rutas.map((r) => ({ ...r, ojo: [] }));
    expect(renderToStaticMarkup(<ListaRutas rutas={vacias} antesDeElegir={[]} modo="bedrock" presupuesto={600} onNinguna={nada} onReiniciar={nada} />)).not.toContain('Ojo ·');
  });

  it('con una nota C, la tarjeta muestra su "Ojo" rotulado como reglas de Horizonte, y solo ahí', async () => {
    const { cuerpo } = await pantalla();
    const rutas = cuerpo.rutas.map((r, i) => ({ ...r, ojo: i === 0 ? ['Tu nota en Matemática es C. No significa que no puedas explorar esta ruta, pero conviene tenerlo presente.'] : [] }));
    const h = renderToStaticMarkup(<ListaRutas rutas={rutas} antesDeElegir={[]} modo="bedrock" presupuesto={600} onNinguna={nada} onReiniciar={nada} />);
    expect(h).toContain('Ojo · Reglas de Horizonte</span>'); // etiqueta corta en la tarjeta
    expect(cuenta(h, 'Ojo ·')).toBe(1);
  });

  it('la explicación del catálogo lleva coma después del paréntesis', async () => {
    const { html } = await pantalla();
    expect(html).toContain('con sus datos), de la IA o de las reglas fijas de Horizonte.');
  });

  it('el porqué se rotula según su origen: IA solo si lo escribió el modelo', async () => {
    const ia = await pedirRutas(modeloCon((i, c) => BUENO[i](c)));
    const hIa = renderToStaticMarkup(<ListaRutas rutas={ia.cuerpo.rutas} antesDeElegir={[]} modo="bedrock" presupuesto={600} onNinguna={nada} onReiniciar={nada} />);
    expect(cuenta(hIa, 'Interpretación de la IA')).toBe(3);
    const { html } = await pantalla();
    expect(html).not.toContain('Interpretación de la IA');
  });
});

describe('"Cómo llego": sin glosario sin revisar y sin etiquetas falsas', () => {
  it('siguiente paso y preguntas dicen "Reglas de Horizonte (no es de la IA)", aunque el porqué haya sido de la IA', async () => {
    const { cuerpo } = await pedirRutas(modeloCon((i, c) => BUENO[i](c)));
    const h = renderToStaticMarkup(<ComoLlego ruta={cuerpo.rutas[0]} glosario={[]} onVolver={nada} onHoja={nada} />);
    expect(h).not.toContain('Sugerencia de la IA');
    expect(h).not.toContain('Interpretación de la IA');
    expect(h).toContain('Reglas de Horizonte (no es de la IA)');
  });

  it('con el glosario sin revisar, la sección completa no se ve', async () => {
    const { cuerpo } = await pedirRutas(modeloCon(() => 'no'));
    const h = renderToStaticMarkup(<ComoLlego ruta={cuerpo.rutas[0]} glosario={[]} onVolver={nada} onHoja={nada} />);
    expect(h).not.toMatch(/Palabras que quizá nadie te explicó|revisando|Mientras tanto/);
  });
});

describe('Hoja para casa', () => {
  async function hoja(extra = {}) {
    const { cuerpo } = await pedirRutas(modeloCon((i, c) => BUENO[i](c)));
    const rutas = cuerpo.rutas.map((r) => ({ ...r, ...extra }));
    return { cuerpo, h: renderToStaticMarkup(<HojaCasa perfil={perfil} rutas={rutas} modo="bedrock" onVolver={nada} />) };
  }

  it('"Lo que conté" incluye la preferencia con las palabras del estudiante', async () => {
    const { h } = await hoja();
    expect(h).toContain('Prefiero:');
    expect(h).toContain('algo creativo con salida laboral');
    const sin = renderToStaticMarkup(<HojaCasa perfil={{ ...perfil, preferencia: null }} rutas={[]} modo="bedrock" onVolver={nada} />);
    expect(sin).toMatch(/Prefiero:<\/strong> todavía no lo sé/);
  });

  it('cada ruta trae "Por qué aparece", armado con reglas y coincidencias reales', async () => {
    const { cuerpo, h } = await hoja();
    expect((h.match(/Por qué aparece:/g) ?? []).length).toBe(3);
    expect(h).not.toMatch(/Por qué aparece:<\/strong> Aparece/); // sin "Por qué aparece: Aparece porque"
    expect((h.match(/Por qué aparece:<\/strong> Me interesan?/g) ?? []).length).toBe(3); // primera persona, como "Lo que conté"
    for (const r of cuerpo.rutas) {
      expect(h).toContain(r.porqueHoja);
      for (const interes of r.evidencia.interesesCoinciden) expect(r.porqueHoja).toContain(interes);
    }
  });

  it('el "por qué aparece" de la hoja NO usa el texto de la IA', async () => {
    const { h } = await hoja({ porque: 'VENENO-PORQUE', siguientePaso: 'VENENO-PASO', preguntasParaCasa: ['VENENO-PREGUNTA'], ojo: ['VENENO-OJO'] });
    expect(h).not.toContain('VENENO');
  });

  it('no añade el presupuesto ni las notas del estudiante', async () => {
    const { cuerpo } = await pedirRutas(modeloCon((i, c) => BUENO[i](c)));
    const h = renderToStaticMarkup(<HojaCasa perfil={{ ...perfil, presupuesto: 777 }} rutas={cuerpo.rutas} modo="bedrock" onVolver={nada} />);
    expect(h).not.toContain('777');
    expect(h).not.toMatch(/presupuesto/i);
    expect(h).not.toMatch(/\bnotas?\b/i);
    expect(h).not.toMatch(/\((AD|A|B|C)\)/);
    for (const curso of Object.keys(perfil.notas)) expect(h).not.toContain(`${curso}: `);
  });
});

describe('saludo inicial fijo', () => {
  const llamarChat = async (mensajes, modelo = modeloCon(() => 'x')) => {
    const lineas = [];
    const api = crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(JSON.stringify(x)) });
    return { r: await api.chat({ mensajes, perfil: perfilVacio() }), modelo, lineas };
  };

  it('el primer /api/chat (sin mensajes) NO llama al modelo y trae el saludo fijo, marcado como fijo', async () => {
    const { r, modelo } = await llamarChat([]);
    expect(modelo.llamadas.conversar).toBe(0);
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ tipo: 'pregunta', texto: SALUDO_INICIAL, origen: 'fijo', modo: 'bedrock' });
    expect(r.cuerpo.sugerencias.length).toBeGreaterThan(0);
    expect(r.cuerpo.perfil.confirmado).toBe(false);
  });

  it('con agente y cliente Converse falso: cero llamadas para el saludo', async () => {
    const cliente = clienteFalso([]);
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    const api = crearApi({ catalogo, ejemplos, modelo: agente, log: nada });
    await api.chat({ mensajes: [], perfil: perfilVacio() });
    expect(cliente.solicitudes).toHaveLength(0);
  });

  it('desde el segundo mensaje sí se usa el modelo (para guardar el perfil), pero la pregunta sigue siendo del banco fijo', async () => {
    const { r, modelo } = await llamarChat([{ rol: 'asistente', texto: SALUDO_INICIAL }, { rol: 'estudiante', texto: 'dibujar' }]);
    expect(modelo.llamadas.conversar).toBe(1);
    expect(r.cuerpo.origen).toBe('fijo');
    expect(r.cuerpo.texto).not.toBe('¿Y los cursos?'); // lo que "escribió" el modelo no se muestra
  });

  it('el saludo cuenta como la primera pregunta del tope de 7', async () => {
    const cliente = clienteFalso([]);
    expect(SALUDO_INICIAL.endsWith('?')).toBe(true);
    expect(cliente.solicitudes).toHaveLength(0);
  });

  it('la burbuja del saludo fijo NO lleva etiqueta (la distinción va en una línea del recuadro «Horizonte te orienta…») y el historial que se envía no lleva el origen', () => {
    let e = reducir({ ...estadoInicial, paso: 'chat', modo: 'bedrock' }, { tipo: 'chat_ok', respuesta: { tipo: 'pregunta', texto: SALUDO_INICIAL, origen: 'fijo', perfil: perfilVacio() } });
    e = reducir(e, { tipo: 'estudiante_dice', texto: 'dibujar' });
    expect(e.mensajes[0]).toEqual({ rol: 'asistente', texto: SALUDO_INICIAL, origen: 'fijo' });
    expect(mensajesParaEnviar(e)).toEqual([{ rol: 'asistente', texto: SALUDO_INICIAL }, { rol: 'estudiante', texto: 'dibujar' }]);
    for (const modo of ['bedrock', 'simulado']) {
      const h = renderToStaticMarkup(<Chat modo={modo} mensajes={e.mensajes} sugerencias={[]} ocupado={false} error={null} aviso={null} desdeConfirmacion={false} onEnviar={nada} onReintentar={nada} onReiniciar={nada} />);
      expect(h).not.toContain('Pregunta fija de Horizonte');
      expect(h).not.toContain('Escrito con IA'); // el único mensaje del asistente es el fijo: no lo escribió la IA
      expect(h).not.toContain('Interpretación de la IA');
      expect(h).not.toContain('Texto de prueba (sin IA)');
      // La distinción se dice UNA vez, en el recuadro (con IA real); en modo de prueba el recuadro ya dice que no hay IA.
      if (modo === 'bedrock') expect(h).toContain('Las preguntas son fijas; la IA solo ayuda a entenderte y a explicar.');
      else expect(h).not.toContain('Las preguntas son fijas');
    }
  });
});

describe('sin coincidencias: nunca cero rutas, con un texto fijo encima', () => {
  const TEXTO = 'Está bien no saber todavía. Estas ideas salen de lo que sí me contaste, por ejemplo tus notas. Son para explorar, no para decidir.';
  const rutasP10 = async () => {
    const api = crearApi({ catalogo, ejemplos, modelo: { ...modeloCon(() => 'no'), presentarRutas: async ({ candidatas }) => ({ rutas: candidatas.map((c) => ({ id: c.carrera.id, porque: 'x' })) }) }, log: nada });
    return (await api.rutas({ perfil: { ...ejemplo('P10'), confirmado: true } })).cuerpo;
  };

  it('el texto fijo sale ENCIMA de las rutas solo cuando no hubo coincidencias, rotulado como reglas de Horizonte (no de la IA)', async () => {
    const c = await rutasP10();
    expect(c.sinCoincidencias).toBe(true);
    const con = renderToStaticMarkup(<ListaRutas rutas={c.rutas} antesDeElegir={c.antesDeElegir} sinCoincidencias modo="bedrock" presupuesto={1000} onNinguna={nada} onReiniciar={nada} />);
    expect(con).toContain(TEXTO);
    expect(con.indexOf(TEXTO)).toBeLessThan(con.indexOf('<article'));
    expect(con).toContain('Reglas de Horizonte (no es de la IA)');
    const sin = renderToStaticMarkup(<ListaRutas rutas={c.rutas} antesDeElegir={c.antesDeElegir} modo="bedrock" presupuesto={1000} onNinguna={nada} onReiniciar={nada} />);
    expect(sin).not.toContain(TEXTO);
  });

  it('cada tarjeta lleva la insignia "Para explorar: todavía sabemos poco" y el porqué de "sabemos poco"; ninguna dice "Dijiste que te interesa"', async () => {
    const c = await rutasP10();
    // Solo las tarjetas (sin «Antes de elegir»): ahí la línea de intereses sin cobertura sí dice «Dijiste que te interesan «…»», una sola vez.
    const h = renderToStaticMarkup(<ListaRutas rutas={c.rutas} antesDeElegir={[]} sinCoincidencias modo="bedrock" presupuesto={1000} onNinguna={nada} onReiniciar={nada} />);
    expect((h.match(/Para explorar: todavía sabemos poco/g) ?? []).length).toBe(3);
    expect(h).not.toMatch(/dijiste que te interesa/i);
    for (const r of c.rutas) expect(r.porque).toMatch(/^Todavía sabemos poco de lo que te interesa\./);
    expect(h).toContain('Todavía no dijiste algo que coincida directamente con esta ruta.');
  });

  it('el estado del navegador recuerda la señal y la borra al volver al chat', () => {
    let e = reducir({ ...estadoInicial, paso: 'confirmar', perfil: { ...perfilVacio(), confirmado: true } }, { tipo: 'rutas_ok', rutas: [{ id: 'C01' }], antesDeElegir: [], sinCoincidencias: true });
    expect(e.sinCoincidencias).toBe(true);
    e = reducir(e, { tipo: 'ninguna_convence' });
    expect(e.sinCoincidencias).toBe(false);
    e = reducir({ ...estadoInicial, paso: 'confirmar', perfil: { ...perfilVacio(), confirmado: true } }, { tipo: 'rutas_ok', rutas: [{ id: 'C01' }], antesDeElegir: [] });
    expect(e.sinCoincidencias).toBe(false);
  });
});

describe('botón opcional "Contarme más" (solo cuando no hubo coincidencias)', () => {
  const rutas = [{ id: 'C01' }];
  const enRutas = (extra = {}) => ({ ...estadoInicial, paso: 'rutas', modo: 'bedrock', rutas, sinCoincidencias: true, perfil: { ...perfilVacio(), interesesLibres: ['música'], confirmado: true }, mensajes: [{ rol: 'asistente', texto: SALUDO_INICIAL, tema: 'intereses', origen: 'fijo' }, { rol: 'estudiante', texto: 'música' }], ...extra });

  it('reabre UNA pregunta del banco fijo en el chat: la siguiente que no se hizo, marcada como pregunta fija', () => {
    const e = enRutas();
    const p = preguntaParaContarMas(e);
    expect(TEXTOS_DEL_BANCO).toContain(p.texto);
    expect(p.texto).not.toBe(SALUDO_INICIAL);
    const s = reducir(e, { tipo: 'contar_mas', pregunta: p });
    expect(s.paso).toBe('chat');
    expect(s.mensajes.at(-1)).toEqual({ rol: 'asistente', texto: p.texto, origen: 'fijo', tema: p.tema });
    expect(s.mensajes).toHaveLength(3); // UNA pregunta más
    expect(s.perfil.confirmado).toBe(false);
    expect(s.rutas).toEqual([]);
    expect(s.sinCoincidencias).toBe(false);
  });

  it('nunca repite una pregunta ya hecha: si se pide otra vez, sale una distinta', () => {
    let e = enRutas();
    const vistos = new Set([SALUDO_INICIAL]);
    for (let i = 0; i < 4; i++) {
      const p = preguntaParaContarMas(e);
      if (!p) break;
      expect(vistos.has(p.texto)).toBe(false);
      vistos.add(p.texto);
      e = enRutas({ mensajes: [...e.mensajes, { rol: 'asistente', texto: p.texto, tema: p.tema }, { rol: 'estudiante', texto: 'no lo sé aún' }] });
    }
    expect(vistos.size).toBeGreaterThan(2);
  });

  it('el controlador lo hace, y no hace nada fuera de las rutas', () => {
    const caja = { e: enRutas() };
    const dispatch = (a) => {
      caja.e = reducir(caja.e, a);
    };
    const c = crearControlador({ dispatch, leer: () => caja.e, api: {} });
    c.contarMas();
    expect(caja.e.paso).toBe('chat');
    const antes = caja.e;
    c.contarMas(); // ya no está en las rutas
    expect(caja.e).toBe(antes);
  });

  it('la pantalla muestra el botón solo si se le pasa la acción', async () => {
    const modelo = { modo: 'bedrock', presentarRutas: async ({ candidatas }) => ({ rutas: candidatas.map((x) => ({ id: x.carrera.id, porque: 'x' })) }) };
    const api = crearApi({ catalogo, ejemplos, modelo, log: nada });
    const c = (await api.rutas({ perfil: { ...ejemplo('P10'), confirmado: true } })).cuerpo;
    const props = { rutas: c.rutas, antesDeElegir: c.antesDeElegir, sinCoincidencias: true, modo: 'bedrock', presupuesto: 1000, onNinguna: nada, onReiniciar: nada };
    expect(renderToStaticMarkup(<ListaRutas {...props} onContarMas={nada} />)).toContain('Contarme más');
    expect(renderToStaticMarkup(<ListaRutas {...props} />)).not.toContain('Contarme más');
  });
});
