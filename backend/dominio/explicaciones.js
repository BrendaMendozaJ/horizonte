// Textos que acompañan a cada ruta. Regla de fondo: el modelo NO es fuente de datos.
//
//  - "Ojo" de cada tarjeta, "Antes de elegir, averigua", siguiente paso y preguntas para casa: los arma el CÓDIGO con
//    el catálogo, el perfil y frases fijas. El modelo no los escribe.
//  - "Por qué explorarla": lo puede proponer el modelo, pero solo se muestra (como "Interpretación de la IA") si pasa la
//    validación de aquí y NO es igual a la plantilla. Si falla, se usa la plantilla del código SIN otra llamada al modelo.
//
// La validación es de "lista cerrada": cada palabra debe venir de la ficha de ESA carrera, de lo que dijo el estudiante o de una
// lista corta de palabras neutras. Falla hacia lo seguro (plantilla). Lo que NO puede detectar está en docs/ARQUITECTURA.md.
import { detectarDatosPersonales } from './privacidad.js';
import { motivoDeTextoNoMostrable } from './textoVisible.js';
import { tipoPreferido } from './coincidencias.js';
import { etiquetasAncladas } from './anclaje.js';
import { esRespuestaVacia } from './respuestaVacia.js';
import { CURSOS } from './catalogo.js';
import { normalizarTexto } from './texto.js';

export const LIMITES_TEXTO = { porque: 400, frasesMaximo: 3 };

