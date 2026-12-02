// Las tarjetas de actividades de «Esto entendí». Los datos (textos y etiquetas del catálogo que agrega cada una) viven en data/tarjetas.json
// para que una persona del equipo los pueda revisar sin tocar código. ⚠️ Pendiente de revisión (ver el campo "estado" del archivo).
import datos from '../data/tarjetas.json';

/** [{ id, texto, etiquetas: [etiqueta del catálogo, …] }] */
export const TARJETAS = datos.tarjetas;
export const ESTADO_DE_LAS_TARJETAS = datos.estado;
