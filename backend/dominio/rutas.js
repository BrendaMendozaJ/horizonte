// Arma las Rutas del contrato: los hechos y la evidencia los pone el CÓDIGO; los textos, quien presenta.
import { hechosDeCarrera } from './catalogo.js';

/**
 * @param candidatas  resultado de buscarCandidatas (aporta evidencia, presupuesto y preferencia)
 * @param presentadas [{id, porque, ojo, siguientePaso, preguntasParaCasa}] ya validadas
 */
export function armarRutas(catalogo, candidatas, presentadas) {
  return presentadas.map((p) => {
    const candidata = candidatas.find((c) => c.carrera.id === p.id);
    const carrera = catalogo.porId.get(p.id);
    if (!candidata || !carrera) throw new Error(`armarRutas: ${p.id} no es una candidata del catálogo`);
    return {
      id: carrera.id,
      catalogo: hechosDeCarrera(carrera), // CÓDIGO
      evidencia: structuredClone(candidata.evidencia), // CÓDIGO
      presupuesto: candidata.presupuesto, // CÓDIGO
      cumplePreferencia: candidata.cumplePreferencia, // CÓDIGO (se agrega al contrato; ver INFORME_NOCHE)
      porque: p.porque, // IA
      ojo: p.ojo, // IA
      siguientePaso: p.siguientePaso, // IA
      preguntasParaCasa: [...p.preguntasParaCasa], // IA
    };
  });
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
