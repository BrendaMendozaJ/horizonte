// Máquina de estados de la interfaz (pura): aquí se prueba que no hay rutas sin confirmar.
import { describe, expect, it } from 'vitest';
import { LIMITE_MENSAJES, estadoInicial, mensajesParaEnviar, reducir } from '../src/flujo.js';

const ejemploPerfil = { intereses: ['programar'], interesesLibres: [], fortalezas: [], notas: {}, presupuesto: null, preferencia: null, preocupacion: null, confirmado: false };
const datos = { modo: 'simulado', etiquetas: ['programar'], ejemplos: [{ id: 'P01', grado: '5.°', ciudad: 'Lima', perfil: ejemploPerfil }] };
const aplicar = (estado, ...acciones) => acciones.reduce(reducir, estado);
const listo = aplicar(estadoInicial, { tipo: 'inicio_ok', ...datos });

describe('flujo de pantallas', () => {
  it('arranca cargando y pasa a la portada con los datos del servidor', () => {
    expect(estadoInicial.paso).toBe('cargando');
    expect(listo.paso).toBe('portada');
    expect(listo.modo).toBe('simulado');
    expect(listo.etiquetas).toEqual(['programar']);
  });

  it('si el servidor no responde, muestra un error honesto con opción de reintentar', () => {
    const e = aplicar(estadoInicial, { tipo: 'inicio_error', mensaje: 'No pude conectarme' });
    expect(e.paso).toBe('sin_servidor');
    expect(e.error).toEqual({ mensaje: 'No pude conectarme', reintento: 'inicio' });
  });

  it('empezar abre el chat con el historial vacío', () => {
    const e = aplicar(listo, { tipo: 'empezar' });
    expect(e.paso).toBe('chat');
    expect(e.mensajes).toEqual([]);
    expect(e.ocupado).toBe(true);
  });

  it('la respuesta del chat suma el mensaje y, si pide confirmar, pasa a "Esto entendí"', () => {
    let e = aplicar(listo, { tipo: 'empezar' }, { tipo: 'chat_ok', respuesta: { tipo: 'pregunta', texto: '¿Qué te gusta?', sugerencias: ['a'], perfil: ejemploPerfil } });
    expect(e.paso).toBe('chat');
    expect(e.mensajes).toEqual([{ rol: 'asistente', texto: '¿Qué te gusta?' }]);
    expect(e.sugerencias).toEqual(['a']);
    e = aplicar(e, { tipo: 'estudiante_dice', texto: 'programar' }, { tipo: 'chat_ok', respuesta: { tipo: 'confirmar', texto: 'Esto entendí', perfil: ejemploPerfil } });
    expect(e.paso).toBe('confirmar');
    expect(e.mensajes.map((m) => m.rol)).toEqual(['asistente', 'estudiante', 'asistente']);
    expect(e.ocupado).toBe(false);
  });

  it('un perfil de ejemplo lleva a "Esto entendí" sin confirmar', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: { ...ejemploPerfil, confirmado: true } });
    expect(e.paso).toBe('confirmar');
    expect(e.perfil.confirmado).toBe(false);
  });

  it('NO hay rutas sin confirmar: rutas_ok se ignora si el perfil no está confirmado', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'rutas_ok', rutas: [{ id: 'C01' }] });
    expect(e.paso).toBe('confirmar');
    expect(e.rutas).toEqual([]);
  });

  it('confirmar y luego recibir rutas lleva a la pantalla de rutas', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'confirmar' });
    expect(e.perfil.confirmado).toBe(true);
    expect(e.ocupado).toBe(true);
    const f = aplicar(e, { tipo: 'rutas_ok', rutas: [{ id: 'C01' }, { id: 'C02' }, { id: 'C03' }] });
    expect(f.paso).toBe('rutas');
    expect(f.rutas).toHaveLength(3);
    expect(f.ocupado).toBe(false);
  });

  it('editar el perfil después de confirmar quita la confirmación', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'confirmar' }, { tipo: 'editar_perfil', perfil: { ...ejemploPerfil, presupuesto: 500, confirmado: true } });
    expect(e.perfil.confirmado).toBe(false);
    expect(e.perfil.presupuesto).toBe(500);
  });

  it('si falla pedir rutas, muestra el error, deja de estar ocupado y se puede reintentar', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'confirmar' }, { tipo: 'falla', mensaje: 'No pude', reintento: 'rutas' });
    expect(e.paso).toBe('confirmar');
    expect(e.ocupado).toBe(false);
    expect(e.error).toEqual({ mensaje: 'No pude', reintento: 'rutas' });
    expect(e.perfil.confirmado).toBe(false);
    expect(e.rutas).toEqual([]);
  });

  it('si el servidor pide más información, vuelve al chat con la pregunta y sin confirmar', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'confirmar' }, { tipo: 'rutas_pregunta', respuesta: { texto: 'Cuéntame más', sugerencias: ['x'], perfil: ejemploPerfil } });
    expect(e.paso).toBe('chat');
    expect(e.mensajes.at(-1)).toEqual({ rol: 'asistente', texto: 'Cuéntame más' });
    expect(e.perfil.confirmado).toBe(false);
  });

  it('"Ninguna me convence" vuelve al chat, sin rutas y sin confirmar', () => {
    const e = aplicar(
      listo,
      { tipo: 'usar_ejemplo', perfil: ejemploPerfil },
      { tipo: 'confirmar' },
      { tipo: 'rutas_ok', rutas: [{ id: 'C01' }] },
      { tipo: 'ninguna_convence' },
    );
    expect(e.paso).toBe('chat');
    expect(e.rutas).toEqual([]);
    expect(e.perfil.confirmado).toBe(false);
    expect(e.desdeConfirmacion).toBe(true);
  });

  it('"Quiero corregir en el chat" vuelve al chat conservando el perfil', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'corregir_en_chat' });
    expect(e.paso).toBe('chat');
    expect(e.perfil.intereses).toEqual(['programar']);
  });

  it('empezar de nuevo borra la conversación y el perfil, pero conserva los datos del servidor', () => {
    const e = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'estudiante_dice', texto: 'hola' }, { tipo: 'reiniciar' });
    expect(e.paso).toBe('portada');
    expect(e.mensajes).toEqual([]);
    expect(e.perfil.intereses).toEqual([]);
    expect(e.etiquetas).toEqual(['programar']);
  });

  it('una respuesta que llega tarde, después de "Empezar de nuevo", se ignora', () => {
    const e = aplicar(listo, { tipo: 'empezar' }, { tipo: 'reiniciar' });
    expect(aplicar(e, { tipo: 'chat_ok', respuesta: { tipo: 'pregunta', texto: 'tarde', perfil: ejemploPerfil } })).toEqual(e);
    expect(aplicar(e, { tipo: 'falla', mensaje: 'x', reintento: 'chat' })).toEqual(e);
  });

  it('solo se envían los últimos 20 mensajes', () => {
    let e = listo;
    for (let i = 0; i < 30; i++) e = aplicar(e, { tipo: 'estudiante_dice', texto: `m${i}` });
    expect(e.mensajes).toHaveLength(30);
    expect(mensajesParaEnviar(e)).toHaveLength(LIMITE_MENSAJES);
    expect(mensajesParaEnviar(e).at(-1).texto).toBe('m29');
  });
});

