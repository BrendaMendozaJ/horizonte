// De punta a punta: si el modelo escribe cosas inventadas (las de la prueba real de P03), NO llegan a la pantalla.
// Se usa un modelo falso que devuelve exactamente esas frases, la API real y las pantallas reales.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { buscarCandidatas } from '../backend/dominio/coincidencias.js';
import ComoLlego from '../src/componentes/ComoLlego.jsx';
import HojaCasa from '../src/componentes/HojaCasa.jsx';
import ListaRutas from '../src/componentes/ListaRutas.jsx';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, usar } from './ayudas-agente.js';

const perfil = { ...ejemplo('P03'), confirmado: true };
const nada = () => {};

// Lo que salió en la prueba real (P03, gpt-oss-120b, 1 de diciembre) + lo mismo en los otros campos.
const INVENTADO = [
  'hay becas y modalidades de estudio parcial que pueden ajustarse a tu presupuesto',
  'suele ser más corto y con costos más bajos, pero requiere estar al día con herramientas digitales',
  'Algunos familiares piensan que el arte no da trabajo',
  'proyectos reales o freelance',
  'gestión de contenidos',
  'excelentes',
];
const textoMalo = (i) => `Esta ruta es para ti: ${INVENTADO[i % INVENTADO.length]}.`;

function modeloQueInventa() {
  const llamadas = { presentarRutas: 0 };
  return {
    llamadas,
    modo: 'bedrock',
    conversar: async () => {
      throw new Error('no se usa');
    },
    presentarRutas: async ({ candidatas }) => {
      llamadas.presentarRutas++;
      return {
        rutas: candidatas.slice(0, 3).map((c, i) => ({
          id: c.carrera.id,
          porque: textoMalo(i),
          ojo: 'Hay becas del 100 % y mucha demanda de trabajo.', // el modelo ya no escribe el "ojo": debe ignorarse
          siguientePaso: `Contacta a un diseñador en LinkedIn: ${INVENTADO[(i + 3) % 6]}.`,
          preguntasParaCasa: [`¿Saben que ${INVENTADO[(i + 1) % 6]}?`],
        })),
      };
    },
  };
}

async function rutasConModeloQueInventa() {
  const modelo = modeloQueInventa();
  const lineas = [];
  const api = crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(JSON.stringify(x)) });
  const r = await api.rutas({ perfil });
  return { r, modelo, lineas };
}

