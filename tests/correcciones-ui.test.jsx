// Correcciones confirmadas tras la revisión de experiencia y accesibilidad.
import { readFileSync } from 'node:fs';
import { APP, appResuelto } from './ayudas-css.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import ComoLlego from '../src/componentes/ComoLlego.jsx';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import HojaCasa from '../src/componentes/HojaCasa.jsx';
import ListaRutas, { TarjetaRuta } from '../src/componentes/ListaRutas.jsx';
import Marco from '../src/componentes/Marco.jsx';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
const nada = () => {};
let rutas;
const perfil = { ...ejemplo('P01'), confirmado: true };
beforeAll(async () => {
  rutas = (await api.rutas({ perfil })).cuerpo.rutas;
});

describe('foco visible y cambio de pantalla', () => {
  const base = readFileSync('src/styles/base.css', 'utf8'); // con las variables SIN sustituir: se comprueba que use --dorado
  const app = appResuelto();
  it('en el panel crema el foco usa el color oscuro, no el dorado (1,3:1)', () => {
    expect(base).toMatch(/\.cielo :focus-visible\s*\{[^}]*--dorado/); // sigue valiendo sobre el cielo oscuro
    expect(APP).toMatch(/\.panel :focus-visible\s*\{[^}]*outline-color:\s*var\(--foco\)/); // sin sustituir: debe usar la variable
  });
  it('cada pantalla es un Marco nuevo (key={paso}) para que el foco y el scroll vuelvan al título', () => {
    const appJsx = readFileSync('src/App.jsx', 'utf8');
    expect((appJsx.match(/<Marco\b/g) ?? []).length).toBe((appJsx.match(/<Marco\s+key=\{paso\}/g) ?? []).length);
    const marco = readFileSync('src/componentes/Marco.jsx', 'utf8');
    expect(marco).toMatch(/scrollTo/);
  });
  it('la cabecera no tiene altura fija que corte el título con letra grande', () => {
    // La propiedad que cuida la accesibilidad: la banda solo tiene un MÍNIMO (crece con letra grande o títulos largos), nunca una altura fija.
    // El mínimo es de ~130 px (la banda con el paisaje a la derecha).
    const regla = app.match(/\.cabecera\s*\{([^}]*)\}/)[1];
    expect(Number(regla.match(/min-height:\s*(\d+)px/)[1])).toBeGreaterThanOrEqual(130);
    expect(regla).not.toMatch(/(^|[^-])height:/);
    expect(app).not.toMatch(/\.cabecera-texto\s*\{[^}]*[^-]height:/); // ni el bloque del título
  });
  it('los pasos dicen con texto cuáles están hechos y cuáles faltan', () => {
    const h = renderToStaticMarkup(<Marco modo="simulado" titulo="x" paso={1}>.</Marco>);
    expect(h).toContain('(hecho)');
    expect(h).toContain('(pendiente)');
    expect(h).toContain('aria-current="step"');
  });
});

describe('costo: que no suene a "gratis" ni a visto bueno', () => {
  it('la hoja para casa aclara que mínimo 0 no es gratis ni asegura ingreso', () => {
    const conCero = rutas.find((r) => r.catalogo.costoMin === 0);
    const h = renderToStaticMarkup(<HojaCasa perfil={perfil} rutas={[conCero]} modo="simulado" onVolver={nada} />);
    expect(h).toContain('No significa que estudiar sea gratis');
    expect(h).not.toMatch(/oferta pública/i);
    const sinCero = { ...conCero, catalogo: { ...conCero.catalogo, costoMin: 600 } };
    expect(renderToStaticMarkup(<HojaCasa perfil={perfil} rutas={[sinCero]} modo="simulado" onVolver={nada} />)).not.toContain('gratis');
  });
  it('los estados del presupuesto se dicen como hechos del costo referencial, no como aprobación', () => {
    const r = rutas[0];
    const ver = (estado) => renderToStaticMarkup(<TarjetaRuta ruta={{ ...r, presupuesto: estado }} modo="simulado" presupuesto={800} />);
    expect(ver('entra')).toMatch(/Con S\/ 800 al mes: el costo referencial máximo entra/);
    expect(ver('entra')).not.toMatch(/>Entra|Entra en/);
    expect(ver('supera')).toMatch(/Con S\/ 800 al mes: el costo referencial es más alto/);
    expect(ver('algunas opciones')).toContain('Con S/ 800 al mes: algunas opciones podrían entrar y otras no.');
  });
});