describe('avisos de privacidad en el flujo', () => {
  const conversacion = aplicar(
    listo,
    { tipo: 'empezar' },
    { tipo: 'chat_ok', respuesta: { tipo: 'pregunta', texto: 'P1', perfil: ejemploPerfil } },
    { tipo: 'estudiante_dice', texto: 'mi dni 72345678' },
  );

  it('el servidor pide descartar un mensaje: se quita del historial y se muestra el aviso', () => {
    const e = aplicar(conversacion, { tipo: 'privacidad', texto: 'No lo envié', descartar: [1] });
    expect(e.mensajes).toEqual([{ rol: 'asistente', texto: 'P1' }]);
    expect(e.aviso).toBe('No lo envié');
    expect(e.ocupado).toBe(false);
    expect(JSON.stringify(e)).not.toContain('72345678');
  });

  it('un aviso local no cambia el historial y se borra al escribir de nuevo', () => {
    const e = aplicar(listo, { tipo: 'aviso_privacidad', texto: 'Parece un DNI' });
    expect(e.aviso).toBe('Parece un DNI');
    expect(aplicar(e, { tipo: 'estudiante_dice', texto: 'dibujar' }).aviso).toBeNull();
  });
});

describe('R4: "Cómo llego" y hoja para casa', () => {
  const rutas = [{ id: 'C01' }, { id: 'C02' }, { id: 'C03' }];
  const enRutas = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil }, { tipo: 'confirmar' }, { tipo: 'rutas_ok', rutas });

  it('desde las rutas se puede ver "Cómo llego" de una ruta y volver', () => {
    const e = aplicar(enRutas, { tipo: 'ver_como_llego', id: 'C02' });
    expect(e.paso).toBe('como_llego');
    expect(e.rutaId).toBe('C02');
    const v = aplicar(e, { tipo: 'volver_rutas' });
    expect(v.paso).toBe('rutas');
    expect(v.rutas).toHaveLength(3);
  });

  it('no se puede abrir una ruta que no está en la lista', () => {
    expect(aplicar(enRutas, { tipo: 'ver_como_llego', id: 'C99' })).toEqual(enRutas);
  });

  it('sin rutas (perfil sin confirmar) no hay "Cómo llego" ni hoja', () => {
    const sinRutas = aplicar(listo, { tipo: 'usar_ejemplo', perfil: ejemploPerfil });
    expect(aplicar(sinRutas, { tipo: 'ver_como_llego', id: 'C01' }).paso).toBe('confirmar');
    expect(aplicar(sinRutas, { tipo: 'ver_hoja' }).paso).toBe('confirmar');
  });

  it('la hoja para casa se abre desde las rutas y vuelve a ellas', () => {
    const e = aplicar(enRutas, { tipo: 'ver_hoja' });
    expect(e.paso).toBe('casa');
    expect(aplicar(e, { tipo: 'volver_rutas' }).paso).toBe('rutas');
  });

  it('"Ninguna me convence" desde la hoja o desde "Cómo llego" limpia todo y vuelve al chat', () => {
    const e = aplicar(enRutas, { tipo: 'ver_como_llego', id: 'C01' }, { tipo: 'ninguna_convence' });
    expect(e.paso).toBe('chat');
    expect(e.rutas).toEqual([]);
    expect(e.rutaId).toBeNull();
  });
});
