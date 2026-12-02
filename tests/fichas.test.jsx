// "Esto entendí" con perfil vacío o casi vacío: texto fijo y botón "Ver ideas para explorar". (Las tarjetas y las fichas: tests/tarjetas.test.jsx.)
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { perfilSinDatos } from '../backend/dominio/sinDatos.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import { BOTON_IDEAS, BOTON_RUTAS, TEXTO_CONFIRMAR_VACIO } from '../src/textos.js';
import { catalogo, ejemplo } from './ayudas.js';

const nada = () => {};
const props = { modo: 'bedrock', etiquetas: catalogo.etiquetas, ocupado: false, error: null, aviso: null, onCambiar: nada, onConfirmar: nada, onCorregir: nada, onReintentar: nada };
const html = (perfil, extra = {}) => renderToStaticMarkup(<Confirmacion {...props} {...extra} perfil={perfil} />);

describe('perfilSinDatos: sin etiquetas de interés, sin cursos fuertes (AD o A) y sin fortalezas', () => {
  it('el perfil vacío no tiene datos', () => expect(perfilSinDatos(perfilVacio())).toBe(true));
  it.each([
    ['una etiqueta de interés', { intereses: ['dibujar'] }],
    ['un curso fuerte (A)', { notas: { Matemática: 'A' } }],
    ['un curso fuerte (AD)', { notas: { Matemática: 'AD' } }],
    ['una fortaleza', { fortalezas: ['paciencia'] }],
  ])('con %s ya hay datos', (_n, extra) => expect(perfilSinDatos({ ...perfilVacio(), ...extra })).toBe(false));
  it('texto libre, notas B o C, presupuesto, preferencia o preocupación NO cuentan como datos para armar rutas (ver tests/sin-evidencia.test.jsx)', () => {
    expect(perfilSinDatos({ ...perfilVacio(), interesesLibres: ['música'], notas: { Matemática: 'B', Inglés: 'C' } })).toBe(true);
    expect(perfilSinDatos({ ...perfilVacio(), presupuesto: 500, preferencia: 'universidad', preocupacion: 'el costo' })).toBe(true);
  });
  it('tolera perfiles incompletos o nulos', () => {
    expect(perfilSinDatos({})).toBe(true);
    expect(perfilSinDatos(null)).toBe(true);
  });
});

describe('texto fijo y botón principal', () => {
  it('con el perfil vacío: el texto fijo reemplaza "Todavía no tengo ningún interés tuyo"', () => {
    const h = html(perfilVacio());
    expect(h).toContain(TEXTO_CONFIRMAR_VACIO);
    expect(TEXTO_CONFIRMAR_VACIO).toBe('Está bien no saber todavía. Toca lo que te suene interesante, aunque sea poco. Si prefieres no elegir nada, igual puedo mostrarte ideas para explorar.');
    expect(h).not.toMatch(/Todavía no tengo ningún interés/);
    expect(h).not.toMatch(/Agrega uno o vuelve al chat/);
  });
  it('con el perfil vacío el botón principal dice "Ver ideas para explorar" y está ACTIVO', () => {
    const h = html(perfilVacio());
    expect(BOTON_IDEAS).toBe('Ver ideas para explorar');
    expect(h).toMatch(/<button[^>]*class="boton principal ancho"[^>]*>Ver ideas para explorar<\/button>/);
    expect(h).not.toMatch(/<button[^>]*disabled=""[^>]*>Ver ideas para explorar/);
    expect(h).not.toContain(BOTON_RUTAS);
  });
  it('con datos sigue diciendo "Sí, es correcto: ver mis rutas"', () => {
    const h = html(ejemplo('P03'));
    expect(BOTON_RUTAS).toBe('Sí, es correcto: ver mis rutas');
    expect(h).toContain('Sí, es correcto: ver mis rutas');
    expect(h).not.toContain('Ver ideas para explorar');
    expect(h).not.toContain(TEXTO_CONFIRMAR_VACIO);
  });
  it('con solo texto libre ("música"): dijo algo (sin el texto de «no sé»), pero no hay evidencia para ordenar rutas: el botón dice "Ver ideas para explorar"', () => {
    const h = html({ ...perfilVacio(), interesesLibres: ['música'] });
    expect(h).toContain('Ver ideas para explorar');
    expect(h).not.toContain(TEXTO_CONFIRMAR_VACIO);
  });
  it('mientras espera, el botón queda desactivado', () => {
    expect(html(perfilVacio(), { ocupado: true })).toMatch(/<button[^>]*disabled=""[^>]*>Ver ideas para explorar/);
  });
  it('ya no hay menú desplegable de intereses', () => {
    const h = html(perfilVacio());
    expect(h).not.toMatch(/<select/);
    expect(h).not.toContain('Elige uno…');
  });
});