// ---------------------------------------------------------------------------------------------------------------
// Plantillas fijas (las usa el modelo simulado y el código cuando el texto de la IA no pasa la validación)
// ---------------------------------------------------------------------------------------------------------------
const lista = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`);

// Cómo se dice cada interés dentro de una frase: con su artículo y si pide verbo en plural ("te interesan las redes sociales",
// "te interesa dibujar"). Los verbos en infinitivo (dibujar, cocinar…) van sin artículo. Una prueba exige que las 49 etiquetas estén aquí.
const SIN = (p = false) => ({ articulo: '', plural: p });
export const INTERESES_CON_ARTICULO = {
  alimentación: { articulo: 'la', plural: false },
  analizar: SIN(),
  'armar cosas': SIN(),
  'atender personas': SIN(),
  autos: { articulo: 'los', plural: true },
  'ayudar a personas': SIN(),
  circuitos: { articulo: 'los', plural: true },
  cocinar: SIN(),
  comunidad: { articulo: 'la', plural: false },
  construcción: { articulo: 'la', plural: false },
  'contar historias': SIN(),
  'crear aplicaciones': SIN(),
  creatividad: { articulo: 'la', plural: false },
  datos: { articulo: 'los', plural: true },
  debatir: SIN(),
  deporte: { articulo: 'el', plural: false },
  dibujar: SIN(),
  diseño: { articulo: 'el', plural: false },
  emprender: SIN(),
  enseñar: SIN(),
  escuchar: SIN(),
  idiomas: { articulo: 'los', plural: true },
  instalaciones: { articulo: 'las', plural: true },
  investigar: SIN(),
  justicia: { articulo: 'la', plural: false },
  leer: SIN(),
  liderar: SIN(),
  máquinas: { articulo: 'las', plural: true },
  'medio ambiente': { articulo: 'el', plural: false },
  medios: { articulo: 'los', plural: true },
  'mejorar procesos': SIN(),
  naturaleza: { articulo: 'la', plural: false },
  negocios: { articulo: 'los', plural: true },
  números: { articulo: 'los', plural: true },
  orden: { articulo: 'el', plural: false },
  organizar: SIN(),
  programar: SIN(),
  redes: { articulo: 'las', plural: true },
  'redes sociales': { articulo: 'las', plural: true },
  'reparar equipos': SIN(),
  'resolver problemas': SIN(),
  robótica: { articulo: 'la', plural: false },
  salud: { articulo: 'la', plural: false },
  'seguridad digital': { articulo: 'la', plural: false },
  sociedad: { articulo: 'la', plural: false },
  tecnología: { articulo: 'la', plural: false },
  'trabajo de campo': { articulo: 'el', plural: false },
  'trabajo manual de precisión': { articulo: 'el', plural: false },
  viajar: SIN(),
};

/** "dibujar y el diseño" + si el verbo va en plural. Una sola etiqueta en singular → "interesa"; varias, o una plural → "interesan". */
export function frasearIntereses(etiquetas) {
  const partes = etiquetas.map((e) => {
    const { articulo = '' } = INTERESES_CON_ARTICULO[e] ?? {};
    return articulo ? `${articulo} ${e}` : e;
  });
  const plural = etiquetas.length > 1 || (etiquetas.length === 1 && Boolean(INTERESES_CON_ARTICULO[etiquetas[0]]?.plural));
  return { texto: lista(partes), plural, varios: etiquetas.length > 1 };
}

/**
 * "Por qué aparece" armado solo con reglas y coincidencias reales. Cada frase se entiende sola (no remite a otras tarjetas).
 * El catálogo solo dice que una carrera SE RELACIONA con cursos e intereses: nunca que "usa" o "incluye" un curso.
 */
export function plantillaPorque({ candidata }) {
  const { interesesCoinciden, cursosRelacionados, nivel } = candidata.evidencia;
  if (nivel === 'con evidencia') {
    const { texto, plural, varios } = frasearIntereses(interesesCoinciden);
    return `Aparece porque dijiste que te ${plural ? 'interesan' : 'interesa'} ${texto}, ${varios ? 'temas' : 'un tema'} que el catálogo relaciona con esta ruta.`;
  }
  // Perfil vacío: no hay nada dicho. Solo se nombra el área real de la carrera (ver elegirVariedad en coincidencias.js).
  if (candidata.motivoExplorar === 'variedad') return `Es una idea para que veas cómo es el área de ${candidata.carrera.area}.`;
  if (candidata.motivoExplorar === 'cursos') {
    const fuertes = cursosRelacionados.filter((x) => x.nota === 'AD' || x.nota === 'A').slice(0, 2);
    const [primero, segundo] = fuertes.map((x) => `${x.curso}, un curso en el que tienes ${x.nota}`);
    return `Todavía sabemos poco de lo que te interesa. Aparece porque se relaciona con ${primero}.${segundo ? ` También se relaciona con ${segundo}.` : ''}`;
  }
  if (candidata.motivoExplorar === 'area') {
    return `Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar porque es del área de ${candidata.carrera.area}, un área relacionada con lo que dijiste.`;
  }
  return 'Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar.';
}

/** El mismo "por qué" para la hoja para casa: en primera persona, como "Lo que conté", y SIN las notas del estudiante. */
export function plantillaPorqueHoja({ candidata }) {
  const { interesesCoinciden, nivel } = candidata.evidencia;
  if (nivel === 'con evidencia') {
    const { texto, plural, varios } = frasearIntereses(interesesCoinciden);
    return `Me ${plural ? 'interesan' : 'interesa'} ${texto}. El catálogo relaciona ${varios ? 'esos temas' : 'ese tema'} con esta ruta.`;
  }
  if (candidata.motivoExplorar === 'variedad') return `Es una idea para ver cómo es el área de ${candidata.carrera.area}.`;
  if (candidata.motivoExplorar === 'area') {
    return `Todavía se sabe poco de lo que me interesa. Es una idea para explorar: es del área de ${candidata.carrera.area}, un área relacionada con lo que conté.`;
  }
  return 'Todavía se sabe poco de lo que me interesa. Es una idea para explorar.';
}

export { SALUDO_INICIAL } from './banco.js'; // el saludo inicial es la 1.ª pregunta del banco fijo (ver banco.js)

/**
 * Siguiente paso de UNA ruta. Distinto por ruta porque usa solo campos del catálogo (el nombre y los requisitos): nada inventado,
 * sin cifras, sueldos, becas ni promesas. Sin carrera (no debería pasar) cae a la frase general.
 */
export const plantillaSiguientePaso = ({ carrera } = {}) =>
  carrera?.requisitos?.length
    ? `Averigua qué piden para entrar a ${carrera.nombre}: ${carrera.requisitos.join('; ')}. Anótalo para conversarlo en casa.`
    : 'Esta semana, pregúntale a un docente o a un familiar qué saben de esta ruta y anota tus dudas.';

export const plantillaPreguntasCasa = () => [
  '¿Qué piensan de que explore esta ruta?',
  '¿Conocen a alguien que estudie o trabaje en algo parecido?',
  '¿Qué les preocuparía de esta ruta?',
];

// ---------------------------------------------------------------------------------------------------------------
// Avisos: todo sale del código
// ---------------------------------------------------------------------------------------------------------------
/**
 * "Ojo" de UNA tarjeta: solo lo propio de esa ruta que no se ve en otro bloque de la tarjeta (notas C).
 * El presupuesto, "para explorar" y "no es el tipo que preferías" ya tienen su propio lugar en la tarjeta.
 * @returns {string[]} puede quedar vacío (entonces la tarjeta no muestra "Ojo").
 */
export function armarOjo({ candidata }) {
  return candidata.evidencia.cursosRelacionados
    .filter((x) => x.nota === 'C')
    .map((x) => `Tu nota en ${x.curso} es C. No significa que no puedas explorar esta ruta, pero conviene tenerlo presente.`);
}

/**
 * "Antes de elegir, averigua": lo que vale para TODAS las rutas, una sola vez. La preferencia y la preocupación se
 * citan como lo que DIJO el estudiante, nunca como un hecho.
 */
// La preferencia habla de durar poco ("carrera corta", "trabajar pronto"): la duración SÍ está en el catálogo.
const PIDE_DURACION = /\b(cort[ao]s?|pronto|rápid[ao]|rapid[ao]|poco tiempo|menos años)\b/i;
const anios = (n) => (n === 1 ? '1 año' : `${String(n).replace('.', ',')} años`);

/** Si la preferencia pide algo corto, remite a la duración de cada tarjeta (dato del CSV). No cambia qué rutas salen. */
function avisoDuracion(preferencia, duraciones) {
  const ds = duraciones.filter((d) => Number.isFinite(d));
  if (ds.length === 0) return `Dijiste que preferías «${preferencia}». La duración de cada ruta está en su tarjeta.`;
  const min = Math.min(...ds);
  const max = Math.max(...ds);
  const rango = min === max ? `todas duran ${anios(min)}` : `duran entre ${anios(min).replace(/ años?$/, '')} y ${anios(max)}`;
  return `Dijiste que preferías «${preferencia}». La duración de cada ruta está en su tarjeta: las que ves ${rango}.`;
}

/** @param {number[]} [duraciones] años de las rutas mostradas, del catálogo (para el aviso de "carrera corta"). */
export function avisosAntesDeElegir(perfil, etiquetasDelCatalogo = [], duraciones = []) {
  const avisos = [];
  // Si dijo "no sé" / "todavía no sabe" no hay preferencia que mostrar (aunque el perfil llegue así de un cliente viejo).
  if (!esRespuestaVacia(perfil.preferencia)) {
    const tipo = tipoPreferido(perfil.preferencia);
    avisos.push(
      tipo
        ? `Dijiste que preferías ${tipo === 'Programa técnico' ? 'un programa técnico' : 'una universidad'}. Si una ruta es de otro tipo, te lo avisamos en su tarjeta.`
        : PIDE_DURACION.test(perfil.preferencia)
          ? avisoDuracion(perfil.preferencia, duraciones)
          : `Dijiste que preferías «${perfil.preferencia}». Horizonte no tiene datos para saber qué rutas cumplen eso: pregúntalo en cada institución.`,
    );
  }
  if (!esRespuestaVacia(perfil.preocupacion)) {
    // Frase NEUTRA que sirve con cualquier preocupación: no afirma si es verdad ni da consejos. ⚠️ PENDIENTE de revisión por una persona del equipo.
    avisos.push(
      `Dijiste que te preocupa: «${perfil.preocupacion}». Es válido sentirlo. Horizonte no puede resolverlo por ti, pero la hoja para casa te ayuda a conversarlo con tu familia.`,
    );
  }
  // Intereses que escribió con sus palabras y el catálogo NO cubre (no coinciden con ninguna etiqueta ni con un sinónimo de la lista fija):
  // una sola línea fija, con sus palabras tal cual. Lo que sí tiene etiqueta no entra: ya se usa para buscar rutas.
  const sinCobertura = [];
  for (const x of perfil.interesesLibres ?? []) {
    const t = typeof x === 'string' ? x.trim() : '';
    if (!t || esRespuestaVacia(t) || etiquetasAncladas(t, etiquetasDelCatalogo).length > 0) continue;
    if (!sinCobertura.some((y) => normalizarTexto(y) === normalizarTexto(t))) sinCobertura.push(t);
  }
  if (sinCobertura.length) avisos.push(`Dijiste que te interesan «${sinCobertura.join(', ')}». Horizonte todavía no tiene rutas ligadas a eso en su catálogo: pregunta en cada institución.`);
  avisos.push('El costo y los requisitos del catálogo son referenciales (no son una tarifa oficial): confírmalos en cada institución.');
  avisos.push(
    'Horizonte no sabe si hay becas, ni conoce los horarios, las modalidades (presencial o a distancia) ni las sedes. Tampoco sabe cuánta demanda de trabajo hay: las salidas laborales son posibles caminos, no una promesa.',
  );
  return avisos;
}

// ---------------------------------------------------------------------------------------------------------------
// Validación de los textos que propone el modelo
// ---------------------------------------------------------------------------------------------------------------
const palabrasDe = (t) => normalizarTexto(t).match(/[a-z]+/g) ?? [];

/** "intereses" e "interes" se reconocen como la misma palabra; las de 2 letras o menos (de, la, y, a…) son libres. */
function formas(w) {
  const f = new Set([w]);
  if (w.length > 4 && w.endsWith('s')) f.add(w.slice(0, -1));
  if (w.length > 5 && w.endsWith('es')) f.add(w.slice(0, -2));
  return f;
}

// Palabras neutras: conectores y verbos simples que no afirman datos. Se amplían mirando los textos reales de la IA (R5),
// nunca con palabras de las categorías prohibidas de abajo.
const PALABRAS_NEUTRAS = `que con por para una uno unos unas los las del como pero sino sus tus mis nos les esto esta estas estos eso esa esas esos ese este
  ante sin sobre entre desde hasta cuando donde cual cuales quien quienes porque son fue era soy eres tiene tienes tengo tienen puedo puedes pueden puede
  podria podrias tambien ademas cada todo toda todos todas algo alguien algun alguna algunos algunas nada aun solo ahora antes despues
  luego asi bien tema temas vez casa mismo misma mismos mismas segun hacia tras tres dos ver ser va vas vamos parte forma parecido parecida justo
  dijiste mencionaste contaste comentaste cuentas cuentan interesa interesan interes intereses gusta gustan encanta encantan relaciona relacionan
  relacionada relacionado relacion ruta rutas carrera carreras programa programas opcion opciones aparece aparecen catalogo nota notas curso cursos idea
  explorar explorarla conecta conectan coincide coinciden coincidencia area areas tipo perfil todavia sabemos poco fortaleza fortalezas dan ejemplo
  campo gustos habilidad habilidades
  pertenece pertenecen vincula vinculan vinculada vinculado vinculadas vinculados asocia asocian asociada asociado ubica ubican
  atrae atraen materia materias demas`.split(/\s+/).filter(Boolean);
// Última línea: sinónimos de "se relaciona" / "es del área" / "curso" que gpt-oss-120b usó en la evaluación real del 2 dic (eval completa x2):
// eran el 100 % de los rechazos por palabra fuera de la ficha y ninguno afirmaba un dato. NO se agregó "obtuviste": «Matemática, donde
// obtuviste AD» escapa al control de notas (solo se revisa «Curso (NOTA)» y «un curso en el que tienes NOTA»).

// Categorías que el código vigila SIEMPRE, aunque el estudiante haya escrito la misma palabra (reglas 2 y 4 de CLAUDE.md).
const NO_SABEMOS =
  /\b(becas?|becari[oa]s?|sueldos?|salarios?|ganar|ganas|gana|ganan|ingresos?|remunerac\w*|empleabilidad|emplead\w*|empleos?|demanda|mercado|oportunidades|contrat\w*|modalidad(es)?|virtual(es)?|semipresencial\w*|a distancia|remot[oa]s?|horarios?|turnos?|sedes?|campus|freelance|linkedin|practicas|pasantias?|garantiz\w*|asegur\w*|fechas?|vacantes?|ranking|afinidad|compatib\w*|puntaje|puntos|porcentaje)\b|https?|www\.|@/;
const EMPLEO = /\b(salidas?|trabaj\w*|laboral\w*)\b/; // las salidas laborales las pone el catálogo, no el modelo
const COMPARA = /\b(mas|menos|mejor(es)?|peor(es)?|mayor(es)?|menor(es)?|superior(es)?|inferior(es)?|ideal(es)?|perfect[oa]s?|unic[oa]s?)\b/;
const CALIFICA =
  /\b(excelent\w*|sobresalient\w*|destacad\w*|brillant\w*|notable\w*|extraordinari\w*|magnific\w*|fantastic\w*|talentos\w*|geni[oa]\w*|buenas? notas|buenos? resultados|malas? notas|alto rendimiento|bajo rendimiento|debil\w*|fuerte|fuertes)\b/;
// El catálogo solo dice que una carrera SE RELACIONA con cursos e intereses. No dice qué "usa", "incluye" ni qué se "aprende".
const AFIRMA_CONTENIDO = /\b(usa|usan|utiliza\w*|emplea\w*|incluye|incluyen|ensena\w*|aprend\w*|estudiaras|llevaras|vas\s+a\s+(?:ver|estudiar|llevar|hacer))\b/;
// Cada porqué debe entenderse solo: no puede depender de otra tarjeta ("como la anterior", "igual que otras rutas").
const DEPENDE_DE_OTRA = /\b(otras?|otros?|anterior(?:es)?|siguiente|primera|segunda|tercera|igual\s+que|al\s+igual|lo\s+mismo|la\s+misma\s+que|como\s+la)\b/;
const DECIDE = /\b(deberias|debes|debe|tienes que|te conviene|te recomiendo|recomiend\w*|elige|escoge|lo mejor|la mejor)\b/;
const VERBOS_DE_INTERES = /\b(interesa|interesan|interes|intereses|gusta|gustan|apasiona|apasionan|atrae|atraen)\b/;

/** Palabras que vienen de la ficha de ESA carrera y de lo que dijo el estudiante (no de las listas neutras). */
function palabrasDeDatos({ candidata, perfil }) {
  const c = candidata.carrera;
  return palabrasDe(
    [c.nombre, c.area, c.tipo, ...c.cursos, ...c.intereses, ...perfil.intereses, ...perfil.interesesLibres, ...perfil.fortalezas, ...Object.keys(perfil.notas ?? {}), perfil.preferencia ?? ''].join(' '),
  );
  // La preocupación NO entra: la cita el código en "Antes de elegir, averigua", no el modelo.
}

/**
 * Vocabulario permitido. Las palabras neutras y las de la ficha/estudiante se reconocen en singular y plural; las de la ficha o del
 * estudiante, además, por su raíz de 5 letras si miden 6 o más ("dibujo" ≈ "dibujar", "diseñar" ≈ "diseño").
 */
function construirVocabulario(ctx) {
  const datos = palabrasDeDatos(ctx);
  const exactas = new Set();
  for (const w of [...PALABRAS_NEUTRAS, ...datos]) for (const f of formas(w)) exactas.add(f);
  const raices = new Set(datos.filter((w) => w.length >= 6).map((w) => w.slice(0, 5)));
  return { exactas, raices };
}

const estaPermitida = (w, { exactas, raices }) => w.length <= 2 || [...formas(w)].some((f) => exactas.has(f)) || (w.length >= 6 && raices.has(w.slice(0, 5)));

/** La nota que el texto asocia a un curso ("Arte y Cultura (AD)") debe ser la que dijo el estudiante. */
function notasDistintas(normal, perfil) {
  const distintas = [];
  for (const curso of CURSOS) {
    const nombre = normalizarTexto(curso);
    let desde = 0;
    for (;;) {
      const i = normal.indexOf(nombre, desde);
      if (i < 0) break;
      desde = i + nombre.length;
      const m = /^(?:[\s(:,-]{0,4}|,?\s*(?:un\s+)?curso\s+en\s+el\s+que\s+tienes\s+)(ad|a|b|c)\b/.exec(normal.slice(desde));
      if (m && (perfil.notas?.[curso] ?? '').toLowerCase() !== m[1]) distintas.push(curso);
    }
  }
  return distintas;
}

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const contiene = (normal, frase) => new RegExp(`(^|[^a-z])${escapar(frase)}($|[^a-z])`).test(normal);

/** Una fortaleza ("creatividad") no puede presentarse como algo que le interesa, salvo que también lo dijo como interés. */
function fortalezaComoInteres(normal, perfil) {
  const intereses = new Set([...perfil.intereses, ...perfil.interesesLibres].map(normalizarTexto));
  const soloFortalezas = perfil.fortalezas.map(normalizarTexto).filter((f) => f && !intereses.has(f));
  if (!soloFortalezas.length) return false;
  return normal.split(/[.,;!?¿\n]+/).some((frase) => VERBOS_DE_INTERES.test(frase) && soloFortalezas.some((f) => contiene(frase, f)));
}

/** El texto debe nombrar algo concreto: un interés que sí coincide (con evidencia) o la carrera, su área o un dato de su ficha (para explorar). */
function nombraAlgoConcreto(normal, candidata) {
  const { interesesCoinciden, nivel } = candidata.evidencia;
  const c = candidata.carrera;
  const concretos = nivel === 'con evidencia' ? interesesCoinciden : [c.nombre, c.area, ...c.cursos, ...c.intereses];
  return concretos.some((x) => contiene(normal, normalizarTexto(x)));
}

/** Los ejemplos de FORMA que lleva el prompt. Si el modelo los copia tal cual, no es un texto propio. */
export const EJEMPLOS_DE_FORMA = [
  'Te interesan el deporte y la salud. Esta carrera es del área de Salud y se relaciona con Ciencia y Tecnología, un curso en el que tienes AD.',
  'Mencionaste cocinar. En el catálogo, esta ruta se relaciona con la gastronomía y con Educación para el Trabajo.',
  'Dijiste que te gusta escribir. Periodismo se relaciona con Comunicación, un curso en el que tienes A.',
];

/** "dijiste que te interesa(n) X y esta ruta se relaciona con eso": el esqueleto que el modelo copió en las 3 tarjetas del segundo P03. */
const FRASE_MODELO = /^dijiste que te interesan? [a-z ]{1,80}y esta ruta se relaciona con eso$/;

/** Para comparar con la plantilla sin que cambien las tildes, mayúsculas ni espacios. */
const huella = (t) => palabrasDe(t).join(' ');

/** @returns {{ ok: boolean, motivos: string[] }}  motivos = códigos estables, nunca el texto evaluado. */
export function validarPorque(texto, ctx) {
  const { candidata, perfil } = ctx;
  const motivos = [];
  const marca = (m) => {
    if (!motivos.includes(m)) motivos.push(m);
  };
  if (typeof texto !== 'string' || !texto.trim()) return { ok: false, motivos: ['vacio'] };
  const t = texto.trim();
  if (t.length > LIMITES_TEXTO.porque || t.split(/[.!?]+/).filter((x) => x.trim()).length > LIMITES_TEXTO.frasesMaximo) marca('largo');
  if (motivoDeTextoNoMostrable(t) && !['vacio', 'no_es_texto'].includes(motivoDeTextoNoMostrable(t))) marca('marca_de_herramienta'); // marcas, etiquetas, llaves o JSON
  if (detectarDatosPersonales(t).length) marca('datos_personales');
  if (/\d/.test(t) || /%/.test(t)) marca('cifras');

  const normal = normalizarTexto(t);
  if (NO_SABEMOS.test(normal)) marca('afirma_lo_que_no_sabemos');
  // Una etiqueta del catálogo o un curso puede contener la palabra ("trabajo de campo", "Educación para el Trabajo"):
  // nombrarlos no cuenta como hablar de empleo.
  const sinEtiquetas = [...candidata.carrera.intereses, ...perfil.intereses, ...CURSOS].reduce((t, e) => t.split(normalizarTexto(e)).join(' '), normal);
  if (EMPLEO.test(sinEtiquetas)) marca('habla_de_empleo');
  if (COMPARA.test(normal)) marca('compara');
  if (CALIFICA.test(normal)) marca('califica');
  if (DECIDE.test(normal)) marca('decide_por_el');
  if (AFIRMA_CONTENIDO.test(sinEtiquetas)) marca('afirma_contenido'); // "enseñar" puede ser un interés (etiqueta): nombrarlo no afirma contenido
  if (DEPENDE_DE_OTRA.test(normal)) marca('depende_de_otra_tarjeta');
  if (notasDistintas(normal, perfil).length) marca('nota_distinta');
  if (fortalezaComoInteres(normal, perfil)) marca('fortaleza_como_interes');

  const vocabulario = construirVocabulario(ctx);
  if (palabrasDe(t).some((w) => !estaPermitida(w, vocabulario))) marca('palabra_fuera_de_la_ficha');
  if (!nombraAlgoConcreto(normal, candidata)) marca('sin_dato_concreto');
  return { ok: motivos.length === 0, motivos };
}

/**
 * Elige el "por qué" de una ruta. Nunca hace otra llamada al modelo.
 * origen 'ia'        → lo escribió el modelo y pasó la validación.
 * origen 'plantilla' → lo escribió el código: porque el texto del modelo falló, o porque el modelo devolvió EXACTAMENTE la plantilla
 *                      (entonces no se puede afirmar que lo pensó él, y no se rotula como IA).
 * `codigos` son códigos de motivo (nunca el texto).
 */
export function elegirPorque({ candidata, perfil, presentada }) {
  const plantilla = plantillaPorque({ candidata });
  // RUTA "PARA EXPLORAR" (sin coincidencia de interés con el catálogo): el porqué lo arma SIEMPRE el código con la razón real de selección
  // (curso fuerte con nota AD o A; si no hay, la frase neutra). Nunca texto del modelo: podría sugerir una conexión que el catálogo no tiene
  // (caso real P10: "Te gustan la música y los videos…").
  if (candidata.evidencia.nivel === 'para explorar') return { porque: plantilla, origen: 'plantilla', codigos: ['para_explorar'] };
  // La IA no llegó a tiempo (o no hacía falta): `sinIa` trae el motivo y el porqué es la plantilla del código.
  if (presentada?.sinIa) return { porque: plantilla, origen: 'plantilla', codigos: [presentada.sinIa] };
  const r = validarPorque(presentada?.porque, { candidata, perfil });
  if (!r.ok) return { porque: plantilla, origen: 'plantilla', codigos: r.motivos };
  const texto = presentada.porque.trim();
  // La frase genérica que traía el primer prompt como ejemplo: si el modelo la copia en las tres rutas, no aporta nada propio.
  if (FRASE_MODELO.test(huella(texto)) || EJEMPLOS_DE_FORMA.some((e) => huella(e) === huella(texto))) return { porque: plantilla, origen: 'plantilla', codigos: ['frase_modelo'] };
  if (huella(texto) === huella(plantilla)) return { porque: plantilla, origen: 'plantilla', codigos: ['igual_a_plantilla'] };
  return { porque: texto, origen: 'ia', codigos: [] };
}
