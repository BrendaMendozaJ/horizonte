// Flujo completo de quien no sabe qué contar: "no se", "no se" → "Esto entendí" vacío → confirmar → 3 rutas de áreas distintas.
// Sin red ni modelo real: la API de verdad con el agente y un cliente Converse falso; el controlador y el reductor de verdad.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { BANCO } from '../backend/dominio/banco.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import ListaRutas from '../src/componentes/ListaRutas.jsx';
import { ErrorApi } from '../src/api.js';
import { crearControlador } from '../src/controlador.js';
import { estadoInicial, reducir } from '../src/flujo.js';
import { BOTON_IDEAS, TEXTO_CONFIRMAR_VACIO, TEXTO_SIN_DATOS } from '../src/textos.js';
import { catalogo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

function montar(guion) {
  const cliente = clienteFalso(guion);
  const registros = [];
  const agente = crearAgente({ converse: cliente.converse, catalogo, registrar: (m) => registros.push({ evento: 'modelo', ...m }) });
  const backend = crearApi({ catalogo, ejemplos, modelo: agente, log: (x) => registros.push(x) });
  const salida = (r) => {
    if (r.status !== 200) throw new ErrorApi(r.cuerpo?.mensaje ?? 'error');
    return r.cuerpo;
  };
  const api = {
    obtenerInicio: async () => ({ modo: 'bedrock', etiquetas: catalogo.etiquetas, ejemplos: [], glosario: [], glosarioPendiente: 0 }),
    enviarChat: async (mensajes, perfil) => salida(await backend.chat({ mensajes, perfil })),
    pedirRutas: async (perfil) => salida(await backend.rutas({ perfil })),
  };
  const caja = { estado: { ...estadoInicial, paso: 'portada', modo: 'bedrock', etiquetas: catalogo.etiquetas } };
  const c = crearControlador({ dispatch: (a) => (caja.estado = reducir(caja.estado, a)), leer: () => caja.estado, api });
  return { c, cliente, registros, dispatch: (a) => (caja.estado = reducir(caja.estado, a)), get e() { return caja.estado; } };
}
const nada = () => {};
const temaDe = (tema) => usar('tema_de_la_pregunta', { tema });

describe('"no se", "no se" → "Esto entendí" vacío → ver ideas → 3 rutas', () => {
  const n = montar([temaDe('cursos'), temaDe('fortalezas')]);

  it('1. el saludo es fijo y no llama al modelo', async () => {
    await n.c.empezar();
    expect(n.e.paso).toBe('chat');
    expect(n.cliente.solicitudes).toHaveLength(0);
  });

  it('2. "no se" dos veces: la entrevista termina en "Esto entendí", con el perfil vacío y sin error', async () => {
    await n.c.enviar('no se');
    expect(n.e.paso).toBe('chat');
    expect(n.e.mensajes.filter((m) => m.rol === 'asistente').at(-1).tema).not.toBe('intereses'); // no se insiste con lo mismo
    await n.c.enviar('no se');
    expect(n.e.paso).toBe('confirmar');
    expect(n.e.error).toBe(null);
    expect(n.e.perfil).toMatchObject({ intereses: [], interesesLibres: [], fortalezas: [], notas: {}, presupuesto: null });
    expect(n.registros).toContainEqual({ evento: 'entrevista_fin', motivo: 'sin_respuestas' });
  });

  it('3. "Esto entendí" no es un callejón sin salida: texto fijo, fichas tocables y botón "Ver ideas para explorar" activo', () => {
    const h = renderToStaticMarkup(<Confirmacion modo="bedrock" etiquetas={catalogo.etiquetas} perfil={n.e.perfil} ocupado={false} error={null} aviso={null} onCambiar={nada} onConfirmar={nada} onCorregir={nada} onReintentar={nada} />);
    expect(h).toContain(TEXTO_CONFIRMAR_VACIO);
    expect(h).not.toMatch(/Todavía no tengo ningún interés|<select/);
    expect((h.match(/aria-pressed="false"/g) ?? []).length).toBe(12);
    expect(h).toMatch(/<button[^>]*class="boton principal ancho"[^>]*>Ver ideas para explorar<\/button>/);
    expect(h).not.toMatch(/<button[^>]*disabled=""[^>]*>Ver ideas/);
    expect(BOTON_IDEAS).toBe('Ver ideas para explorar');
  });

  it('4. confirmar: 3 rutas de áreas DISTINTAS, sin error, con el texto fijo encima y sin llamar al modelo', async () => {
    const llamadasAntes = n.cliente.solicitudes.length;
    await n.c.confirmar();
    expect(n.e.paso).toBe('rutas');
    expect(n.e.error).toBe(null);
    expect(n.e.sinDatos).toBe(true);
    expect(n.e.rutas).toHaveLength(3);
    expect(new Set(n.e.rutas.map((r) => r.catalogo.area)).size).toBe(3);
    expect(new Set(n.e.rutas.map((r) => r.id)).size).toBe(3);
    for (const r of n.e.rutas) {
      expect(r.porque).toBe(`Es una idea para que veas cómo es el área de ${r.catalogo.area}.`);
      expect(r.evidencia.interesesCoinciden).toEqual([]);
    }
    expect(n.cliente.solicitudes).toHaveLength(llamadasAntes); // las rutas no gastaron ninguna llamada al modelo
    const h = renderToStaticMarkup(<ListaRutas rutas={n.e.rutas} antesDeElegir={n.e.antesDeElegir} sinCoincidencias={n.e.sinCoincidencias} sinDatos={n.e.sinDatos} modo="bedrock" presupuesto={null} onNinguna={nada} onReiniciar={nada} onContarMas={nada} />);
    expect(h).toContain(TEXTO_SIN_DATOS);
    expect(h).toContain('Contarme más');
  });

  it('5. "Contarme más" reabre la pregunta de intereses (la que nunca se contestó)', async () => {
    n.c.contarMas();
    expect(n.e.paso).toBe('chat');
    expect(n.e.mensajes.at(-1)).toMatchObject({ rol: 'asistente', tema: 'intereses', texto: BANCO.intereses.variantes[1] });
    expect(n.e.sinDatos).toBe(false);
  });

  it('6. los registros no guardan lo que escribió ni datos del perfil', () => {
    const texto = JSON.stringify(n.registros);
    expect(texto).not.toMatch(/no s[eé]\b/i);
    expect(texto).not.toMatch(/"(porque|texto|mensajes|perfil|interesesLibres)"/);
    for (const r of n.registros) expect(Object.keys(r)).not.toContain('texto');
  });
});

describe('otras formas de decir que no sabe dan el mismo camino', () => {
  it.each([['No sé', 'no sé'], ['todavía no sabe', 'aún no sé'], ['—', 'no lo sé aún']])('«%s» y «%s»', async (a, b) => {
    const n = montar([temaDe('cursos'), temaDe('fortalezas')]);
    await n.c.empezar();
    await n.c.enviar(a);
    await n.c.enviar(b);
    expect(n.e.paso).toBe('confirmar');
    await n.c.confirmar();
    expect(n.e.paso).toBe('rutas');
    expect(new Set(n.e.rutas.map((r) => r.catalogo.area)).size).toBe(3);
  });

  it('si toca una ficha en "Esto entendí" y confirma, ya hay datos: salen rutas de ese interés (ya no las ideas "sin datos")', async () => {
    const { alternarEtiqueta } = await import('../src/componentes/Actividades.jsx');
    const ids = seleccionarRutas(catalogo, { ...perfilVacio(), intereses: ['dibujar'], confirmado: true }).candidatas.map((c) => c.carrera.id);
    // 2 turnos del chat y, como ahora SÍ hay una ruta con evidencia, la llamada de rutas (buscar_carreras y presentar_rutas)
    const n = montar([temaDe('cursos'), temaDe('fortalezas'), usar('buscar_carreras', {}), usar('presentar_rutas', { rutas: ids.map((id) => ({ id, porque: 'x' })) })]);
    await n.c.empezar();
    await n.c.enviar('no se');
    await n.c.enviar('no se');
    expect(n.e.paso).toBe('confirmar');
    // lo que hace la pantalla al tocar una ficha: editar_perfil con alternarEtiqueta
    n.dispatch({ tipo: 'editar_perfil', perfil: alternarEtiqueta(n.e.perfil, 'dibujar') });
    expect(n.e.perfil.intereses).toEqual(['dibujar']);
    const llamadasAntes = n.cliente.solicitudes.length;
    await n.c.confirmar();
    expect(n.e.paso).toBe('rutas');
    expect(n.e.error).toBe(null);
    expect(n.e.sinDatos).toBe(false);
    expect(n.e.rutas.map((r) => r.id)).toEqual(ids);
    expect(n.e.rutas.some((r) => r.evidencia.interesesCoinciden.includes('dibujar'))).toBe(true);
    expect(n.cliente.solicitudes.length - llamadasAntes).toBe(2); // con una ruta con evidencia sí se le pide el porqué a la IA
  });
});
