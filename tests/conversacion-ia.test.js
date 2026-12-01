// Prioridad 2 del ajuste de P03: conservar la preferencia con las palabras del estudiante, tope de preguntas
// y aceptar "no sé" sin insistir. Todo con un cliente Converse FALSO (no se llama a ningún modelo).
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearHerramientas } from '../backend/agente/herramientas.js';
import { MAX_PREGUNTAS, contextoConversar, promptConversar } from '../backend/agente/prompt.js';
import { tipoPreferido } from '../backend/dominio/coincidencias.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearApi } from '../backend/api/manejadores.js';
import { TEXTOS_DEL_BANCO } from '../backend/dominio/banco.js';
import { catalogo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, usar } from './ayudas-agente.js';

const est = (texto) => ({ rol: 'estudiante', texto });
const asi = (texto) => ({ rol: 'asistente', texto });
const historial = (preguntas) => [...Array.from({ length: preguntas }, (_, i) => [asi(`Pregunta ${i + 1}`), est(`Respuesta ${i + 1}`)]).flat()];
const herramientas = (perfil = perfilVacio()) => crearHerramientas({ catalogo, perfil, fase: 'conversar' });

describe('la preferencia se conserva con las palabras del estudiante', () => {
  const guardar = (h, preferencia) => h.ejecutar('guardar_perfil', { preferencia });

  it('guarda "algo creativo con salida laboral" tal cual, aunque no sea universidad ni técnico', () => {
    const h = herramientas();
    expect(guardar(h, 'algo creativo con salida laboral').estado).toBe('success');
    expect(h.perfilActual().preferencia).toBe('algo creativo con salida laboral');
    expect(tipoPreferido(h.perfilActual().preferencia)).toBe(null); // no se inventa un tipo
  });

  it('una respuesta posterior se SUMA: no borra lo que dijo antes', () => {
    const h = herramientas();
    guardar(h, 'algo creativo con salida laboral');
    guardar(h, 'universidad');
    expect(h.perfilActual().preferencia).toBe('algo creativo con salida laboral; universidad');
    expect(tipoPreferido(h.perfilActual().preferencia)).toBe('Carrera universitaria');
  });

  it('repetir lo mismo no duplica, y una versión más completa reemplaza a la corta', () => {
    const h = herramientas();
    guardar(h, 'algo creativo con salida laboral');
    guardar(h, 'Algo creativo');
    expect(h.perfilActual().preferencia).toBe('algo creativo con salida laboral');
    guardar(h, 'algo creativo con salida laboral y cerca de casa');
    expect(h.perfilActual().preferencia).toBe('algo creativo con salida laboral y cerca de casa');
  });

  it('si el estudiante cambia de idea, queda el conflicto a la vista (ambos tipos → no se decide por él) y puede editarlo en "Esto entendí"', () => {
    const h = herramientas();
    guardar(h, 'universidad');
    guardar(h, 'mejor un programa técnico');
    expect(h.perfilActual().preferencia).toBe('universidad; mejor un programa técnico');
    expect(tipoPreferido(h.perfilActual().preferencia)).toBe(null);
  });

  it('si se pasa del largo permitido, avisa al modelo y no guarda nada a medias', () => {
    const h = herramientas({ ...perfilVacio(), preferencia: 'a'.repeat(150) });
    const r = guardar(h, 'b'.repeat(100));
    expect(r.estado).toBe('error');
    expect(h.perfilActual().preferencia).toBe('a'.repeat(150));
  });

  it('el prompt le pide guardarla con SUS palabras y sin convertirla en otra categoría', () => {
    const p = promptConversar({ catalogo });
    expect(p).toMatch(/"preferencia": guarda lo que el estudiante diga con SUS palabras/);
    expect(p).toContain('algo creativo con salida laboral');
    expect(p).toMatch(/No la conviertas en otra categoría/);
  });
});

describe('preguntas de seguimiento y "no sé"', () => {
  const p = promptConversar({ catalogo });

  it('el prompt limita las preguntas de seguimiento a 2 en toda la conversación', () => {
    expect(p).toMatch(/Preguntas de seguimiento[^\n]*máximo 2 en TODA la conversación/);
  });

  it('el prompt manda aceptar "no sé" sin insistir ni reformular la misma pregunta', () => {
    expect(p).toMatch(/"no sé"/);
    expect(p).toMatch(/no insistas, no repitas la pregunta con otras palabras/);
  });

  it('el tope de 7 preguntas está en el contexto y en el código (la API lo aplica: ver los tests de tope)', () => {
    expect(MAX_PREGUNTAS).toBe(7);
    expect(contextoConversar(perfilVacio(), { preguntasHechas: 3 })).toContain('Llevas 3 preguntas hechas de un máximo de 7');
    expect(contextoConversar(perfilVacio(), { preguntasHechas: 7 })).toMatch(/No hagas otra pregunta[^\n]*pedir_confirmacion/);
  });

  it('el contexto del conteo lo pone el código y va en el mensaje de usuario, nunca en el system', async () => {
    const cliente = clienteFalso([decir('¿Algo más?')]);
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    await agente.conversar({ mensajes: [...historial(2), est('hola')], perfil: perfilVacio() });
    const s = cliente.solicitudes[0];
    expect(s.messages[0].content[0].text).toContain('Llevas 2 preguntas hechas');
    expect(s.system).not.toContain('Llevas 2 preguntas');
  });
});