describe('API: lo inventado por el modelo no llega a las rutas', () => {
  it('devuelve 3 rutas con plantillas y sin ninguna frase inventada', async () => {
    const { r } = await rutasConModeloQueInventa();
    expect(r.status).toBe(200);
    expect(r.cuerpo.rutas).toHaveLength(3);
    const todo = JSON.stringify(r.cuerpo.rutas).toLowerCase();
    for (const frase of INVENTADO) expect(todo, frase).not.toContain(frase.toLowerCase());
    for (const prohibida of ['linkedin', 'hay becas del', 'mucha demanda']) expect(todo, prohibida).not.toContain(prohibida);
    for (const ruta of r.cuerpo.rutas) {
      expect(ruta.origen).toEqual({ porque: 'plantilla', siguientePaso: 'plantilla', preguntasParaCasa: 'plantilla' });
    }
  });

  it('se reemplaza SIN hacer otra llamada al modelo', async () => {
    const { modelo } = await rutasConModeloQueInventa();
    expect(modelo.llamadas.presentarRutas).toBe(1);
  });

  it('el "Ojo" sale del código: la preocupación es del estudiante y lo desconocido se dice como desconocido', async () => {
    const { r } = await rutasConModeloQueInventa();
    for (const ruta of r.cuerpo.rutas) {
      const ojo = ruta.ojo.join(' ');
      expect(ojo).toContain('Dijiste que te preocupa: «que en casa piensen que el arte no da trabajo»');
      expect(ojo).toMatch(/no tiene datos para saber si es cierta/);
      expect(ojo).toMatch(/Horizonte no sabe si hay becas/);
      expect(ojo).toContain('«algo creativo con salida laboral»'); // la preferencia se conserva con sus palabras
    }
  });

  it('el registro guarda solo códigos de motivo: ni el texto del modelo ni el del estudiante', async () => {
    const { lineas } = await rutasConModeloQueInventa();
    const reemplazos = lineas.filter((l) => l.includes('texto_reemplazado'));
    expect(reemplazos.length).toBeGreaterThanOrEqual(9); // 3 rutas × 3 campos
    const todo = lineas.join('\n').toLowerCase();
    for (const frase of [...INVENTADO, 'linkedin', 'el arte no da trabajo', 'creativo con salida']) expect(todo, frase).not.toContain(frase.toLowerCase());
    expect(todo).toContain('afirma_lo_que_no_sabemos');
  });

  it('un texto válido de la IA sí se conserva y se marca como "ia"', async () => {
    const { candidatas } = buscarCandidatas(catalogo, perfil);
    const modelo = {
      modo: 'bedrock',
      presentarRutas: async () => ({
        rutas: candidatas.slice(0, 3).map((c) => ({
          id: c.carrera.id,
          porque: `Dijiste que te interesa ${c.evidencia.interesesCoinciden[0]}, y esta ruta se relaciona con eso.`,
          siguientePaso: 'Esta semana, pregúntale a un docente qué sabe de esta ruta y anota tus dudas.',
          preguntasParaCasa: ['¿Qué piensan de que explore esta ruta?'],
        })),
      }),
    };
    const api = crearApi({ catalogo, ejemplos, modelo, log: nada });
    const { rutas } = (await api.rutas({ perfil })).cuerpo;
    for (const ruta of rutas) expect(ruta.origen).toEqual({ porque: 'ia', siguientePaso: 'ia', preguntasParaCasa: 'ia' });
    expect(rutas[0].porque).toMatch(/^Dijiste que te interesa/);
  });
});

describe('Agente + API con un cliente Converse falso', () => {
  it('presentar_rutas con texto inventado: 2 llamadas en total (buscar y presentar), ninguna para corregir', async () => {
    const { candidatas } = buscarCandidatas(catalogo, perfil);
    const ids = candidatas.map((c) => c.carrera.id).slice(0, 3);
    const trampa = { rutas: ids.map((id, i) => ({ id, porque: textoMalo(i), ojo: 'Hay becas', siguientePaso: textoMalo(i + 1), preguntasParaCasa: [textoMalo(i + 2)] })) };
    const cliente = clienteFalso([usar('buscar_carreras', {}), usar('presentar_rutas', trampa)]);
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    const api = crearApi({ catalogo, ejemplos, modelo: agente, log: nada });
    const r = await api.rutas({ perfil });
    expect(r.status).toBe(200);
    expect(cliente.solicitudes).toHaveLength(2);
    expect(JSON.stringify(r.cuerpo.rutas).toLowerCase()).not.toContain('freelance');
  });

  it('el prompt de rutas ya no pide "ojo" y prohíbe lo que inventó el modelo', async () => {
    const { candidatas } = buscarCandidatas(catalogo, perfil);
    const ids = candidatas.map((c) => c.carrera.id).slice(0, 3);
    const cliente = clienteFalso([usar('presentar_rutas', { rutas: ids.map((id) => ({ id })) })]);
    const agente = crearAgente({ converse: cliente.converse, catalogo });
    await agente.presentarRutas({ perfil, candidatas });
    const { system, toolConfig } = cliente.solicitudes[0];
    const esquema = toolConfig.tools.find((t) => t.toolSpec.name === 'presentar_rutas').toolSpec.inputSchema.json;
    const item = esquema.properties.rutas.items;
    expect(Object.keys(item.properties).sort()).toEqual(['id', 'porque', 'preguntasParaCasa', 'siguientePaso']);
    expect(item.required).not.toContain('ojo');
    expect(system).toMatch(/NO escribas "ojo"/);
    for (const palabra of ['becas', 'freelance', 'más corto', 'excelente', 'cifras', 'preocupación']) expect(system, palabra).toContain(palabra);
    expect(system).not.toContain('que en casa piensen'); // nada del estudiante en el system
  });
});

