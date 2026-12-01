import { describe, expect, it } from 'vitest';
import { avisoDatosPersonales, detectarDatosPersonales, tiposEnPerfil } from '../backend/dominio/privacidad.js';
import { perfilVacio } from '../backend/dominio/validacion.js';

const tipos = (t) => detectarDatosPersonales(t);

describe('detectarDatosPersonales: DNI', () => {
  it.each([
    'mi DNI es 72345678',
    '72345678',
    'dni:72345678.',
    '72.345.678',
    '72 345 678',
    '12345678-9', // con dígito verificador
    'Soy Ana, 72345678, de Lima',
  ])('detecta un DNI en «%s»', (texto) => {
    expect(tipos(texto)).toEqual(['dni']);
  });
});

describe('detectarDatosPersonales: celular peruano', () => {
  it.each([
    '987654321',
    '987 654 321',
    '987-654-321',
    '987.654.321',
    '+51 987 654 321',
    '+51987654321',
    '51987654321',
    '0051 987654321',
    '(+51) 987 654 321',
    'llámame al 900123456 por favor',
  ])('detecta un celular en «%s»', (texto) => {
    expect(tipos(texto)).toEqual(['celular']);
  });
});

describe('detectarDatosPersonales: correo', () => {
  it.each(['ana@gmail.com', 'mi correo: ana.perez_01@hotmail.com.pe', 'ANA+horizonte@uni.edu.pe'])('detecta un correo en «%s»', (texto) => {
    expect(tipos(texto)).toEqual(['correo']);
  });
  it('detecta varios tipos a la vez, sin repetir', () => {
    expect(tipos('72345678 y 987654321, ana@gmail.com, ana2@gmail.com')).toEqual(['celular', 'correo', 'dni']);
  });
});

describe('detectarDatosPersonales: NO confunde presupuestos ni otros números', () => {
  it.each([
    'Hasta S/ 800',
    'S/ 1500 al mes',
    '1500 soles',
    'S/ 2 500',
    '2,500',
    '1.200',
    'entre 900 y 1200',
    '100000',
    'mi presupuesto es 1 500 al mes',
    'tengo 16 años',
    'estoy en 5.° de secundaria',
    'nací el 16/12/2009',
    'en el año 2026',
    'Matemática AD, Inglés A',
    'S/ 987 654', // 6 dígitos: es un monto, no un celular
    '987 654 3210', // 10 dígitos seguidos: no es un celular
    '1234567', // 7 dígitos
    '123456789', // 9 dígitos que no empiezan con 9: no es un celular
    'S/ 9 000',
    '',
  ])('«%s» no es un dato personal', (texto) => {
    expect(tipos(texto)).toEqual([]);
  });

  it('ignora lo que no es texto', () => {
    expect(tipos(undefined)).toEqual([]);
    expect(tipos(null)).toEqual([]);
    expect(tipos(72345678)).toEqual([]);
  });
});

describe('formatos que antes se escapaban (hallazgo del revisor de seguridad)', () => {
  it.each([
    '987 65 43 21',
    '9 8765 4321',
    '987/654/321',
    '987,654,321',
    '9 8 7 6 5 4 3 2 1',
    '９８７６５４３２１', // dígitos de ancho completo
    '987\u200b654\u200b321', // caracteres invisibles entre dígitos
    '987\ufeff654321',
  ])('detecta un celular en «%s»', (texto) => {
    expect(tipos(texto)).toEqual(['celular']);
  });
  it.each(['７２３４５６７８', '7234\u200b5678', '72\u200d345\u200d678'])('detecta un DNI en «%s»', (texto) => {
    expect(tipos(texto)).toEqual(['dni']);
  });
  it.each([
    'entre 1500-2500', // rangos de presupuesto con 8 dígitos NO son un DNI
    '1500 2500',
    '900 - 1200',
    'S/ 9,500',
    'de 1,200 a 1,800',
    'S/ 9 000',
    '3 de 9 materias',
    'tengo 9 años de inglés',
  ])('«%s» sigue sin ser un dato personal', (texto) => {
    expect(tipos(texto)).toEqual([]);
  });
});

describe('estabilidad', () => {
  it('da el mismo resultado al repetir la misma consulta (sin estado oculto)', () => {
    for (let i = 0; i < 4; i++) {
      expect(detectarDatosPersonales('72345678')).toEqual(['dni']);
      expect(detectarDatosPersonales('ana@gmail.com')).toEqual(['correo']);
      expect(detectarDatosPersonales('987654321')).toEqual(['celular']);
      expect(detectarDatosPersonales('Hasta S/ 800')).toEqual([]);
    }
  });
});

describe('tiposEnPerfil y avisos', () => {
  it('revisa todo el texto libre del perfil', () => {
    expect(tiposEnPerfil(perfilVacio())).toEqual([]);
    expect(tiposEnPerfil({ ...perfilVacio(), preocupacion: 'escríbeme a ana@gmail.com' })).toEqual(['correo']);
    expect(tiposEnPerfil({ ...perfilVacio(), fortalezas: ['72345678'] })).toEqual(['dni']);
    expect(tiposEnPerfil({ ...perfilVacio(), interesesLibres: ['987654321'] })).toEqual(['celular']);
    expect(tiposEnPerfil({ ...perfilVacio(), preferencia: 'llámame 987654321' })).toEqual(['celular']);
  });

  it('el aviso nombra el tipo de dato pero nunca repite el dato', () => {
    const a = avisoDatosPersonales(['dni', 'correo']);
    expect(a).toMatch(/DNI/);
    expect(a).toMatch(/correo/);
    expect(a).toMatch(/no lo envié/i);
    expect(a).not.toMatch(/\d{4}/);
  });
});
