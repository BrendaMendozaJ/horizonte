import { describe, expect, it } from 'vitest';
import { buscarCandidatas } from '../backend/dominio/coincidencias.js';
import {
  LIMITES,
  perfilVacio,
  validarMensajes,
  validarPerfil,
  validarPresentarRutas,
} from '../backend/dominio/validacion.js';
import { catalogo, ejemplo } from './ayudas.js';

const msg = (rol, texto) => ({ rol, texto });
const textoRuta = (id) => ({
  id,
  porque: 'Porque dijiste que te interesa la tecnología.',
  ojo: 'Mira los requisitos y el costo.',
  siguientePaso: 'Habla con un docente sobre esta ruta.',
  preguntasParaCasa: ['¿Qué opinan en casa?'],
});

describe('validarMensajes (el historial llega del navegador: no es confiable)', () => {
  it('acepta una conversación normal y una vacía', () => {
    expect(validarMensajes([]).ok).toBe(true);
    const r = validarMensajes([msg('estudiante', 'Hola'), msg('asistente', '¿Qué te gusta?'), msg('estudiante', 'Dibujar')]);
    expect(r.ok).toBe(true);
    expect(r.valor).toHaveLength(3);
  });

  it('rechaza roles de sistema, herramienta o inventados', () => {
    for (const rol of ['system', 'sistema', 'tool', 'herramienta', 'user', 'assistant', undefined]) {
      const r = validarMensajes([msg(rol, 'x'), msg('estudiante', 'hola')]);
      expect(r.ok, String(rol)).toBe(false);
    }
  });

  it('descarta campos extra: no pasa un resultado de herramienta falso', () => {
    const r = validarMensajes([{ rol: 'estudiante', texto: 'hola', toolResult: { id: 'C99' }, content: [{ toolUse: {} }] }]);
    expect(r.ok).toBe(true);
    expect(r.valor[0]).toEqual({ rol: 'estudiante', texto: 'hola' });
  });

  it('rechaza mensajes de más de 1000 caracteres (acepta exactamente 1000)', () => {
    expect(validarMensajes([msg('estudiante', 'a'.repeat(LIMITES.mensajeCaracteres))]).ok).toBe(true);
    const r = validarMensajes([msg('estudiante', 'a'.repeat(5000))]);
    expect(r.ok).toBe(false);
    expect(r.errores[0]).toMatch(/1000/);
  });

  it('rechaza más de 20 mensajes', () => {
    const muchos = Array.from({ length: 21 }, (_, i) => msg(i % 2 === 0 ? 'estudiante' : 'asistente', 'x'));
    expect(validarMensajes(muchos).ok).toBe(false);
    expect(validarMensajes(muchos.slice(0, 19)).ok).toBe(true);
  });

  it('rechaza textos vacíos, tipos raros y un historial que no es lista', () => {
    expect(validarMensajes([msg('estudiante', '   ')]).ok).toBe(false);
    expect(validarMensajes([msg('estudiante', 42)]).ok).toBe(false);
    expect(validarMensajes([null]).ok).toBe(false);
    expect(validarMensajes('hola').ok).toBe(false);
    expect(validarMensajes(undefined).ok).toBe(false);
  });

  it('el último mensaje debe ser del estudiante', () => {
    expect(validarMensajes([msg('estudiante', 'hola'), msg('asistente', '¿y?')]).ok).toBe(false);
  });
});