describe('Pantallas: de dónde sale cada texto', () => {
  const rutasConOrigen = async (modo = 'bedrock') => {
    const api = crearApi({ catalogo, ejemplos, modelo: { ...modeloQueInventa(), modo }, log: nada });
    return (await api.rutas({ perfil })).cuerpo.rutas;
  };
  const lista = (rutas, modo) => renderToStaticMarkup(<ListaRutas rutas={rutas} modo={modo} presupuesto={600} onNinguna={nada} onReiniciar={nada} onComoLlego={nada} onHoja={nada} />);

  it('el "Ojo" dice que son reglas de Horizonte, no de la IA, en modo real y en modo de prueba', async () => {
    for (const modo of ['bedrock', 'simulado']) {
      const h = lista(await rutasConOrigen(modo), modo);
      expect(h).toContain('Ojo · Reglas de Horizonte (no es de la IA)');
      expect(h).not.toMatch(/Ojo · IA y reglas|Ojo · Interpretación de la IA/);
    }
  });

  it('el "Ojo" se ve como lista de avisos con la preocupación entre comillas como dicho por el estudiante', async () => {
    const h = lista(await rutasConOrigen(), 'bedrock');
    expect(h).toContain('Dijiste que te preocupa: «que en casa piensen que el arte no da trabajo»');
    expect(h).toContain('Horizonte no tiene datos para saber si es cierta');
  });

  it('un "porqué" que el código cambió por plantilla NO dice "Interpretación de la IA"', async () => {
    const rutas = await rutasConOrigen();
    const h = lista(rutas, 'bedrock');
    expect(h).not.toContain('Interpretación de la IA');
    expect(h).toContain('Reglas de Horizonte (no es de la IA)');
    const conIa = rutas.map((r) => ({ ...r, origen: { ...r.origen, porque: 'ia' } }));
    expect(lista(conIa, 'bedrock')).toContain('Interpretación de la IA');
  });

  it('"Cómo llego": paso y preguntas rotulados según quién los escribió', async () => {
    const [ruta] = await rutasConOrigen();
    const ver = (r) => renderToStaticMarkup(<ComoLlego ruta={r} modo="bedrock" glosario={[]} glosarioPendiente={0} onVolver={nada} onHoja={nada} />);
    const plantilla = ver(ruta);
    expect(plantilla).not.toContain('Sugerencia de la IA');
    expect(plantilla).toContain('Reglas de Horizonte (no es de la IA)');
    const ia = ver({ ...ruta, origen: { porque: 'ia', siguientePaso: 'ia', preguntasParaCasa: 'ia' } });
    expect((ia.match(/Sugerencia de la IA/g) ?? []).length).toBe(2);
    expect(plantilla).not.toMatch(/freelance|LinkedIn|becas y modalidades/i);
  });

  it('la hoja para casa nunca imprime el porqué, el ojo ni el texto de la IA de las rutas', async () => {
    const rutas = (await rutasConOrigen()).map((r) => ({ ...r, porque: 'VENENO-PORQUE', siguientePaso: 'VENENO-PASO', preguntasParaCasa: ['VENENO-PREGUNTA'], ojo: ['VENENO-OJO'] }));
    const h = renderToStaticMarkup(<HojaCasa perfil={perfil} rutas={rutas} modo="bedrock" onVolver={nada} />);
    expect(h).not.toContain('VENENO');
    expect(h).toContain('Para cada ruta falta averiguar'); // lista fija del equipo
  });
});
