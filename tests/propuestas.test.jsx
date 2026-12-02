// "videos → medios": el código PROPONE temas del catálogo para lo escrito con sus palabras; solo el estudiante los suma.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { MAX_PROPUESTAS, PROPUESTAS_PENDIENTES_DE_REVISION, proponerEtiquetas, propuestasPara } from '../backend/dominio/propuestas.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const E = catalogo.etiquetas;
const nada = () => {};

describe('propuestasPara: lista fija, solo etiquetas que existen', () => {
  it.each([
    ['editar videos', ['medios', 'contar historias']],
    ['videos', ['medios', 'contar historias']],
    ['jugar videojuegos', ['crear aplicaciones', 'tecnología']],
    ['música', ['creatividad']],
    ['TikTok', ['redes sociales', 'medios']],
  ])('«%s» → %j', (texto, esperado) => {
    expect(propuestasPara(texto, E)).toEqual(esperado);
  });

  it.each(['varias cosas', 'juegos de mesa', 'editar textos', 'no sé', '', null])('«%s» no propone nada', (texto) => {
    expect(propuestasPara(texto, E)).toEqual([]);
  });

  it('toda etiqueta de la lista existe en el catálogo (no se propone algo que no da rutas)', () => {
    for (const [, etiquetas] of PROPUESTAS_PENDIENTES_DE_REVISION) for (const e of etiquetas) expect(E, e).toContain(e);
  });
});

describe('proponerEtiquetas: para "Esto entendí"', () => {
  it('P10 («música, videos, varias cosas»): propone creatividad, medios y contar historias, diciendo por qué', () => {
    expect(proponerEtiquetas(ejemplo('P10'), E)).toEqual([
      { etiqueta: 'creatividad', desde: 'música' },
      { etiqueta: 'medios', desde: 'videos' },
      { etiqueta: 'contar historias', desde: 'videos' },
    ]);
  });

  it('no propone lo que ya eligió, no repite y no pasa del máximo', () => {
    const p = { intereses: ['medios'], interesesLibres: ['videos', 'mis videos', 'tiktok', 'música', 'videojuegos'] };
    const r = proponerEtiquetas(p, E);
    expect(r.map((x) => x.etiqueta)).not.toContain('medios');
    expect(new Set(r.map((x) => x.etiqueta)).size).toBe(r.length);
    expect(r.length).toBeLessThanOrEqual(MAX_PROPUESTAS);
  });

  it('no modifica el perfil (es solo una propuesta)', () => {
    const p = ejemplo('P10');
    const antes = structuredClone(p);
    proponerEtiquetas(p, E);
    expect(p).toEqual(antes);
  });
});

describe('pantalla "Esto entendí"', () => {
  const dibujar = (perfil) =>
    renderToStaticMarkup(<Confirmacion modo="simulado" etiquetas={E} ocupado={false} error={null} aviso={null} perfil={perfil} onCambiar={nada} onConfirmar={nada} onCorregir={nada} onReintentar={nada} />);

  it('muestra las propuestas como botones «+ …», con el porqué, sin sumarlas', () => {
    const html = dibujar(ejemplo('P10'));
    expect(html).toContain('Súmalos solo si te representan');
    expect(html.replaceAll('<!-- -->', '')).toContain('+ medios');
    expect(html).toContain('por «videos»');
    expect(html).toContain('aria-label="Sumar medios, parecido a videos"');
  });

  it('sin texto libre que se parezca a algo, no aparece el bloque', () => {
    expect(dibujar(ejemplo('P03'))).not.toContain('Súmalos solo si te representan');
  });
});

describe('las rutas solo cambian si el estudiante suma la propuesta', () => {
  const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
  const ids = async (perfil) => (await api.rutas({ perfil: { ...perfil, confirmado: true } })).cuerpo.rutas.map((r) => r.id);

  it('P10 sin tocar nada: mismas rutas que antes (C30, C19, C22)', async () => {
    expect(await ids(ejemplo('P10'))).toEqual(['C30', 'C19', 'C22']);
  });

  it('un estudiante que dijo «editar videos» y suma «medios»: Ciencias de la Comunicación (C22) pasa a ser «con evidencia»', async () => {
    const rutas = async (perfil) => (await api.rutas({ perfil: { ...perfil, confirmado: true } })).cuerpo;
    const vacio = { ...ejemplo('P10'), intereses: [], interesesLibres: ['editar videos'] };
    const antes = await rutas(vacio);
    expect(antes.sinCoincidencias).toBe(true); // sin la propuesta: tres ideas al azar del catálogo, sin relación
    expect(antes.rutas.every((r) => r.evidencia.nivel === 'para explorar')).toBe(true);
    const despues = await rutas({ ...vacio, intereses: ['medios'] });
    expect(despues.sinCoincidencias).toBe(false);
    expect(despues.rutas.find((r) => r.id === 'C22')?.evidencia.nivel).toBe('con evidencia');
  });
});
