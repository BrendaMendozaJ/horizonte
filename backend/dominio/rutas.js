// Arma las Rutas del contrato: los hechos y la evidencia los pone el CÓDIGO; los textos, quien presenta.
import { hechosDeCarrera } from './catalogo.js';
import { armarOjo, elegirTextos } from './explicaciones.js';

/**
 * @param candidatas  resultado de buscarCandidatas (aporta evidencia, presupuesto y preferencia)
 * @param presentadas [{id, porque, siguientePaso, preguntasParaCasa}] lo que propuso el modelo (NO confiable todavía)
 * @param perfil      perfil confirmado (para el "Ojo" y para validar lo que propuso el modelo)
 * @param alReemplazar  se llama { id, campo, codigos } cada vez que un texto del modelo se cambió por la plantilla
 */
export function armarRutas(catalogo, candidatas, presentadas, perfil, { alReemplazar = () => {} } = {}) {
  if (!perfil) throw new Error('armarRutas: falta el perfil');
  return presentadas.map((p) => {
    const candidata = candidatas.find((c) => c.carrera.id === p.id);
    const carrera = catalogo.porId.get(p.id);
    if (!candidata || !carrera) throw new Error(`armarRutas: ${p.id} no es una candidata del catálogo`);
    const textos = elegirTextos({ candidata, perfil, presentada: p });
    for (const m of textos.motivos) alReemplazar({ id: carrera.id, ...m });
    return {
      id: carrera.id,
      catalogo: hechosDeCarrera(carrera), // CÓDIGO
      evidencia: structuredClone(candidata.evidencia), // CÓDIGO
      presupuesto: candidata.presupuesto, // CÓDIGO
      cumplePreferencia: candidata.cumplePreferencia, // CÓDIGO (contrato aprobado: ver ARQUITECTURA)
      ojo: armarOjo({ candidata, perfil }), // CÓDIGO: plantillas fijas + catálogo + perfil (el modelo ya no lo escribe)
      porque: textos.porque, // IA si pasó la validación; si no, plantilla del código
      siguientePaso: textos.siguientePaso, // ídem
      preguntasParaCasa: textos.preguntasParaCasa, // ídem
      origen: textos.origen, // { porque, siguientePaso, preguntasParaCasa }: 'ia' | 'plantilla' (la pantalla rotula según esto)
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
