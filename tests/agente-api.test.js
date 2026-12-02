// La API con el agente (cliente Converse falso) en lugar del modelo simulado.
import { describe, expect, it } from 'vitest';
import { crearAgente } from '../backend/agente/agente.js';
import { crearApi } from '../backend/api/manejadores.js';
import { seleccionarRutas } from '../backend/dominio/coincidencias.js';
import { diferenciasConCatalogo } from '../backend/dominio/rutas.js';
import { TEXTOS_DEL_BANCO } from '../backend/dominio/banco.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo, ejemplo, ejemplos } from './ayudas.js';
import { clienteFalso, decir, textoRuta, usar } from './ayudas-agente.js';

function apiCon(guion) {
  const cliente = clienteFalso(guion);
  const lineas = [];
  const agente = crearAgente({ converse: cliente.converse, catalogo, registrar: (m) => lineas.push(JSON.stringify(m)) });
  return { api: crearApi({ catalogo, ejemplos, modelo: agente, log: (x) => lineas.push(JSON.stringify(x)) }), cliente, lineas };
}

describe('API + agente', () => {
  it('chat: el modelo guarda el perfil y pregunta; la API valida y devuelve tipo "pregunta"', async () => {
    const { api } = apiCon([usar('guardar_perfil', { intereses: ['dibujar'] }), decir('¿En qué cursos te va mejor?')]);
    const r = await api.chat({ mensajes: [{ rol: 'estudiante', texto: 'me gusta dibujar' }], perfil: perfilVacio() });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ tipo: 'pregunta', modo: 'bedrock', origen: 'fijo' });
    expect(TEXTOS_DEL_BANCO).toContain(r.cuerpo.texto); // la pregunta sale del banco fijo, no de lo que escribió el modelo
    expect(r.cuerpo.texto).not.toBe('¿En qué cursos te va mejor?');
    expect(r.cuerpo.perfil.intereses).toEqual(['dibujar']);
  });

  it('chat: pedir confirmación abre "Esto entendí" pero el perfil sigue sin confirmar', async () => {
    const { api } = apiCon([usar('guardar_perfil', { intereses: ['dibujar'] }), usar('pedir_confirmacion', {})]);
    const r = await api.chat({ mensajes: [{ rol: 'estudiante', texto: 'dibujar' }], perfil: perfilVacio() });
    expect(r.cuerpo.tipo).toBe('confirmar');
    expect(r.cuerpo.perfil.confirmado).toBe(false);
  });

  it('rutas: con el perfil confirmado, los hechos salen del CSV aunque el modelo intente otra cosa', async () => {
    const perfil = { ...ejemplo('P03'), confirmado: true };
    const ids = seleccionarRutas(catalogo, perfil).candidatas.map((c) => c.carrera.id);
    const trampa = { rutas: ids.slice(0, 3).map((id) => ({ ...textoRuta(id), costoMax: 1, nombre: 'Inventada' })) };
    const { api } = apiCon([usar('buscar_carreras', {}), usar('presentar_rutas', trampa)]);
    const r = await api.rutas({ perfil });
    expect(r.cuerpo.tipo).toBe('rutas');
    expect(r.cuerpo.rutas).toHaveLength(3);
    for (const ruta of r.cuerpo.rutas) expect(diferenciasConCatalogo(ruta, catalogo)).toEqual([]);
  });

  it('rutas: P10 (sin coincidencias) sale con las 3 rutas "para explorar" que eligió el código, SIN llamar a la IA (su porqué no se usaría)', async () => {
    const perfil = { ...ejemplo('P10'), confirmado: true };
    const ids3 = seleccionarRutas(catalogo, perfil).candidatas.map((c) => c.carrera.id);
    const { api, cliente } = apiCon([]);
    const r = await api.rutas({ perfil });
    expect(r.cuerpo.tipo).toBe('rutas');
    expect(r.cuerpo.rutas.map((x) => x.id)).toEqual(ids3);
    expect(r.cuerpo.sinCoincidencias).toBe(true);
    expect(cliente.solicitudes).toHaveLength(0);
  });

  it('si el modelo falla: 502 con mensaje honesto, sin detalles ni texto del estudiante en el registro', async () => {
    const { api, lineas } = apiCon([Object.assign(new Error('AccessDenied arn:aws:iam::1:role/x'), { name: 'AccessDeniedException' })]);
    const r = await api.chat({ mensajes: [{ rol: 'estudiante', texto: 'mi secreto PAPAYA77' }], perfil: perfilVacio() });
    expect(r.status).toBe(502);
    expect(r.cuerpo.tipo).toBe('error');
    expect(JSON.stringify(r.cuerpo)).not.toMatch(/arn:|AccessDenied/);
    expect(lineas.join('\n')).not.toMatch(/PAPAYA77|arn:/);
  });

  it('si el agente se pasa del límite SIN guardar nada, o devuelve basura, también es un 502 honesto', async () => {
    const { api } = apiCon(Array.from({ length: 6 }, () => usar('guardar_perfil', { campo_raro: 'x' })));
    const r = await api.chat({ mensajes: [{ rol: 'estudiante', texto: 'hola' }], perfil: perfilVacio() });
    expect(r.status).toBe(502);
    const { api: api2 } = apiCon([{}]); // respuesta mal formada del proveedor
    const r2 = await api2.chat({ mensajes: [{ rol: 'estudiante', texto: 'hola' }], perfil: perfilVacio() });
    expect(r2.status).toBe(502);
  });

  it('si el agente se pasa del límite DESPUÉS de guardar (caso real, 2 dic): 200 con la próxima pregunta del banco y lo guardado', async () => {
    const guion = [usar('guardar_perfil', { intereses: ['dibujar'] }), ...Array.from({ length: 9 }, () => usar('guardar_perfil', { campo_raro: 'x' }))];
    const { api, lineas } = apiCon(guion);
    const r = await api.chat({ mensajes: [{ rol: 'estudiante', texto: 'me gusta dibujar PAPAYA77' }], perfil: perfilVacio() });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toMatchObject({ tipo: 'pregunta', origen: 'fijo' });
    expect(TEXTOS_DEL_BANCO).toContain(r.cuerpo.texto);
    expect(r.cuerpo.perfil.intereses).toEqual(['dibujar']);
    const eventos = lineas.map((l) => JSON.parse(l));
    expect(eventos).toContainEqual({ evento: 'recuperado', donde: 'chat', codigo: 'limite' });
    expect(eventos.some((e) => e.evento === 'falla')).toBe(false);
    expect(lineas.join(' ')).not.toMatch(/PAPAYA77/); // el registro sigue sin texto del estudiante
  });
});
