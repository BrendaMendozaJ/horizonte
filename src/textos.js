// Textos que se repiten en varias pantallas.
export const ROTULO_PRUEBA = 'Texto de prueba (sin IA)';
export const esSimulado = (modo) => modo === 'simulado';
/** Rótulo de todo texto que en el producto escribirá la IA. En modo de prueba NUNCA dice que es de la IA. */
export const rotuloIA = (modo) => (esSimulado(modo) ? ROTULO_PRUEBA : 'Interpretación de la IA');