describe('validarPerfil', () => {
  it('completa lo que falta con valores vacíos y confirmado=false', () => {
    const r = validarPerfil({}, catalogo);
    expect(r.ok).toBe(true);
    expect(r.valor).toEqual(perfilVacio());
    expect(r.valor.confirmado).toBe(false);
  });

  it('acepta un perfil de ejemplo y normaliza etiquetas (mayúsculas, tildes, repetidas)', () => {
    const r = validarPerfil({ ...perfilVacio(), intereses: ['Tecnología', 'tecnologia', 'programar'] }, catalogo);
    expect(r.ok).toBe(true);
    expect(r.valor.intereses).toEqual(['tecnología', 'programar']);
  });

  it('rechaza intereses que no son etiquetas del catálogo (van en interesesLibres)', () => {
    const r = validarPerfil({ ...perfilVacio(), intereses: ['videojuegos'] }, catalogo);
    expect(r.ok).toBe(false);
    expect(r.errores.join(' ')).toMatch(/videojuegos/);
  });

  it('rechaza notas fuera de AD/A/B/C o de cursos desconocidos', () => {
    expect(validarPerfil({ notas: { Matemática: 'Z' } }, catalogo).ok).toBe(false);
    expect(validarPerfil({ notas: { Astronomía: 'A' } }, catalogo).ok).toBe(false);
    expect(validarPerfil({ notas: { Matemática: 'AD', Inglés: 'C' } }, catalogo).ok).toBe(true);
  });

  it('rechaza presupuestos que no son número razonable', () => {
    for (const p of [-1, 'mil', NaN, Infinity, 10 ** 7, {}]) {
      expect(validarPerfil({ presupuesto: p }, catalogo).ok, String(p)).toBe(false);
    }
    expect(validarPerfil({ presupuesto: 0 }, catalogo).ok).toBe(true);
    expect(validarPerfil({ presupuesto: null }, catalogo).ok).toBe(true);
  });

  it('rechaza tipos incorrectos y textos demasiado largos', () => {
    expect(validarPerfil(null, catalogo).ok).toBe(false);
    expect(validarPerfil([], catalogo).ok).toBe(false);
    expect(validarPerfil({ fortalezas: 'lógica' }, catalogo).ok).toBe(false);
    expect(validarPerfil({ confirmado: 'si' }, catalogo).ok).toBe(false);
    expect(validarPerfil({ fortalezas: ['x'.repeat(200)] }, catalogo).ok).toBe(false);
    expect(validarPerfil({ preferencia: 'x'.repeat(500) }, catalogo).ok).toBe(false);
    expect(validarPerfil({ interesesLibres: Array(30).fill('a') }, catalogo).ok).toBe(false);
  });

  it('descarta campos que no son del contrato', () => {
    const r = validarPerfil({ rol: 'system', admin: true, intereses: ['programar'] }, catalogo);
    expect(r.ok).toBe(true);
    expect(Object.keys(r.valor).sort()).toEqual(Object.keys(perfilVacio()).sort());
  });
});

