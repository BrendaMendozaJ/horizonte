// Pantallas renderizadas en el servidor (sin navegador): se comprueba el texto que vería la persona.
// Los datos de las tarjetas vienen de la API real con el modelo simulado, no de datos escritos a mano.
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import Chat from '../src/componentes/Chat.jsx';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import ListaRutas, { TarjetaRuta } from '../src/componentes/ListaRutas.jsx';
import Portada from '../src/componentes/Portada.jsx';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { TEXTO_PENSION_CERO } from '../src/textos.js';

const api = crearApi({ catalogo, ejemplos, modelo: crearModeloSimulado({ catalogo }), log: () => {} });
const sinAccion = () => {};
const rutasDe = async (id) => (await api.rutas({ perfil: { ...ejemplo(id), confirmado: true } })).cuerpo.rutas;
let p03;
let p04;
let p09;

beforeAll(async () => {
  p03 = await rutasDe('P03');
  p04 = await rutasDe('P04');
  p09 = await rutasDe('P09');
});

describe('tarjeta de ruta (recibo de evidencia)', () => {
  it('muestra los datos del catálogo tal cual el CSV', () => {
    const ruta = p03[0];
    const c = catalogo.porId.get(ruta.id);
    const html = renderToStaticMarkup(<TarjetaRuta ruta={ruta} modo="simulado" presupuesto={600} />);
    expect(html).toContain(c.nombre);
    expect(html).toContain(c.tipo);
    expect(html).toContain(`${c.duracionAnios} años`);
    for (const x of [...c.requisitos, ...c.salidas]) expect(html).toContain(x);
    expect(html).toContain(`S/ ${c.costoMin}`);
    expect(html).toContain(`S/ ${c.costoMax}`);
    expect(html).toMatch(/no es tarifa oficial/i);
  });

  it('el texto del modo de prueba es una plantilla del código: dice "Reglas de Horizonte" y nunca "Interpretación de la IA"', () => {
    expect(p03[0].origen.porque).toBe('plantilla');
    const html = renderToStaticMarkup(<TarjetaRuta ruta={p03[0]} modo="simulado" presupuesto={600} />);
    expect(html).toContain('<span class="rotulo">Reglas de Horizonte</span>'); // en la tarjeta, la etiqueta es corta
    expect(html).not.toContain('Interpretación de la IA');
  });

  it('"Interpretación de la IA" solo sale si el texto lo escribió el modelo y pasó la validación (origen "ia")', () => {
    const ia = { ...p03[0], origen: { porque: 'ia' } };
    expect(renderToStaticMarkup(<TarjetaRuta ruta={ia} modo="bedrock" presupuesto={600} />)).toContain('Interpretación de la IA');
    const plantilla = { ...p03[0], origen: { porque: 'plantilla' } };
    const h = renderToStaticMarkup(<TarjetaRuta ruta={plantilla} modo="bedrock" presupuesto={600} />);
    expect(h).not.toContain('Interpretación de la IA');
    expect(h).toContain('<span class="rotulo">Reglas de Horizonte</span>');
  });

  it('en modo de prueba, un texto "ia" se rotula como texto de prueba, nunca como IA', () => {
    const ia = { ...p03[0], origen: { porque: 'ia' } };
    const h = renderToStaticMarkup(<TarjetaRuta ruta={ia} modo="simulado" presupuesto={600} />);
    expect(h).toContain('Texto de prueba (sin IA)');
    expect(h).not.toContain('Interpretación de la IA');
  });

  it('marca "Para explorar: todavía sabemos poco" solo en las rutas con evidencia débil', () => {
    const debil = p04.find((r) => r.evidencia.nivel === 'para explorar');
    const fuerte = p04.find((r) => r.evidencia.nivel === 'con evidencia');
    expect(renderToStaticMarkup(<TarjetaRuta ruta={debil} modo="simulado" presupuesto={500} />)).toContain('Para explorar: todavía sabemos poco');
    expect(renderToStaticMarkup(<TarjetaRuta ruta={fuerte} modo="simulado" presupuesto={500} />)).not.toContain('Para explorar: todavía sabemos poco');
  });

  it('muestra el estado del presupuesto con palabras, y nada si no dijo presupuesto', () => {
    const supera = { ...p09[0], presupuesto: 'supera' };
    expect(renderToStaticMarkup(<TarjetaRuta ruta={supera} modo="simulado" presupuesto={300} />)).toMatch(/Con S\/ 300 al mes: el costo referencial es más alto/);
    const entra = { ...p09[0], presupuesto: 'entra' };
    expect(renderToStaticMarkup(<TarjetaRuta ruta={entra} modo="simulado" presupuesto={3000} />)).toMatch(/Con S\/ 3000 al mes: el costo referencial máximo entra/);
    const sin = { ...p09[0], presupuesto: null };
    const html = renderToStaticMarkup(<TarjetaRuta ruta={sin} modo="simulado" presupuesto={null} />);
    expect(html).not.toMatch(/Con S\/ \d+ al mes/);
  });

  it('si el costo mínimo es 0, aclara que no es gratis ni asegura ingreso (sin afirmar que haya oferta pública)', () => {
    const conCero = p09.find((r) => r.catalogo.costoMin === 0);
    const html = renderToStaticMarkup(<TarjetaRuta ruta={conCero} modo="simulado" presupuesto={300} />);
    expect(html).toContain(TEXTO_PENSION_CERO);
    expect(html).not.toMatch(/oferta pública/i);
  });

  it('avisa cuando la ruta no es del tipo que prefería', () => {
    const ruta = { ...p03[0], cumplePreferencia: false };
    expect(renderToStaticMarkup(<TarjetaRuta ruta={ruta} modo="simulado" presupuesto={null} />)).toContain('No es el tipo de estudio que preferías');
    const ok = { ...p03[0], cumplePreferencia: true };
    expect(renderToStaticMarkup(<TarjetaRuta ruta={ok} modo="simulado" presupuesto={null} />)).not.toContain('No es el tipo de estudio');
  });

  it('el texto de la IA se muestra como texto, nunca como HTML', () => {
    const ruta = { ...p03[0], porque: '<img src=x onerror=alert(1)>', ojo: ['<script>alert(2)</script>'] };
    const html = renderToStaticMarkup(<TarjetaRuta ruta={ruta} modo="simulado" presupuesto={null} />);
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>');
  });

  it('sin porcentajes, estrellas ni posiciones', () => {
    const html = renderToStaticMarkup(<ListaRutas rutas={p03} modo="simulado" presupuesto={600} onNinguna={sinAccion} onReiniciar={sinAccion} />);
    expect(html).not.toMatch(/\d\s?%/);
    expect(html).not.toMatch(/[★☆]/);
    expect(html).not.toContain('<ol');
    expect(html).not.toMatch(/n\.?º|número 1|primer lugar|mejor opción/i);
  });
});

