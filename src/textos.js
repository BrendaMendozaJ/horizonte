// Textos que se repiten en varias pantallas.
export const ROTULO_PRUEBA = 'Texto de prueba (sin IA)';
export const esSimulado = (modo) => modo === 'simulado';

export const ROTULO_REGLAS = 'Reglas de Horizonte (no es de la IA)';
/**
 * Rótulo de un texto de la ruta según quién lo escribió. `origen` lo pone el servidor: 'ia' si el texto del modelo pasó
 * la validación, 'plantilla' si el código lo cambió por una frase fija. `textoIA` es el rótulo cuando sí lo escribió la IA.
 */
export const rotuloTexto = (origen, modo, textoIA = 'Interpretación de la IA', textoReglas = ROTULO_REGLAS) =>
  origen === 'plantilla' ? textoReglas : esSimulado(modo) ? ROTULO_PRUEBA : textoIA;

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

// Botón que oculta o muestra el panel «Esto entendí» a la derecha del chat (solo en pantallas anchas). Texto nuevo: pendiente de revisión del equipo.
export const BOTON_OCULTAR_PANEL = 'Ocultar resumen';
export const BOTON_MOSTRAR_PANEL = 'Ver lo que entendí';

// «Explorar qué hay»: mirar el catálogo sin responder nada. TODOS estos textos son nuevos: pendientes de revisión por una persona del equipo.
export const BOTON_EXPLORAR_PORTADA = 'Prefiero mirar primero qué hay';
export const ENLACE_EXPLORAR = 'Mirar qué hay en el catálogo';
export const TITULO_EXPLORAR = 'Explorar qué hay';
export const TEXTO_EXPLORAR_AVISO = 'Estás mirando el catálogo de Horizonte. No sé nada de ti en esta vista. No hay un orden de mejor a peor.';
export const ETIQUETA_EXPLORAR_MIRANDO = 'Para explorar: la elegiste mirando, no por tus respuestas';
export const TEXTO_EXPLORAR_CARGANDO = 'Cargando el catálogo…';
export const TEXTO_EXPLORAR_ELIGE = 'Elige un área para ver sus rutas.';
export const TEXTO_EXPLORAR_VACIO = 'Por ahora, en el catálogo no hay rutas de ese tipo en esta área. Prueba con otro tipo o con «Todas».';
export const ROTULO_EXPLORAR_AREAS = 'Áreas del catálogo';
export const ROTULO_EXPLORAR_TIPO = 'Tipo de estudio';
export const FILTRO_TODAS = 'Todas';
export const BOTON_VOLVER_EXPLORAR = 'Volver';
export const cantidadDeRutas = (n) => (n === 1 ? '1 ruta' : `${n} rutas`);
export const tituloRutasDeArea = (area) => `Rutas del área ${area}`;

// Menos texto en pantalla (Tarea D). TODOS pendientes de revisión por una persona del equipo.
// La distinción «pregunta fija / escrito con IA» ya no va en cada burbuja: va en UNA línea del recuadro «Horizonte te orienta…».
export const AVISO_PREGUNTAS_FIJAS = 'Las preguntas son fijas; la IA solo ayuda a entenderte y a explicar.';
export const ROTULO_ESCRITO_CON_IA = 'Escrito con IA';
export const ROTULO_REGLAS_CORTO = 'Reglas de Horizonte'; // en las tarjetas de ruta (la IA se rotula aparte: «Interpretación de la IA»)
export const ETIQUETA_INFO_VOZ = 'Información sobre el uso de tu voz';

// Barra lateral (solo escritorio): «Explorar» y «tu lugar».
export const ETIQUETA_LADO_EXPLORAR = 'Explorar';
export const TEXTO_TU_LUGAR = 'tu lugar';

// Explorar qué hay: «Dónde mirar» (sitios de otras instituciones; no son de Horizonte).
export const ROTULO_DONDE_MIRAR = 'Dónde mirar';
export const TEXTO_DONDE_MIRAR = 'Para ver programas y universidades licenciadas de verdad, mira estos sitios de otras instituciones. Horizonte no los controla.';
export const TEXTO_SE_ABRE_FUERA = 'Se abre fuera de Horizonte';
export const ENLACES_DONDE_MIRAR = [
  { id: 'tuni', texto: 'TUNI.pe: programas y universidades licenciadas (Sunedu)', url: 'https://www.tuni.pe/' },
  { id: 'sunedu', texto: 'Consulta de universidades licenciadas (gob.pe/sunedu)', url: 'https://www.gob.pe/institucion/sunedu/pages/11262-consultar-si-una-universidad-esta-licenciada-por-la-sunedu' },
];


// «Dónde estudiar» (universidades licenciadas por la Sunedu). TODOS pendientes de revisión por una persona del equipo.
export const ROTULO_VISTAS = 'Vistas de Explorar';
export const VISTA_AREAS = 'Por áreas';
export const VISTA_ESTUDIAR = 'Dónde estudiar';
// Aviso fijo, con el texto que pidió el equipo.
export const AVISO_UNIVERSIDADES = 'Lista oficial de universidades licenciadas por la Sunedu al 25/08/2026. Puede haber cambiado: verifica en TUNI.pe antes de decidir. No incluye institutos técnicos.';
export const ETIQUETA_REGION = '¿Dónde quieres mirar?';
export const OPCION_ELEGIR_REGION = 'Elige una región';
export const TEXTO_ELIGE_REGION = 'Toca una región en el mapa o elígela en el menú.';
export const ROTULO_MAPA = 'Mapa del Perú por departamentos';
export const TEXTO_LEYENDA_MAPA = 'Color según cuántas universidades hay. El número está en el menú y en la lista.';
export const NIVELES_DEL_MAPA = ['Ninguna', '1 o 2', '3 o 4', '5 a 9', '10 o más'];
export const ROTULO_OCEANO = 'Océano Pacífico';
export const ROTULO_NORTE = '↑ N';
export const ROTULO_SIN_REGION = 'Sin región clara en la página';
export const TEXTO_SIN_REGION = 'En la página de la Sunedu estas universidades traen un departamento que no es uno de los 25. Las mostramos tal como vienen, sin corregirlas.';
export const TEXTO_REGION_VACIA = 'En esta lista no aparece ninguna universidad licenciada en esta región. Puedes mirar otra región o buscar en TUNI.pe.';
export const TEXTO_CARGANDO_UNIVERSIDADES = 'Cargando la lista de universidades…';
export const ENLACE_CARRERAS_TUNI = 'Ver qué carreras ofrece en TUNI.pe';
export const ROTULO_PROVINCIA = 'Provincia';
export const ROTULO_LICENCIADA = 'Licenciada desde';
export const cantidadDeUniversidades = (n) => (n === 1 ? '1 universidad' : `${n} universidades`);
export const tituloUniversidadesDe = (region) => `Universidades en ${region}`;
export const segunLaPagina = (departamento, provincia) => `La página dice: «${departamento}/${provincia}»`;
