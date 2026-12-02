// Avatar de Horizonte en el chat: la cara de Lucero en un círculo azul con borde dorado; late mientras Horizonte responde.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Avatar from '../src/componentes/Avatar.jsx';
import Chat from '../src/componentes/Chat.jsx';
import { AVISO_PREGUNTAS_FIJAS, AVISO_VOZ, ROTULO_ESCRITO_CON_IA, ROTULO_PRUEBA } from '../src/textos.js';
import { APP, appResuelto } from './ayudas-css.js';

const nada = () => {};
const quitarPreload = (h) => h.replace(/<link[^>]*>/g, '');
const CON = { '../assets/mascota/lucero.webp': '/assets/lucero-abc.webp' };
const chat = (mensajes, ocupado = false, modo = 'bedrock') =>
  renderToStaticMarkup(<Chat modo={modo} mensajes={mensajes} sugerencias={[]} ocupado={ocupado} error={null} aviso={null} desdeConfirmacion={false} onEnviar={nada} onReintentar={nada} onReiniciar={nada} />);
const dialogo = [
  { rol: 'asistente', texto: 'Hola, ¿qué te gusta hacer?', origen: 'fijo' },
  { rol: 'estudiante', texto: 'dibujar' },
  { rol: 'asistente', texto: '¿Y en el colegio?', origen: 'fijo' },
];

describe('el componente Avatar', () => {
  it('es decorativo (aria-hidden, sin texto) y lleva la cara de Lucero como imagen de fondo', () => {
    const h = renderToStaticMarkup(<Avatar archivos={CON} />);
    expect(h).toBe('<span class="avatar" aria-hidden="true" style="background-image:url(/assets/lucero-abc.webp)"></span>');
  });
  it('con late, además late (clase "late")', () => {
    expect(renderToStaticMarkup(<Avatar late archivos={CON} />)).toContain('class="avatar late"');
  });
  it('sin imagen queda el círculo azul y no se rompe', () => {
    const h = renderToStaticMarkup(<Avatar archivos={{}} />);
    expect(h).toBe('<span class="avatar" aria-hidden="true"></span>');
  });
  it('con la carpeta real también funciona', () => {
    expect(renderToStaticMarkup(<Avatar />)).toContain('class="avatar"');
  });
});

