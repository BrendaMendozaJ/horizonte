// El nombre o apodo se queda en la pantalla: nunca viaja al servidor ni a la IA (regla 5).
import { describe, expect, it } from 'vitest';
import { crearControlador } from '../src/controlador.js';
import { estadoInicial, reducir } from '../src/flujo.js';
import { limpiarNombre, saludoConNombre } from '../src/nombre.js';
import { SALUDO_INICIAL } from '../backend/dominio/banco.js';

describe('limpiarNombre', () => {
  it.each([
    ['Ana', 'Ana'],
    ['  me llamo carla  ', 'Carla'],
    ['dime Juanito', 'Juanito'],
    ['Soy María José Pérez', 'María José'],
    ['Prefiero no decirlo', null],
    ['no sé', null],
    ['12345678', null],
    ['', null],
  ])('«%s» → %s', (entrada, esperado) => {
    expect(limpiarNombre(entrada)).toBe(esperado);
  });
});

describe('saludoConNombre', () => {
  it('cambia el inicio del saludo fijo y deja el resto igual', () => {
    const t = saludoConNombre(SALUDO_INICIAL, 'Ana');
    expect(t.startsWith('¡Un gusto, Ana! ')).toBe(true);
    expect(t.endsWith(SALUDO_INICIAL.slice('¡Hola! Soy Horizonte. '.length))).toBe(true);
    expect(saludoConNombre(SALUDO_INICIAL, null).startsWith('¡Listo! ')).toBe(true);
    expect(saludoConNombre('Otra pregunta', 'Ana')).toBe('Otra pregunta');
  });
});

describe('el nombre no sale del navegador', () => {
  it('después de darlo, ninguna petición al servidor lo contiene', async () => {
    let estado = { ...estadoInicial, paso: 'portada', modo: 'bedrock' };
    const dispatch = (a) => (estado = reducir(estado, a));
    const enviados = [];
    const api = {
      obtenerInicio: async () => ({}),
      enviarChat: async (mensajes, perfil) => {
        enviados.push(JSON.stringify({ mensajes, perfil }));
        return { tipo: 'pregunta', texto: mensajes.length ? '¿Qué cursos te gustan?' : SALUDO_INICIAL, perfil, origen: 'fijo', tema: 'intereses' };
      },
      pedirRutas: async () => ({}),
    };
    const c = crearControlador({ dispatch, leer: () => estado, api });
    await c.empezar();
    expect(estado.pidiendoNombre).toBe(true);
    dispatch({ tipo: 'nombre', nombre: limpiarNombre('Zoraida') });
    expect(estado.nombre).toBe('Zoraida');
    await c.enviar('me gusta dibujar');
    expect(enviados.length).toBe(2);
    expect(enviados.join('\n')).not.toMatch(/Zoraida/);
  });
});