describe('lista de rutas', () => {
  it('muestra al menos 3 tarjetas, "Ninguna me convence" y que es una guía, no una decisión', () => {
    const html = renderToStaticMarkup(<ListaRutas rutas={p03} modo="simulado" presupuesto={600} onNinguna={sinAccion} onReiniciar={sinAccion} />);
    expect((html.match(/<article/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html).toContain('Ninguna me convence');
    expect(html).toContain('Es una guía para conversar, no una decisión.');
    expect(html).toMatch(/No hay un orden de mejor a peor/);
  });
});

describe('portada', () => {
  const props = { ejemplos, ocupado: false, error: null, onEmpezar: sinAccion, onEjemplo: sinAccion, onReintentar: sinAccion };
  it('dice "Modo de prueba sin IA" en modo simulado, y no lo dice con IA real', () => {
    expect(renderToStaticMarkup(<Portada modo="simulado" {...props} />)).toContain('Modo de prueba sin IA');
    expect(renderToStaticMarkup(<Portada modo="bedrock" {...props} />)).not.toContain('Modo de prueba sin IA');
  });
  it('ofrece los 10 perfiles de ejemplo, marcados como ficticios', () => {
    const html = renderToStaticMarkup(<Portada modo="simulado" {...props} />);
    expect((html.match(/<option/g) ?? []).length).toBe(10);
    expect((html.match(/ficticio/g) ?? []).length).toBeGreaterThanOrEqual(10);
  });
  it('trae el aviso: orienta, no decide, y no escribas datos personales', () => {
    const html = renderToStaticMarkup(<Portada modo="simulado" {...props} />);
    expect(html).toMatch(/no decid/i);
    expect(html).toMatch(/DNI/);
  });
});

describe('chat', () => {
  const base = { modo: 'simulado', mensajes: [], sugerencias: [], ocupado: false, error: null, desdeConfirmacion: false, onEnviar: sinAccion, onReintentar: sinAccion, onReiniciar: sinAccion };
  it('avisa que no se escriba nombre, DNI, colegio, teléfono ni dirección', () => {
    const html = renderToStaticMarkup(<Chat {...base} />);
    for (const palabra of ['nombre', 'DNI', 'colegio', 'teléfono', 'dirección']) expect(html).toContain(palabra);
  });
  it('limita lo que se escribe a 1000 caracteres y tiene una etiqueta accesible', () => {
    const html = renderToStaticMarkup(<Chat {...base} />);
    expect(html).toContain('maxLength="1000"');
    expect(html).toMatch(/<label[^>]*for="respuesta"/);
  });
  it('rotula los mensajes del asistente como texto de prueba y muestra el HTML del estudiante como texto', () => {
    const mensajes = [{ rol: 'asistente', texto: '¿Qué te gusta?' }, { rol: 'estudiante', texto: '<img src=x onerror=alert(1)>' }];
    const html = renderToStaticMarkup(<Chat {...base} mensajes={mensajes} />);
    expect(html).toContain('Texto de prueba (sin IA)');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img src=x');
  });
  it('muestra las sugerencias como botones y un error honesto con "Intentar de nuevo"', () => {
    const html = renderToStaticMarkup(<Chat {...base} sugerencias={['dibujar', 'programar']} error={{ mensaje: 'No pude conectar', reintento: 'chat' }} />);
    expect(html).toContain('dibujar');
    expect(html).toContain('role="alert"');
    expect(html).toContain('No pude conectar');
    expect(html).toContain('Intentar de nuevo');
  });
});

describe('confirmación "Esto entendí"', () => {
  const props = { modo: 'simulado', etiquetas: catalogo.etiquetas, ocupado: false, error: null, onCambiar: sinAccion, onConfirmar: sinAccion, onCorregir: sinAccion, onReintentar: sinAccion };
  it('muestra lo que entendió con etiquetas que se pueden quitar, y la puerta de confirmación', () => {
    const html = renderToStaticMarkup(<Confirmacion {...props} perfil={ejemplo('P01')} />);
    expect(html).toContain('Esto entendí');
    expect(html).toContain('tecnología');
    expect(html).toContain('videojuegos'); // dicho con sus palabras, sin etiqueta del catálogo
    expect(html).toContain('Quitar tecnología');
    expect(html).toContain('Matemática');
    expect(html).toContain('800');
    expect(html).toMatch(/Sin tu confirmación no te muestro rutas/);
  });
  it('sin ningún interés NO es un callejón sin salida: el botón sigue activo y hay fichas para tocar', () => {
    const vacio = { ...ejemplo('P01'), intereses: [], interesesLibres: [] };
    const html = renderToStaticMarkup(<Confirmacion {...props} perfil={vacio} />);
    expect(html).not.toMatch(/<button[^>]*disabled[^>]*>[^<]*ver mis rutas/i);
    expect(html).toMatch(/aria-pressed="false"/);
    expect(html).toContain('Está bien no saber todavía');
  });
});

describe('aviso de privacidad en pantalla', () => {
  const base = { modo: 'simulado', mensajes: [], sugerencias: [], ocupado: false, error: null, desdeConfirmacion: false, onEnviar: sinAccion, onReintentar: sinAccion, onReiniciar: sinAccion };
  it('el chat muestra el aviso como alerta', () => {
    const html = renderToStaticMarkup(<Chat {...base} aviso="Parece que escribiste un DNI. No lo envié." />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Parece que escribiste un DNI');
  });
  it('la confirmación también', () => {
    const props = { modo: 'simulado', etiquetas: catalogo.etiquetas, ocupado: false, error: null, onCambiar: sinAccion, onConfirmar: sinAccion, onCorregir: sinAccion, onReintentar: sinAccion };
    const html = renderToStaticMarkup(<Confirmacion {...props} perfil={ejemplo('P01')} aviso="Parece un celular" />);
    expect(html).toContain('Parece un celular');
  });
});
