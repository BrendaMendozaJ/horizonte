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
import { tipoPreferido } from './coincidencias.js';
import { CURSOS } from './catalogo.js';
import { normalizarTexto } from './texto.js';

export const LIMITES_TEXTO = { porque: 400, frasesMaximo: 3 };

// ---------------------------------------------------------------------------------------------------------------
// Plantillas fijas (las usa el modelo simulado y el código cuando el texto de la IA no pasa la validación)
// ---------------------------------------------------------------------------------------------------------------
const lista = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`);

/** "Por qué aparece" armado solo con reglas y coincidencias reales. Frases claras y gramaticales (singular y plural). */
export function plantillaPorque({ candidata }) {
  const { interesesCoinciden, cursosRelacionados, nivel } = candidata.evidencia;
  if (nivel === 'con evidencia') {
    return interesesCoinciden.length === 1
      ? `Aparece porque dijiste que te interesa ${interesesCoinciden[0]}, un tema que el catálogo relaciona con esta ruta.`
      : `Aparece porque dijiste que te interesan ${lista(interesesCoinciden)}, temas que el catálogo relaciona con esta ruta.`;
  }
  if (candidata.motivoExplorar === 'cursos') {
    const fuertes = cursosRelacionados.filter((x) => x.nota === 'AD' || x.nota === 'A').map((x) => `${x.curso} (${x.nota})`);
    return `Todavía sabemos poco de lo que te interesa. Aparece porque tus notas en ${lista(fuertes)} se relacionan con esta ruta.`;
  }
  if (candidata.motivoExplorar === 'area') {
    return `Todavía sabemos poco de lo que te interesa. Aparece porque es del área de ${candidata.carrera.area}, igual que otras rutas que sí coinciden con lo que dijiste.`;
  }
  return 'Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar.';
}

/** Igual que plantillaPorque pero SIN las notas del estudiante (la hoja para casa no las lleva). */
export function plantillaPorqueHoja({ candidata }) {
  if (candidata.evidencia.nivel !== 'con evidencia' && candidata.motivoExplorar === 'cursos') {
    return 'Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar.';
  }
  return plantillaPorque({ candidata });
}

/** Saludo inicial: texto FIJO del código (no llama al modelo y no se presenta como texto de la IA). */
export const SALUDO_INICIAL =
  '¡Hola! Soy Horizonte. Te voy a hacer unas preguntas para conocerte. Para empezar: ¿qué actividades disfrutas o harías aunque nadie te las pida?';

export const plantillaSiguientePaso = () =>
  'Esta semana, pregúntale a un docente o a un familiar qué saben de esta ruta y anota tus dudas.';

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
export function avisosAntesDeElegir(perfil) {
  const avisos = [];
  if (perfil.preferencia) {
    const tipo = tipoPreferido(perfil.preferencia);
    avisos.push(
      tipo
        ? `Dijiste que preferías ${tipo === 'Programa técnico' ? 'un programa técnico' : 'una universidad'}. Si una ruta es de otro tipo, te lo avisamos en su tarjeta.`
        : `Dijiste que preferías «${perfil.preferencia}». Horizonte no tiene datos para saber qué rutas cumplen eso: pregúntalo en cada institución.`,
    );
  }
  if (perfil.preocupacion) {
    avisos.push(
      `Dijiste que te preocupa: «${perfil.preocupacion}». Es una preocupación tuya: Horizonte no tiene datos para saber si es cierta. Es un buen tema para conversar en casa.`,
    );
  }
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
  podria podrias tambien ademas cada otro otra otros otras todo toda todos todas algo alguien algun alguna algunos algunas nada aun solo ahora antes despues
  luego asi bien tema temas vez casa mismo misma mismos mismas segun hacia tras tres dos igual ver ser va vas vamos parte forma parecido parecida justo
  dijiste mencionaste contaste comentaste cuentas cuentan interesa interesan interes intereses gusta gustan encanta encantan relaciona relacionan
  relacionada relacionado relacion ruta rutas carrera carreras programa programas opcion opciones aparece aparecen catalogo nota notas curso cursos idea
  explorar explorarla conecta conectan coincide coinciden coincidencia area areas tipo perfil todavia sabemos poco fortaleza fortalezas dan usa usan
  combina combinan incluye incluyen enfoca enfocan estudia estudias estudian aprender aprendes aprenderas ejemplo hacer haces haz
  lleva llevas ayuda ayudan sirve sirven servir mira miras campo gustos habilidad habilidades`.split(/\s+/).filter(Boolean);

// Categorías que el código vigila SIEMPRE, aunque el estudiante haya escrito la misma palabra (reglas 2 y 4 de CLAUDE.md).
const NO_SABEMOS =
  /\b(becas?|becari[oa]s?|sueldos?|salarios?|ganar|ganas|gana|ganan|ingresos?|remunerac\w*|empleabilidad|emplead\w*|empleos?|demanda|mercado|oportunidades|contrat\w*|modalidad(es)?|virtual(es)?|semipresencial\w*|a distancia|remot[oa]s?|horarios?|turnos?|sedes?|campus|freelance|linkedin|practicas|pasantias?|garantiz\w*|asegur\w*|fechas?|vacantes?|ranking|afinidad|compatib\w*|puntaje|puntos|porcentaje)\b|https?|www\.|@/;
const EMPLEO = /\b(salidas?|trabaj\w*|laboral\w*)\b/; // las salidas laborales las pone el catálogo, no el modelo
const COMPARA = /\b(mas|menos|mejor(es)?|peor(es)?|mayor(es)?|menor(es)?|superior(es)?|inferior(es)?|ideal(es)?|perfect[oa]s?|unic[oa]s?)\b/;
const CALIFICA =
  /\b(excelent\w*|sobresalient\w*|destacad\w*|brillant\w*|notable\w*|extraordinari\w*|magnific\w*|fantastic\w*|talentos\w*|geni[oa]\w*|buenas? notas|buenos? resultados|malas? notas|alto rendimiento|bajo rendimiento|debil\w*|fuerte|fuertes)\b/;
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
      const m = /^[\s(:,-]{0,4}(ad|a|b|c)\b/.exec(normal.slice(desde));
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
  'Te interesan el deporte y la salud. Esta carrera es del área de Salud y usa cursos como Ciencia y Tecnología.',
  'Mencionaste cocinar. En el catálogo esta ruta tiene que ver con la gastronomía y con Educación para el Trabajo.',
  'Dijiste que te gusta escribir: Periodismo se relaciona con Comunicación, un curso donde tienes A.',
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
  const r = validarPorque(presentada?.porque, { candidata, perfil });
  if (!r.ok) return { porque: plantilla, origen: 'plantilla', codigos: r.motivos };
  const texto = presentada.porque.trim();
  // La frase genérica que traía el primer prompt como ejemplo: si el modelo la copia en las tres rutas, no aporta nada propio.
  if (FRASE_MODELO.test(huella(texto)) || EJEMPLOS_DE_FORMA.some((e) => huella(e) === huella(texto))) return { porque: plantilla, origen: 'plantilla', codigos: ['frase_modelo'] };
  if (huella(texto) === huella(plantilla)) return { porque: plantilla, origen: 'plantilla', codigos: ['igual_a_plantilla'] };
  return { porque: texto, origen: 'ia', codigos: [] };
}