describe('en el chat', () => {
  it('cada mensaje de Horizonte lleva su avatar a la izquierda; los del estudiante, no', () => {
    const h = quitarPreload(chat(dialogo));
    expect((h.match(/class="avatar"/g) ?? []).length).toBe(2);
    expect((h.match(/class="fila-asistente"><span class="avatar"/g) ?? []).length).toBe(2);
    expect(h).toMatch(/class="fila-estudiante"><div class="mensaje estudiante"/);
    expect(h).not.toMatch(/fila-estudiante"><span class="avatar/);
  });
  it('mientras Horizonte responde: avatar que late junto a "Pensando…" (que sigue siendo un aviso de estado)', () => {
    const h = quitarPreload(chat(dialogo, true));
    expect(h).toMatch(/<div class="pensando-fila"><span class="avatar late"[^>]*><\/span><p class="pensando" role="status">Pensando…<\/p><\/div>/);
    expect((h.match(/avatar late/g) ?? []).length).toBe(1);
  });
  it('sin espera no hay avatar que late ni "Pensando…"', () => {
    const h = chat(dialogo);
    expect(h).not.toContain('avatar late');
    expect(h).not.toContain('Pensando…');
  });
  it('la mascota grande ya no va en el chat (ahora va el avatar)', () => {
    expect(chat(dialogo, true)).not.toContain('class="lucero');
  });
  it('los textos, los rótulos y la estructura del mensaje siguen igual', () => {
    const h = chat(dialogo);
    expect(h).toContain('Hola, ¿qué te gusta hacer?');
    expect(h).toContain('<span class="solo-lector">Tú: </span>');
    expect(h).toContain('<span class="solo-lector">Horizonte: </span>');
    expect(h).toContain('aria-label="Mensajes"');
  });
  it('las preguntas fijas YA NO llevan etiqueta en la burbuja; solo lo que no es fijo se rotula (discreto)', () => {
    const h = chat(dialogo);
    expect(h).not.toContain('Pregunta fija de Horizonte');
    expect(h).not.toContain('class="rotulo');
    expect(chat([{ rol: 'asistente', texto: 'x', origen: 'ia' }], false, 'bedrock')).toContain(`<span class="rotulo rotulo-ia">${ROTULO_ESCRITO_CON_IA}</span>`);
    expect(chat([{ rol: 'asistente', texto: 'x' }], false, 'bedrock')).toContain('Escrito con IA'); // sin origen «fijo»
    expect(chat([{ rol: 'asistente', texto: 'x', origen: 'ia' }], false, 'simulado')).toContain(`<span class="rotulo rotulo-ia">${ROTULO_PRUEBA}</span>`); // en modo de prueba no es IA
    expect(chat([{ rol: 'asistente', texto: 'x', origen: 'fijo' }], false, 'bedrock')).not.toContain('rotulo');
  });
  it('esa distinción vive en UNA línea del recuadro «Horizonte te orienta…» (con IA real), no en cada burbuja', () => {
    const h = chat(dialogo, false, 'bedrock');
    expect((h.match(new RegExp(AVISO_PREGUNTAS_FIJAS.replace(/[;.]/g, '\\$&'), 'g')) ?? []).length).toBe(1);
    expect(h).toContain(`<p>${AVISO_PREGUNTAS_FIJAS}</p>`);
    expect(chat(dialogo, false, 'simulado')).not.toContain(AVISO_PREGUNTAS_FIJAS);
    expect(AVISO_PREGUNTAS_FIJAS).toBe('Las preguntas son fijas; la IA solo ayuda a entenderte y a explicar.');
  });
  it('el botón «Escuchar» y su aviso de voz no se tocaron en el componente', () => {
    const f = readFileSync('src/componentes/Chat.jsx', 'utf8');
    expect(f).toContain('className="boton voz-leer"');
    expect(f).toContain('aria-label="Escuchar este mensaje en voz alta"');
    expect(f).toContain("{leyendo === i ? 'Preparando voz…' : 'Escuchar'}");
    // El micrófono y el aviso de voz ahora viven en ControlVoz (el aviso, plegado detrás de ⓘ): ver tests/control-voz.test.jsx
    expect(f).toContain('<ControlVoz ');
    const v = readFileSync('src/componentes/ControlVoz.jsx', 'utf8');
    expect(v).toContain('{AVISO_VOZ}');
    expect(v).toContain('🎤 Responder con tu voz');
  });
});

describe('estilos del avatar', () => {
  const css = appResuelto();
  const regla = css.split('\n').find((l) => l.startsWith('.avatar {')) ?? '';
  it('círculo azul de 50 px, cara recortada (240 %, 50 % 33 %) y borde dorado', () => {
    expect(regla).toMatch(/width:\s*50px/);
    expect(regla).toMatch(/height:\s*50px/);
    expect(regla).toMatch(/border-radius:\s*50%/);
    expect(regla).toMatch(/background-color:\s*#0f3043/);
    expect(regla).toMatch(/background-size:\s*240%/);
    expect(regla).toMatch(/background-position:\s*50% 33%/);
    expect(regla).toMatch(/background-repeat:\s*no-repeat/);
    expect(regla).toMatch(/box-shadow:\s*0 0 0 2px #f2b84b/i);
  });
  it('el latido (box-shadow) solo corre con movimiento permitido y se apaga con reduced-motion', () => {
    expect(APP).toMatch(/@media \(prefers-reduced-motion: no-preference\)[\s\S]*\.avatar\.late \{ animation: latido 2\.4s ease-in-out infinite alternate; \}/);
    expect(APP).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.avatar\.late \{?[^}]*animation:\s*none\s*!important|@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.avatar[^}]*animation:\s*none\s*!important/);
  });
  it('los mensajes de Horizonte son una fila (avatar + burbuja) que no se sale del ancho', () => {
    expect(css).toMatch(/\.fila-asistente \{[^}]*display:\s*flex/);
    expect(css).toMatch(/\.fila-asistente \.mensaje \{[^}]*min-width:\s*0/);
  });
  it('no sale al imprimir', () => {
    const imprimir = css.slice(css.indexOf('@media print'));
    expect(imprimir.slice(0, imprimir.indexOf('}'))).toContain('.avatar');
  });
});
