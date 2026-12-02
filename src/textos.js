// Textos que se repiten en varias pantallas.
export const ROTULO_PRUEBA = 'Texto de prueba (sin IA)';
export const esSimulado = (modo) => modo === 'simulado';

export const ROTULO_SALUDO = 'Pregunta fija de Horizonte (no es de la IA)'; // el saludo y todas las preguntas del banco fijo
export const ROTULO_REGLAS = 'Reglas de Horizonte (no es de la IA)';
/**
 * Rótulo de un texto de la ruta según quién lo escribió. `origen` lo pone el servidor: 'ia' si el texto del modelo pasó
 * la validación, 'plantilla' si el código lo cambió por una frase fija. `textoIA` es el rótulo cuando sí lo escribió la IA.
 */
export const rotuloTexto = (origen, modo, textoIA = 'Interpretación de la IA') =>
  origen === 'plantilla' ? ROTULO_REGLAS : esSimulado(modo) ? ROTULO_PRUEBA : textoIA;

// Texto FIJO ante señales de riesgo (angustia fuerte, ideas de morir o hacerse daño, violencia). No lo escribe la IA ni el servidor:
// el servidor solo manda la señal { tipo: 'riesgo' } y la pantalla muestra esto. Lo entregó el equipo tal cual.
// NO está marcado como revisado: falta que una persona del equipo lo revise. ⚠️ El número y la opción de la línea 113 no están confirmados del todo:
// fuentes oficiales dicen que es gratuita y de 24 horas, pero una guía describe salud mental como subopción de otra opción. Verificar antes de publicar.
export const ROTULO_REGLA_FIJA = 'Regla fija de Horizonte (no es de la IA)';
export const TEXTO_AYUDA_RIESGO =
  'Lo que acabas de contar es importante y no tienes que pasarlo a solas. Horizonte solo orienta sobre estudios y no puede darte la ayuda que necesitas. Habla hoy con una persona adulta de confianza, como alguien de tu familia, tu tutor o un docente. También puedes llamar gratis al 113 y elegir la opción 5, de salud mental del Minsa. Si corres peligro ahora, busca a un adulto que esté cerca y pidan atención de emergencia.';

// "Esto entendí" con el perfil vacío o casi vacío. ⚠️ Textos PENDIENTES de revisión por una persona del equipo.
export const TEXTO_CONFIRMAR_VACIO = 'Está bien no saber todavía. Toca lo que te suene interesante, aunque sea poco. Si prefieres no elegir nada, igual puedo mostrarte ideas para explorar.';
export const BOTON_RUTAS = 'Sí, es correcto: ver mis rutas';
export const BOTON_IDEAS = 'Ver ideas para explorar';

// Texto FIJO sobre las rutas cuando el perfil está vacío (sin intereses, notas ni fortalezas). ⚠️ PENDIENTE de revisión por una persona del equipo.
export const TEXTO_SIN_DATOS = 'Como todavía sé poco de ti, te muestro tres ideas muy distintas entre sí para que veas la variedad. No son recomendaciones.';

// Texto FIJO sobre las rutas cuando no hubo ninguna coincidencia de interés (el servidor solo manda la señal `sinCoincidencias`).
// ⚠️ PROPUESTA de Claude, PENDIENTE de revisión por una persona del equipo (NO está marcada como revisada).
// Texto FIJO mientras se arman las rutas (la IA tiene hasta ~11 s para explicar; si no llega, salen con las reglas de Horizonte). ⚠️ PENDIENTE de revisión por el equipo.
export const TEXTO_ESPERA_RUTAS = 'Estamos armando tus rutas con los datos del catálogo. Puede tardar unos segundos: no cierres esta página.';
export const TEXTO_SIN_COINCIDENCIAS = 'Está bien no saber todavía. Estas ideas salen de lo que sí me contaste, por ejemplo tus notas. Son para explorar, no para decidir.';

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

// Pensión mínima 0 en el catálogo. El CSV no dice que sea oferta pública ni gratuita: no se afirma.
// Texto de Claude, PENDIENTE de revisión por una persona del equipo.
export const TEXTO_PENSION_CERO = 'Desde S/ 0 al mes en el catálogo. No significa que estudiar sea gratis (hay otros gastos, como admisión, materiales y traslado) ni que el ingreso esté asegurado.';

// Aviso junto al micrófono. El audio lo procesa Sol (servicio externo); Horizonte no lo guarda. PENDIENTE de revisión del equipo.
export const AVISO_VOZ = 'Tu voz se convierte en texto con un servicio externo (Sol) y Horizonte no la guarda. Revisa el texto antes de enviarlo. No digas tu nombre ni datos personales. Si prefieres, escribe.';

// Etiqueta de las rutas que coinciden con lo que la persona dijo (tienen al menos un interés en común). Texto nuevo: pendiente de revisión por una persona del equipo.
export const ETIQUETA_ENCAJA = 'Encaja con lo que dijiste';
