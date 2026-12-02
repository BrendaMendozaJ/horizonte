// La pantalla de carga de las rutas dice con claridad qué pasa y que puede tardar (la IA tiene hasta 11 s; luego salen con las reglas).
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import { TEXTO_ESPERA_RUTAS } from '../src/textos.js';
import { catalogo, ejemplo } from './ayudas.js';

const nada = () => {};
const props = { modo: 'bedrock', etiquetas: catalogo.etiquetas, error: null, aviso: null, onCambiar: nada, onConfirmar: nada, onCorregir: nada, onReintentar: nada };
const html = (ocupado) => renderToStaticMarkup(<Confirmacion {...props} ocupado={ocupado} perfil={ejemplo('P03')} />);

describe('pantalla de carga de las rutas', () => {
  it('mientras espera, un aviso de estado (role="status") que dice qué se hace y que puede tardar unos segundos', () => {
    const h = html(true);
    expect(h).toContain(TEXTO_ESPERA_RUTAS);
    expect(h).toMatch(/role="status"[^>]*>\s*Estamos armando tus rutas/);
    expect(TEXTO_ESPERA_RUTAS).toMatch(/unos segundos/);
    expect(TEXTO_ESPERA_RUTAS).toMatch(/no cierres/i);
  });
  it('en español claro: sin jerga técnica, sin prometer resultados', () => {
    expect(TEXTO_ESPERA_RUTAS).not.toMatch(/IA|modelo|servidor|API|Bedrock|cargando|loading/i);
    expect(TEXTO_ESPERA_RUTAS).not.toMatch(/mejor|perfect|garantiz/i);
  });
  it('sin espera, no aparece', () => {
    expect(html(false)).not.toContain(TEXTO_ESPERA_RUTAS);
  });
  it('el botón de ver rutas queda desactivado mientras espera (no se envía dos veces)', () => {
    expect(html(true)).toMatch(/<button[^>]*disabled=""[^>]*>Sí, es correcto: ver mis rutas/);
  });
});
