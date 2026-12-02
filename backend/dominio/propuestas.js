// Propuestas de etiquetas para lo que el estudiante escribió con sus palabras y el catálogo no cubre
// ("editar videos" no es ninguna etiqueta; "medios" sí, y la tiene Ciencias de la Comunicación).
// Regla: es una PROPUESTA. Nunca se suma sola (eso pondría en su boca una palabra que no dijo; ver anclaje.js):
// la pantalla "Esto entendí" la muestra como botón y SOLO el estudiante decide sumarla. Sin su toque, nada cambia.
// La lista es fija y la decide el código, no el modelo. Módulo puro.
// Ojo: NO importar anclaje.js aquí. Arrastra catalogo.js (lee el CSV con Node) y rompe la pantalla en el navegador.
import { normalizarTexto } from './texto.js';

const palabrasDe = (t) => normalizarTexto(t ?? '').split(/[^a-z0-9]+/).filter(Boolean);
const igual = (a, b) => a === b || a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a;
/** ¿El texto dice esta palabra? (singular o plural: "video" / "videos"). */
const dice = (palabra, texto) => {
  const p = palabrasDe(palabra)[0];
  return !!p && palabrasDe(texto).some((w) => igual(p, w));
};

/**
 * [palabras que dijo, etiquetas del catálogo que se le proponen]. Solo parecidos razonables, revisables por el equipo.
 * ⚠️ PENDIENTE de revisión por una persona del equipo.
 */
export const PROPUESTAS_PENDIENTES_DE_REVISION = [
  [['video', 'vídeo', 'grabar', 'youtube', 'cine', 'película', 'fotografía', 'fotos', 'stream'], ['medios', 'contar historias']],
  [['tiktok', 'instagram', 'influencer'], ['redes sociales', 'medios']],
  [['videojuego', 'gamer', 'consola'], ['crear aplicaciones', 'tecnología']],
  [['música', 'cantar', 'guitarra', 'piano', 'instrumento', 'banda'], ['creatividad']],
  [['escribir', 'cuento', 'historia', 'novela', 'poesía'], ['contar historias']],
  [['celular', 'computadora', 'compu', 'internet'], ['tecnología']],
  [['animal', 'mascota', 'planta'], ['naturaleza']],
  [['fútbol', 'vóley', 'básquet', 'entrenar', 'gimnasio'], ['deporte']],
];
export const MAX_PROPUESTAS = 4;

/** Etiquetas que se le pueden proponer por UN texto libre (sin mirar lo que ya eligió). */
export function propuestasPara(textoLibre, etiquetasDelCatalogo) {
  const t = typeof textoLibre === 'string' ? textoLibre : '';
  const salida = [];
  for (const [palabras, etiquetas] of PROPUESTAS_PENDIENTES_DE_REVISION) {
    if (!palabras.some((p) => dice(p, t))) continue;
    for (const e of etiquetas) if (etiquetasDelCatalogo.includes(e) && !salida.includes(e)) salida.push(e);
  }
  return salida;
}

/**
 * Propuestas para la pantalla "Esto entendí": [{ etiqueta, desde }] (desde = lo que escribió, para decirle por qué).
 * No repite etiquetas, no propone las que ya eligió y no pasa de MAX_PROPUESTAS.
 */
export function proponerEtiquetas(perfil, etiquetasDelCatalogo) {
  const elegidas = new Set(perfil?.intereses ?? []);
  const salida = [];
  for (const libre of perfil?.interesesLibres ?? []) {
    for (const etiqueta of propuestasPara(libre, etiquetasDelCatalogo)) {
      if (elegidas.has(etiqueta) || salida.some((p) => p.etiqueta === etiqueta)) continue;
      salida.push({ etiqueta, desde: libre });
    }
  }
  return salida.slice(0, MAX_PROPUESTAS);
}
