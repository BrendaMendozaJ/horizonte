// Arma las Rutas del contrato: los hechos y la evidencia los pone el CÓDIGO; los textos, quien presenta.
import { hechosDeCarrera } from './catalogo.js';
import { armarOjo, elegirPorque, plantillaPorqueHoja, plantillaPreguntasCasa, plantillaSiguientePaso } from './explicaciones.js';

/**
 * @param candidatas  resultado de buscarCandidatas (aporta evidencia, presupuesto y preferencia)
 * @param presentadas [{id, porque}] lo que propuso el modelo (NO confiable todavía; solo se usa el "porque")
 * @param perfil      perfil confirmado (para validar el "porque")
 * @param alElegirPorque  se llama { id, origen, codigos } una vez por ruta: origen final del "porque" y, si se reemplazó, el código
 *                        del motivo. Nunca recibe texto.
 */
export function armarRutas(catalogo, candidatas, presentadas, perfil, { alElegirPorque = () => {} } = {}) {
  if (!perfil) throw new Error('armarRutas: falta el perfil');
  const armadas = presentadas.map((p) => {
    const candidata = candidatas.find((c) => c.carrera.id === p.id);
    const carrera = catalogo.porId.get(p.id);
    if (!candidata || !carrera) throw new Error(`armarRutas: ${p.id} no es una candidata del catálogo`);
    const porque = elegirPorque({ candidata, perfil, presentada: p });
    alElegirPorque({ id: carrera.id, origen: porque.origen, codigos: porque.codigos });
    return {
      id: carrera.id,
      catalogo: hechosDeCarrera(carrera), // CÓDIGO
      evidencia: structuredClone(candidata.evidencia), // CÓDIGO
      presupuesto: candidata.presupuesto, // CÓDIGO
      cumplePreferencia: candidata.cumplePreferencia, // CÓDIGO (contrato aprobado: ver ARQUITECTURA)
      ojo: armarOjo({ candidata }), // CÓDIGO: solo lo propio de esta ruta (puede ir vacío)
      porque: porque.porque, // IA si pasó la validación y no es igual a la plantilla; si no, plantilla del código
      porqueHoja: plantillaPorqueHoja({ candidata }), // CÓDIGO: "Por qué aparece" de la hoja para casa (sin notas)
      siguientePaso: plantillaSiguientePaso({ carrera }), // CÓDIGO: distinto por ruta; solo nombre y requisitos del catálogo
      preguntasParaCasa: plantillaPreguntasCasa(), // CÓDIGO (frases fijas)
      origen: { porque: porque.origen }, // 'ia' | 'plantilla': la pantalla rotula según esto
    };
  });
  return diferenciarSiSonIguales(armadas, catalogo);
}

const duracion = (n) => (n === 1 ? '1 año' : `${String(n).replace('.', ',')} años`);

/**
 * Si todas las tarjetas "para explorar" tendrían EXACTAMENTE el mismo porqué (la plantilla neutra), cada una suma dos datos reales de SU ruta:
 * el área y la duración del catálogo. Así se distinguen sin inventar nada. Solo textos de plantilla; nunca toca un porqué de la IA.
 * El de la hoja para casa se trata aparte, con la misma regla.
 */
function diferenciarSiSonIguales(rutas, catalogo) {
  if (rutas.length < 2 || !rutas.every((r) => r.origen.porque === 'plantilla' && r.evidencia.nivel === 'para explorar')) return rutas;
  const iguales = (campo) => new Set(rutas.map((r) => r[campo])).size === 1;
  const mismoPorque = iguales('porque');
  const mismaHoja = iguales('porqueHoja');
  if (!mismoPorque && !mismaHoja) return rutas;
  const dato = (id) => {
    const c = catalogo.porId.get(id);
    return `Es del área de ${c.area} y dura ${duracion(c.duracionAnios)}.`;
  };
  return rutas.map((r) => ({
    ...r,
    ...(mismoPorque ? { porque: `${r.porque} ${dato(r.id)}` } : {}),
    ...(mismaHoja ? { porqueHoja: `${r.porqueHoja} ${dato(r.id)}` } : {}),
  }));
}

/** Lista de diferencias entre los hechos de una Ruta y el catálogo. Vacía = idénticos. */
export function diferenciasConCatalogo(ruta, catalogo) {
  const carrera = catalogo.porId.get(ruta.id);
  if (!carrera) return [`El ID ${String(ruta.id).slice(0, 20)} no existe en el catálogo`];
  const esperado = hechosDeCarrera(carrera);
  const diferencias = [];
  for (const campo of Object.keys(esperado)) {
    if (JSON.stringify(ruta.catalogo?.[campo]) !== JSON.stringify(esperado[campo])) {
      diferencias.push(`${campo}: la ruta dice ${JSON.stringify(ruta.catalogo?.[campo])} y el catálogo ${JSON.stringify(esperado[campo])}`);
    }
  }
  for (const campo of Object.keys(ruta.catalogo ?? {})) {
    if (!(campo in esperado)) diferencias.push(`${campo}: campo que no existe en el catálogo`);
  }
  return diferencias;
}
