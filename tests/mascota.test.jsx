// Mascota: si hay archivo en src/assets/mascota/<pose>.svg lo muestra; si no, un marcador. Sin archivos la app no falla.
import { readdirSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Chat from '../src/componentes/Chat.jsx';
import ListaRutas from '../src/componentes/ListaRutas.jsx';
import Mascota, { POSES, tamanoValido, urlDePose } from '../src/componentes/Mascota.jsx';
import Portada from '../src/componentes/Portada.jsx';
import { appResuelto } from './ayudas-css.js';

const nada = () => {};
const ver = (props) => renderToStaticMarkup(<Mascota {...props} />);

describe('sin archivos de mascota no falla y muestra el marcador', () => {
  it.each(POSES)('pose %s: círculo dorado con dos ojos, decorativo', (pose) => {
    const h = ver({ pose, archivos: {} });
    expect(h).toContain('data-origen="marcador"');
    expect(h).toContain(`data-pose="${pose}"`);
    expect(h).toContain('class="mascota-cuerpo"'); // el círculo dorado
    expect(h).toContain('aria-hidden="true"');
    expect(h).not.toMatch(/<img|<text|<title/); // sin texto que un lector pudiera leer
    const ojos = (h.match(/class="mascota-ojo"/g) ?? []).length + (h.match(/class="mascota-trazo" d="M\d+ 47Q/g) ?? []).length;
    expect(ojos, 'dos ojos').toBe(2);
  });
  it('cada pose se ve distinta (no son tres marcadores iguales)', () => {
    expect(new Set(POSES.map((pose) => ver({ pose, archivos: {} }))).size).toBe(3);
  });
  it('con la carpeta real de hoy también funciona, tenga o no dibujos', () => {
    const hay = new Set(readdirSync('src/assets/mascota').filter((f) => f.endsWith('.svg')).map((f) => f.replace('.svg', '')));
    for (const pose of POSES) {
      const h = ver({ pose });
      expect(h).toContain(hay.has(pose) ? 'data-origen="archivo"' : 'data-origen="marcador"');
    }
  });
  it('colores solo por variables: el marcador no lleva colores en línea', () => {
    expect(ver({ archivos: {} })).not.toMatch(/#[0-9a-f]{3,6}|fill=|stroke=|style=/i);
    const css = appResuelto();
    expect(css).toMatch(/\.mascota-cuerpo \{[^}]*fill:\s*#f2b84b/i);
  });
});

describe('con archivos de mascota', () => {
  const archivos = { '../assets/mascota/saludo.svg': '/assets/saludo-abc.svg', '../assets/mascota/celebrando.svg': '/assets/celebrando-abc.svg' };
  it('muestra el archivo de esa pose, con alt vacío y aria-hidden', () => {
    const h = ver({ pose: 'saludo', archivos });
    expect(h).toMatch(/<img[^>]*src="\/assets\/saludo-abc\.svg"/);
    expect(h).toContain('alt=""');
    expect(h).toContain('aria-hidden="true"');
    expect(h).toContain('data-origen="archivo"');
  });
  it('la pose que no tiene archivo usa el marcador, aunque otras sí tengan', () => {
    expect(ver({ pose: 'pensando', archivos })).toContain('data-origen="marcador"');
    expect(ver({ pose: 'celebrando', archivos })).toContain('/assets/celebrando-abc.svg');
  });
  it('urlDePose busca por el nombre del archivo, no por una parte del nombre', () => {
    expect(urlDePose('saludo', archivos)).toBe('/assets/saludo-abc.svg');
    expect(urlDePose('pensando', archivos)).toBe(null);
    expect(urlDePose('saludo', { '../assets/mascota/no-saludo.svg': '/x.svg' })).toBe(null);
    expect(urlDePose('saludo', {})).toBe(null);
  });
});

describe('prop pose y tamano', () => {
  it('una pose desconocida o ausente no rompe: usa saludo', () => {
    expect(ver({ pose: 'bailando', archivos: {} })).toContain('data-pose="saludo"');
    expect(ver({ archivos: {} })).toContain('data-pose="saludo"');
    expect(ver({ pose: null, archivos: {} })).toContain('data-pose="saludo"');
  });
  it('tamano en px, entre 24 y 320; si no es un número, 96', () => {
    expect(tamanoValido(48)).toBe(48);
    expect(tamanoValido('72')).toBe(72);
    expect(tamanoValido(2)).toBe(24);
    expect(tamanoValido(9999)).toBe(320);
    for (const malo of [undefined, null, NaN, 'grande', -5, 0, {}]) expect(tamanoValido(malo), String(malo)).toBe(96);
    const h = ver({ tamano: 64, archivos: {} });
    expect(h).toContain('width="64"');
    expect(h).toContain('height="64"');
  });
  it('si no es decorativa, se anuncia con su descripción (y sin aria-hidden)', () => {
    const marcador = ver({ decorativa: false, descripcion: 'La mascota saluda', archivos: {} });
    expect(marcador).toContain('role="img"');
    expect(marcador).toContain('aria-label="La mascota saluda"');
    expect(marcador).not.toContain('aria-hidden');
    const imagen = ver({ decorativa: false, descripcion: 'La mascota saluda', archivos: { 'x/saludo.svg': '/s.svg' } });
    expect(imagen).toContain('alt="La mascota saluda"');
    expect(imagen).not.toContain('aria-hidden');
  });
});

describe('dónde aparece', () => {
  const chat = (ocupado) => renderToStaticMarkup(<Chat modo="bedrock" mensajes={[]} sugerencias={[]} ocupado={ocupado} error={null} aviso={null} desdeConfirmacion={false} onEnviar={nada} onReintentar={nada} onReiniciar={nada} />);
  const lista = (extra = {}) => renderToStaticMarkup(<ListaRutas rutas={[]} modo="bedrock" presupuesto={null} onNinguna={nada} onReiniciar={nada} {...extra} />);

  it('la portada saluda', () => {
    const h = renderToStaticMarkup(<Portada modo="bedrock" ejemplos={[]} ocupado={false} error={null} onEmpezar={nada} onEjemplo={nada} onReintentar={nada} />);
    expect(h).toContain('data-pose="saludo"');
    expect(h).toContain('aria-label="Empezar"');
  });
  it('el chat muestra la mascota pensando solo mientras espera, junto a "Pensando…", que sigue siendo un status', () => {
    expect(chat(true)).toMatch(/data-pose="pensando"[\s\S]*<p class="pensando" role="status">Pensando…<\/p>/);
    expect(chat(false)).not.toContain('data-pose');
    expect(chat(false)).not.toContain('Pensando…');
  });
  it('la pantalla de rutas celebra; si no hubo coincidencias (solo ideas de variedad) saluda', () => {
    expect(lista()).toContain('data-pose="celebrando"');
    expect(lista()).toContain('No hay un orden de mejor a peor. Son ideas para explorar con calma.');
    const sin = lista({ sinCoincidencias: true, sinDatos: true });
    expect(sin).toContain('data-pose="saludo"');
    expect(sin).not.toContain('celebrando');
  });
  it('en la portada, el chat y las rutas la mascota es decorativa (aria-hidden)', () => {
    for (const h of [chat(true), lista()]) expect(h).toMatch(/<(svg|img)[^>]*data-pose[^>]*/);
    for (const h of [chat(true), lista()]) for (const m of h.match(/<(?:svg|img)[^>]*data-pose[^>]*>/g)) expect(m).toContain('aria-hidden="true"');
  });
});

describe('estilos de la mascota', () => {
  const css = appResuelto();
  it('no sale al imprimir', () => {
    const imprimir = css.slice(css.indexOf('@media print'));
    expect(imprimir).toMatch(/\.mascota[^{]*\{|\.mascota\b/);
    expect(imprimir.slice(0, imprimir.indexOf('}'))).toContain('.mascota');
  });
  it('no tiene animaciones', () => {
    expect(css).not.toMatch(/@keyframes|\banimation\b/);
  });
});
