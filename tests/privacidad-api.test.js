// El servidor no manda datos personales al modelo ni los registra.
import { describe, expect, it } from 'vitest';
import { crearApi } from '../backend/api/manejadores.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { crearModeloSimulado } from '../backend/modelo/simulado.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';

function conEspia() {
  const llamadas = [];
  const base = crearModeloSimulado({ catalogo });
  const modelo = {
    modo: 'simulado',
    conversar: async (x) => (llamadas.push(['conversar', JSON.stringify(x)]), base.conversar(x)),
    presentarRutas: async (x) => (llamadas.push(['presentarRutas', JSON.stringify(x)]), base.presentarRutas(x)),
  };
  const lineas = [];
  const api = crearApi({ catalogo, ejemplos, modelo, log: (x) => lineas.push(JSON.stringify(x)) });
  return { api, llamadas, lineas };
}
const est = (texto) => ({ rol: 'estudiante', texto });
const asi = (texto) => ({ rol: 'asistente', texto });

describe('chat con datos personales', () => {
  it.each([
    ['dni', 'mi DNI es 72345678'],
    ['celular', 'mi cel es 987 654 321'],
    ['correo', 'ana.perez@gmail.com'],
  ])('si el último mensaje trae un %s: aviso, nada de modelo, nada en el registro', async (tipo, texto) => {
    const { api, llamadas, lineas } = conEspia();
    const r = await api.chat({ mensajes: [est(texto)], perfil: perfilVacio() });
    expect(r.status).toBe(200);
    expect(r.cuerpo.tipo).toBe('privacidad');
    expect(r.cuerpo.descartar).toEqual([0]);
    expect(r.cuerpo.texto).toMatch(/no lo usé ni lo guardé/i); // lo detectó el servidor: no dice "no lo envié"
    expect(llamadas).toEqual([]); // el modelo nunca los recibe
    const todo = JSON.stringify(r.cuerpo) + lineas.join('\n');
    expect(todo).not.toMatch(/72345678|987 ?654 ?321|ana\.perez/); // ni se repiten ni se registran
    expect(lineas.join('\n')).toContain(tipo); // solo el TIPO queda en el registro
  });

  it('también detecta datos en mensajes viejos del historial y dice cuáles descartar', async () => {
    const { api, llamadas } = conEspia();
    const mensajes = [asi('¿Qué te gusta?'), est('mi correo es ana@gmail.com'), asi('Gracias, ¿en qué cursos te va bien?'), est('Matemática AD')];
    const r = await api.chat({ mensajes, perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('privacidad');
    expect(r.cuerpo.descartar).toEqual([1]);
    expect(llamadas).toEqual([]);
  });

  it('un presupuesto no se confunde: el chat sigue normal', async () => {
    const { api, llamadas } = conEspia();
    const r = await api.chat({ mensajes: [est('Hasta S/ 800 al mes, más o menos')], perfil: perfilVacio() });
    expect(r.cuerpo.tipo).not.toBe('privacidad');
    expect(llamadas).toHaveLength(1);
  });

  it('si el perfil trae datos personales en un campo de texto, se rechaza sin llamar al modelo', async () => {
    const { api, llamadas } = conEspia();
    const perfil = { ...perfilVacio(), preocupacion: 'llámame al 987654321' };
    const r = await api.chat({ mensajes: [est('hola')], perfil });
    expect(r.status).toBe(400);
    expect(r.cuerpo.mensaje).toMatch(/celular/);
    expect(JSON.stringify(r.cuerpo)).not.toContain('987654321');
    expect(llamadas).toEqual([]);
  });
});

describe('rutas con datos personales', () => {
  it('rechaza un perfil con datos personales en el texto libre y no llama al modelo', async () => {
    const { api, llamadas, lineas } = conEspia();
    const perfil = { ...ejemplo('P03'), confirmado: true, fortalezas: ['mi dni 72345678'] };
    const r = await api.rutas({ perfil });
    expect(r.status).toBe(400);
    expect(r.cuerpo.tipo).toBe('error');
    expect(r.cuerpo.mensaje).toMatch(/DNI/);
    expect(llamadas).toEqual([]);
    expect(JSON.stringify(r.cuerpo) + lineas.join('')).not.toContain('72345678');
  });

  it('un perfil normal con presupuesto sigue funcionando', async () => {
    const { api } = conEspia();
    const r = await api.rutas({ perfil: { ...ejemplo('P01'), confirmado: true } });
    expect(r.cuerpo.tipo).toBe('rutas');
  });
});

describe('salida del modelo', () => {
  it('si el modelo devuelve un perfil con datos personales, es un error y no se muestra', async () => {
    const malo = { modo: 'simulado', conversar: async () => ({ accion: 'pregunta', texto: '¿y?', perfil: { ...perfilVacio(), preocupacion: 'ana@gmail.com' } }) };
    const api = crearApi({ catalogo, ejemplos, modelo: malo, log: () => {} });
    const r = await api.chat({ mensajes: [est('hola')], perfil: perfilVacio() });
    expect(r.status).toBe(502);
    expect(JSON.stringify(r.cuerpo)).not.toContain('ana@gmail.com');
  });
});
