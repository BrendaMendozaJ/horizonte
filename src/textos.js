// Textos que se repiten en varias pantallas.
export const ROTULO_PRUEBA = 'Texto de prueba (sin IA)';
export const esSimulado = (modo) => modo === 'simulado';

export const ROTULO_SALUDO = 'Saludo fijo de Horizonte (no es de la IA)';
export const ROTULO_REGLAS = 'Reglas de Horizonte (no es de la IA)';
/**
 * Rótulo de un texto de la ruta según quién lo escribió. `origen` lo pone el servidor: 'ia' si el texto del modelo pasó
 * la validación, 'plantilla' si el código lo cambió por una frase fija. `textoIA` es el rótulo cuando sí lo escribió la IA.
 */
export const rotuloTexto = (origen, modo, textoIA = 'Interpretación de la IA') =>
  origen === 'plantilla' ? ROTULO_REGLAS : esSimulado(modo) ? ROTULO_PRUEBA : textoIA;

// Textos fijos del equipo (no los escribe la IA). Escritos el 2 de dic de 2026 por Claude; PENDIENTES de revisión humana.
/** "Qué te falta averiguar": no se inventan respuestas, solo se dice qué preguntar (ESPEC). */
export const PARA_AVERIGUAR = [
  '¿Hay una institución que la ofrezca donde yo pueda estudiar?',
  '¿Cuándo y cómo es la admisión?',
  '¿Qué otros gastos hay además de la pensión?',
  '¿Hay becas a las que pueda postular? (Búscalas siempre en fuentes oficiales.)',
  '¿Cuál es el horario?',
];
export const PREGUNTAS_CASA = [
  '¿Qué les parece cada ruta y qué les preocupa?',
  '¿Cómo podríamos organizar el costo de estudiar (la pensión y los otros gastos)?',
  '¿Qué apoyo necesito de ustedes para averiguar lo que falta?',
];
export const PREGUNTAS_PROFESIONAL = [
  '¿Cómo es un día normal estudiando o trabajando en esto?',
  '¿Qué fue lo más difícil al empezar y qué harías distinto?',
  '¿Qué cursos o habilidades me conviene ir fortaleciendo desde ahora?',
];