describe('palabras que quizá nadie explicó', () => {
  it('si el glosario aún no está revisado, la sección completa no se muestra (ni título ni aviso)', () => {
    const h = renderToStaticMarkup(<ComoLlego ruta={rutas[0]} modo="simulado" glosario={[]} onVolver={nada} onHoja={nada} />);
    expect(h).not.toMatch(/Palabras que quizá nadie te explicó/);
    expect(h).not.toMatch(/revisando|Mientras tanto/);
  });
  it('explica qué es una ruta y qué es el catálogo', () => {
    const h = renderToStaticMarkup(<ListaRutas rutas={rutas} modo="simulado" presupuesto={800} onNinguna={nada} onReiniciar={nada} onComoLlego={nada} onHoja={nada} />);
    expect(h).toMatch(/Una ruta es una carrera o un programa/);
    expect(h).toMatch(/catálogo de Horizonte/);
  });
  it('"fuentes oficiales" dice dónde mirar', () => {
    const h = renderToStaticMarkup(<ComoLlego ruta={rutas[0]} modo="simulado" glosario={[]} onVolver={nada} onHoja={nada} />);
    expect(h).toMatch(/página o la oficina de admisión/);
  });
});

describe('lo que se dijo con otras palabras y los campos', () => {
  const props = { modo: 'simulado', etiquetas: catalogo.etiquetas, ocupado: false, error: null, aviso: null, onCambiar: nada, onConfirmar: nada, onCorregir: nada, onReintentar: nada };
  const h = renderToStaticMarkup(<Confirmacion {...props} perfil={ejemplo('P01')} />);
  it('lo escrito con tus palabras se distingue también con texto, no solo con borde punteado', () => {
    expect(h).toMatch(/borde punteado/);
    expect(h).toMatch(/hoja para casa/);
    expect(h).toContain('(con tus palabras)');
  });
  it('el campo de preferencia da un ejemplo', () => {
    expect(h).toMatch(/Por ejemplo: universidad o programa técnico/);
  });
});

describe('hoja: espacio para escribir', () => {
  it('trae al menos 6 renglones para "Lo que piensa mi familia"', () => {
    const h = renderToStaticMarkup(<HojaCasa perfil={perfil} rutas={rutas} modo="simulado" onVolver={nada} />);
    const zona = h.slice(h.indexOf('class="renglones"'));
    expect((zona.slice(0, zona.indexOf('</div>')).match(/<span/g) ?? []).length).toBeGreaterThanOrEqual(6);
  });
});

describe('textos del guion de prueba más claros', () => {
  it('una nota C no "descarta" y la preocupación no empuja a decidir', async () => {
    const p = { ...ejemplo('P06'), notas: { ...ejemplo('P06').notas, 'Ciencia y Tecnología': 'C' }, confirmado: true };
    const { rutas: tarjetas, antesDeElegir } = (await api.rutas({ perfil: p })).cuerpo;
    const r = [...tarjetas.flatMap((x) => x.ojo), ...antesDeElegir].join(' ');
    expect(r).not.toMatch(/descarta|antes de decidir/);
    expect(r).toMatch(/No significa que no puedas explorar esta ruta/);
    expect(r).toMatch(/Es válido sentirlo\. Horizonte no puede resolverlo por ti, pero la hoja para casa te ayuda a conversarlo con tu familia/);
  });
});