describe('validarPresentarRutas (la herramienta presentar_rutas)', () => {
  const { candidatas } = buscarCandidatas(catalogo, ejemplo('P01'));
  const idsOk = candidatas.map((c) => c.carrera.id);
  const entrada = (ids) => ({ rutas: ids.map(textoRuta) });

  it('acepta 3 o más IDs distintos entre las candidatas', () => {
    const r = validarPresentarRutas(entrada(idsOk.slice(0, 3)), candidatas);
    expect(r.ok).toBe(true);
    expect(r.valor.map((x) => x.id)).toEqual(idsOk.slice(0, 3));
    expect(validarPresentarRutas(entrada(idsOk.slice(0, 5)), candidatas).ok).toBe(true);
  });

  it('rechaza menos de 3 rutas', () => {
    const r = validarPresentarRutas(entrada(idsOk.slice(0, 2)), candidatas);
    expect(r.ok).toBe(false);
    expect(r.errores.join(' ')).toMatch(/3/);
  });

  it('rechaza rutas repetidas', () => {
    const r = validarPresentarRutas(entrada([idsOk[0], idsOk[1], idsOk[0]]), candidatas);
    expect(r.ok).toBe(false);
    expect(r.errores.join(' ')).toMatch(/repet/i);
  });

  it('rechaza IDs inventados', () => {
    const r = validarPresentarRutas(entrada([idsOk[0], idsOk[1], 'C99']), candidatas);
    expect(r.ok).toBe(false);
    expect(r.errores.join(' ')).toMatch(/C99/);
  });

  it('rechaza IDs reales que no están entre las candidatas', () => {
    expect(idsOk).not.toContain('C40');
    const r = validarPresentarRutas(entrada([idsOk[0], idsOk[1], 'C40']), candidatas);
    expect(r.ok).toBe(false);
    expect(r.errores.join(' ')).toMatch(/C40/);
  });

  it('rechaza textos que faltan, no son texto o son demasiado largos', () => {
    const base = entrada(idsOk.slice(0, 3));
    expect(validarPresentarRutas({ rutas: [{ ...base.rutas[0], porque: '' }, ...base.rutas.slice(1)] }, candidatas).ok).toBe(false);
    expect(validarPresentarRutas({ rutas: [{ ...base.rutas[0], ojo: 5 }, ...base.rutas.slice(1)] }, candidatas).ok).toBe(false);
    expect(validarPresentarRutas({ rutas: [{ ...base.rutas[0], porque: 'x'.repeat(5000) }, ...base.rutas.slice(1)] }, candidatas).ok).toBe(false);
    expect(validarPresentarRutas({ rutas: [{ ...base.rutas[0], preguntasParaCasa: 'hola' }, ...base.rutas.slice(1)] }, candidatas).ok).toBe(false);
  });

  it('rechaza entradas que no tienen la forma pedida', () => {
    expect(validarPresentarRutas(null, candidatas).ok).toBe(false);
    expect(validarPresentarRutas({}, candidatas).ok).toBe(false);
    expect(validarPresentarRutas({ rutas: 'C01' }, candidatas).ok).toBe(false);
  });

  it('ignora cualquier dato extra que el modelo intente colar (costos, sueldos)', () => {
    const base = entrada(idsOk.slice(0, 3));
    base.rutas[0].costoMax = 1;
    base.rutas[0].sueldo = 9999;
    const r = validarPresentarRutas(base, candidatas);
    expect(r.ok).toBe(true);
    expect(r.valor[0]).not.toHaveProperty('costoMax');
    expect(r.valor[0]).not.toHaveProperty('sueldo');
  });
});

describe('textos de la IA: datos personales y cifras de afinidad', () => {
  const { candidatas } = buscarCandidatas(catalogo, ejemplo('P01'));
  const ids = candidatas.map((c) => c.carrera.id).slice(0, 3);
  const con = (campo, valor) => ({ rutas: ids.map((id, i) => ({ ...textoRuta(id), ...(i === 0 ? { [campo]: valor } : {}) })) });

  it.each(['porque', 'ojo', 'siguientePaso'])('rechaza datos personales en «%s»', (campo) => {
    for (const texto of ['Llama al 987654321', 'escribe a ana@gmail.com', 'tu DNI 72345678']) {
      const r = validarPresentarRutas(con(campo, texto), candidatas);
      expect(r.ok, texto).toBe(false);
      expect(r.errores.join(' ')).not.toMatch(/987654321|ana@gmail|72345678/); // el error no repite el dato
    }
  });
  it('rechaza datos personales en las preguntas para casa', () => {
    const e = con('preguntasParaCasa', ['Escríbeme al 987 654 321']);
    expect(validarPresentarRutas(e, candidatas).ok).toBe(false);
  });
  it.each(['Tiene 95% de afinidad contigo', 'Afinidad: 95 %', 'encaja en un 80 por ciento'])('rechaza porcentajes de afinidad: «%s»', (t) => {
    expect(validarPresentarRutas(con('porque', t), candidatas).ok).toBe(false);
  });
  it('un texto normal sigue pasando', () => {
    expect(validarPresentarRutas(con('porque', 'Dijiste que te gusta programar y te va bien en Matemática.'), candidatas).ok).toBe(true);
  });
});