describe('tope de 7 preguntas en el código (lo aplica la API, no el agente ni el prompt)', () => {
  const apiConModelo = (guion) => {
    const cliente = clienteFalso(guion);
    return crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: cliente.converse, catalogo }), log: () => {} });
  };
  const conInteres = { ...perfilVacio(), intereses: ['dibujar'] };
  const preguntasHechas = (n) => Array.from({ length: n }, (_, i) => [{ rol: 'asistente', texto: `Pregunta ${i + 1}`, tema: i === 0 ? 'intereses' : undefined }, { rol: 'estudiante', texto: `Respuesta ${i + 1}` }]).flat();

  it('con 7 preguntas hechas y algún interés, aunque el modelo quiera preguntar otra vez, se pasa a "Esto entendí"', async () => {
    const r = await apiConModelo([usar('tema_de_la_pregunta', { tema: 'cursos' })]).chat({ mensajes: preguntasHechas(7), perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(r.cuerpo.perfil.intereses).toEqual(['dibujar']);
    expect(r.cuerpo.perfil.confirmado).toBe(false);
  });

  it('guarda lo último que contó antes de pasar a confirmar', async () => {
    const r = await apiConModelo([usar('guardar_perfil', { fortalezas: ['paciencia'] }), usar('tema_de_la_pregunta', { tema: 'cursos' })]).chat({ mensajes: preguntasHechas(7), perfil: conInteres });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(r.cuerpo.perfil.fortalezas).toEqual(['paciencia']);
  });

  it('con 5 preguntas hechas (respuestas con contenido) todavía puede preguntar, del banco', async () => {
    const r = await apiConModelo([usar('tema_de_la_pregunta', { tema: 'preocupacion' })]).chat({ mensajes: preguntasHechas(5), perfil: conInteres });
    expect(r.cuerpo).toMatchObject({ tipo: 'pregunta', tema: 'preocupacion', origen: 'fijo' });
    expect(TEXTOS_DEL_BANCO).toContain(r.cuerpo.texto);
  });
});

describe('el razonamiento del modelo no se mezcla con lo que se muestra', () => {
  it('el modelo puede razonar y escribir lo que quiera: NADA de eso llega a la respuesta (la pregunta sale del banco)', async () => {
    const respuesta = {
      output: {
        message: {
          role: 'assistant',
          content: [{ reasoningContent: { reasoningText: { text: 'RAZONAMIENTO-INTERNO: el estudiante parece indeciso', signature: 'x' } } }, { text: '¿En qué cursos te va mejor?' }],
        },
      },
      stopReason: 'end_turn',
      usage: { inputTokens: 10, outputTokens: 200 },
    };
    const cliente = clienteFalso([respuesta]);
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    const r = await agente.conversar({ mensajes: [est('dibujar')], perfil: perfilVacio() });
    expect(r.texto).toBeUndefined();
    expect(JSON.stringify(r)).not.toMatch(/RAZONAMIENTO|cursos te va mejor/);
    // y de punta a punta
    const api = crearApi({ catalogo, ejemplos, modelo: crearAgente({ converse: clienteFalso([respuesta]).converse, catalogo }), log: () => {} });
    const e = await api.chat({ mensajes: [{ rol: 'asistente', texto: 'Hola', tema: 'intereses' }, est('dibujar')], perfil: perfilVacio() });
    expect(JSON.stringify(e.cuerpo)).not.toMatch(/RAZONAMIENTO|cursos te va mejor/);
  });

  it('si el modelo solo devolvió razonamiento (sin texto ni herramienta), no se gasta un reintento: el código elige la pregunta', async () => {
    const soloRazona = { output: { message: { role: 'assistant', content: [{ reasoningContent: { reasoningText: { text: 'pienso…' } } }] } }, stopReason: 'end_turn', usage: { inputTokens: 1, outputTokens: 1 } };
    const cliente = clienteFalso([soloRazona]);
    const r = await crearAgente({ converse: cliente.converse, catalogo }).conversar({ mensajes: [est('hola')], perfil: perfilVacio() });
    expect(r).toMatchObject({ accion: 'pregunta' });
    expect(cliente.solicitudes).toHaveLength(1);
  });
});
