// Recorrido inicial: el nombre o apodo y el año se quedan en la pantalla; nunca viajan al servidor ni a la IA (regla 5).
import { describe, expect, it } from 'vitest';
import { crearControlador } from '../src/controlador.js';
import { estadoInicial, reducir } from '../src/flujo.js';
import { limpiarNombre, saludoDeLumi, sinSaludoDelServidor } from '../src/nombre.js';
import { frasesIntro } from '../src/componentes/Intro.jsx';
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

describe('saludo de Lumi', () => {
  it('saluda por el nombre, recuerda el año y lo que eligió, y explica para qué es el chat', () => {
    const t = saludoDeLumi({ nombre: 'César', grado: '5', actividades: ['Programar o crear cosas en la computadora', 'Dibujar, pintar o inventar diseños'] });
    expect(t.startsWith('¡Hola, César! Soy Lumi, tu guía hacia las estrellas')).toBe(true);
    expect(t).toContain('5.° de secundaria');
    expect(t).toContain('programar o crear cosas en la computadora y dibujar, pintar o inventar diseños');
    expect(t).toContain('al menos 3 caminos, y tú decides');
  });
  it('sin nombre ni datos, igual saluda', () => {
    expect(saludoDeLumi().startsWith('¡Hola! Soy Lumi')).toBe(true);
  });
  it('del saludo fijo del servidor queda solo la pregunta (Lumi ya saludó)', () => {
    expect(sinSaludoDelServidor(SALUDO_INICIAL)).toBe('Para empezar, ¿qué actividades disfrutas o harías aunque nadie te las pida?');
    expect(sinSaludoDelServidor('Otra pregunta')).toBe('Otra pregunta');
  });
  it('la carga explicativa nombra a Lumi y dice para qué es el chat', () => {
    expect(frasesIntro('Ana')[0]).toBe('Ana, ahora vas a conversar con Lumi.');
    expect(frasesIntro(null)[0]).toBe('Ahora vas a conversar con Lumi.');
  });
});

describe('el recorrido inicial', () => {
  const nuevo = () => {
    let estado = { ...estadoInicial, paso: 'portada', modo: 'bedrock' };
    const dispatch = (a) => (estado = reducir(estado, a));
    const enviados = [];
    const api = {
      obtenerInicio: async () => ({}),
      enviarChat: async (mensajes, perfil) => {
        enviados.push(JSON.stringify({ mensajes, perfil }));
        return { tipo: 'pregunta', texto: '¿En qué cursos te va mejor?', perfil, origen: 'fijo', tema: 'cursos' };
      },
      pedirRutas: async () => ({}),
    };
    const c = crearControlador({ dispatch, leer: () => estado, api });
    return { c, dispatch, enviados, leer: () => estado };
  };
  const perfil = { intereses: ['dibujar', 'diseño'], interesesLibres: [], fortalezas: [], notas: {}, presupuesto: null, preferencia: 'Carrera universitaria', preocupacion: null, confirmado: false };

  it('portada → bienvenida → carga explicativa (con la primera pregunta ya pedida) → chat', async () => {
    const n = nuevo();
    n.dispatch({ tipo: 'bienvenida' });
    expect(n.leer().paso).toBe('bienvenida');
    await n.c.terminarBienvenida({ nombre: 'Zoraida', grado: '4', actividades: ['Dibujar'], perfil });
    expect(n.leer().paso).toBe('intro'); // la respuesta llegó, pero la carga explicativa no se corta
    expect(n.leer().mensajes).toHaveLength(1);
    expect(n.leer().perfil.intereses).toEqual(['dibujar', 'diseño']);
    n.dispatch({ tipo: 'intro_fin' });
    expect(n.leer().paso).toBe('chat');
    expect(n.leer().nombre).toBe('Zoraida');
    expect(n.leer().bienvenida).toBe(true);
  });
  it('ni el nombre ni el año viajan al servidor', async () => {
    const n = nuevo();
    n.dispatch({ tipo: 'bienvenida' });
    await n.c.terminarBienvenida({ nombre: 'Zoraida', grado: 'egresado', actividades: [], perfil });
    n.dispatch({ tipo: 'intro_fin' });
    await n.c.enviar('me gusta dibujar');
    expect(n.enviados).toHaveLength(2);
    expect(n.enviados.join('\n')).not.toMatch(/Zoraida|egresado/);
  });
  it('el acuse de Lumi se muestra pero no se reenvía al servidor', async () => {
    const n = nuevo();
    n.dispatch({ tipo: 'bienvenida' });
    await n.c.terminarBienvenida({ nombre: null, grado: null, actividades: [], perfil });
    n.dispatch({ tipo: 'intro_fin' });
    n.dispatch({ tipo: 'estudiante_dice', texto: 'Mate, pero eso importa?' });
    n.dispatch({ tipo: 'chat_ok', respuesta: { tipo: 'pregunta', texto: '¿Qué se te da bien?', tema: 'fortalezas', perfil, origen: 'fijo', acuse: { texto: 'Importa un poco.', origen: 'ia' } } });
    expect(n.leer().mensajes.at(-1).acuse).toEqual({ texto: 'Importa un poco.', origen: 'ia' });
    await n.c.enviar('dibujar');
    expect(n.enviados.at(-1)).not.toContain('Importa un poco');
  });
});
