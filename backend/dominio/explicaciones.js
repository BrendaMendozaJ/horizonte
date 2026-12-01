// Textos que acompañan a cada ruta. Regla de fondo: el modelo NO es fuente de datos.
//
//  - "Ojo": lo arma el CÓDIGO con el catálogo, el perfil y plantillas fijas. El modelo ya no lo escribe.
//  - "Por qué", "siguiente paso" y "preguntas para casa": los puede proponer el modelo, pero solo se muestran si
//    pasan la validación de aquí. Si fallan, se usa la plantilla fija del código SIN hacer otra llamada al modelo.
//
// La validación es de "lista cerrada": cada palabra del texto debe venir de la ficha de ESA carrera, de lo que dijo el
// estudiante o de una lista corta de palabras neutras. Lo que no esté, se rechaza (falla hacia lo seguro: la plantilla).
// Lo que este validador NO puede detectar está en docs/ARQUITECTURA.md ("Textos de la IA: límites").
import { detectarDatosPersonales } from './privacidad.js';
import { tipoPreferido } from './coincidencias.js';
import { CURSOS } from './catalogo.js';
import { normalizarTexto } from './texto.js';

export const LIMITES_TEXTO = { porque: 600, siguientePaso: 300, pregunta: 300, preguntas: 5 };

// ---------------------------------------------------------------------------------------------------------------
// Plantillas fijas (las usa el modelo simulado y todo texto de la IA que no pase la validación)
// ---------------------------------------------------------------------------------------------------------------
const lista = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`);

export function plantillaPorque({ candidata }) {
  const { interesesCoinciden, cursosRelacionados, nivel } = candidata.evidencia;
  if (nivel === 'con evidencia') {
    return `Aparece porque dijiste que te interesa ${lista(interesesCoinciden)}, y en el catálogo esta ruta se relaciona con eso.`;
  }
  if (candidata.motivoExplorar === 'cursos') {
    const fuertes = cursosRelacionados.filter((x) => x.nota === 'AD' || x.nota === 'A').map((x) => `${x.curso} (${x.nota})`);
    return `Todavía sabemos poco de lo que te interesa. Aparece porque tus notas en ${lista(fuertes)} se relacionan con esta ruta.`;
  }
  if (candidata.motivoExplorar === 'area') {
    return `Todavía sabemos poco de lo que te interesa. Aparece porque está en la misma área (${candidata.carrera.area}) que otras rutas que sí coinciden con lo que dijiste.`;
  }
  return 'Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar.';
}

export const plantillaSiguientePaso = () =>
  'Esta semana, pregúntale a un docente o a un familiar qué saben de esta ruta y anota tus dudas.';

export const plantillaPreguntasCasa = () => [
  '¿Qué piensan de que explore esta ruta?',
  '¿Conocen a alguien que estudie o trabaje en algo parecido?',
  '¿Qué les preocuparía de esta ruta?',
];

// ---------------------------------------------------------------------------------------------------------------
// "Ojo": todo sale del código
// ---------------------------------------------------------------------------------------------------------------
/**
 * @returns {string[]} avisos en orden. Solo usa catálogo (candidata), perfil y plantillas fijas.
 * La preocupación y la preferencia se citan como lo que DIJO el estudiante, nunca como un hecho.
 */
export function armarOjo({ candidata, perfil }) {
  const { carrera, evidencia, presupuesto, cumplePreferencia } = candidata;
  const avisos = [];

  if (evidencia.nivel === 'para explorar') {
    avisos.push('Tómala solo como una idea para explorar: todavía sabemos poco de lo que te interesa.');
  }

  if (cumplePreferencia === false) {
    const tipo = tipoPreferido(perfil.preferencia);
    avisos.push(
      `Dijiste que preferías ${tipo === 'Programa técnico' ? 'un programa técnico' : 'una universidad'}; esta ruta es de otro tipo y la mostramos para que puedas compararla.`,
    );
  } else if (cumplePreferencia === null && perfil.preferencia) {
    avisos.push(`Dijiste que preferías «${perfil.preferencia}». Horizonte no tiene datos para saber qué rutas cumplen eso: pregúntalo en cada institución.`);
  }

  for (const x of evidencia.cursosRelacionados.filter((y) => y.nota === 'C')) {
    avisos.push(`Tu nota en ${x.curso} es C. No significa que no puedas explorar esta ruta, pero conviene tenerlo presente.`);
  }

  if (presupuesto === 'supera') {
    avisos.push(
      `El costo referencial de esta ruta (S/ ${carrera.costoMin} a S/ ${carrera.costoMax} al mes) es más alto que lo que dijiste (S/ ${perfil.presupuesto} al mes). Puede haber otras opciones: hay que averiguarlo.`,
    );
  } else if (presupuesto === 'algunas opciones') {
    avisos.push(`Algunas opciones podrían entrar en lo que dijiste (S/ ${perfil.presupuesto} al mes) y otras no.`);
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

/** "intereses" y "interes" se reconocen como la misma palabra; las de 2 letras o menos (de, la, y, a…) son libres. */
function formas(w) {
  const f = new Set([w]);
  if (w.length > 4 && w.endsWith('s')) f.add(w.slice(0, -1));
  if (w.length > 5 && w.endsWith('es')) f.add(w.slice(0, -2));
  return f;
}

const PALABRAS_NEUTRAS = `que con por para una uno unos unas los las del como pero sino sus tus mis nos les esto esta estas estos eso esa esas esos ese este
  ante sin sobre entre desde hasta cuando donde cual cuales quien quienes porque son fue era soy eres tiene tienes tengo puedo puedes pueden podria
  podrias tambien ademas cada otro otra otros otras todo toda todos todas algo alguien algun alguna algunos algunas nada aun solo ahora antes despues
  luego asi bien tema temas casa mismo misma mismos mismas segun hacia tras tres dos`.split(/\s+/);

const PALABRAS_POR_CAMPO = {
  porque: `dijiste mencionaste contaste comentaste interesa interesan interes intereses gusta gustan relaciona relacionan relacionada relacionado relacion
    ruta rutas carrera carreras programa opcion aparece aparecen catalogo nota notas curso cursos vas idea explorar explorarla conecta conectan coincide
    coinciden coincidencia area tipo perfil todavia sabemos poco parecido parecida fortaleza fortalezas dan`.split(/\s+/),
  siguientePaso: `pregunta preguntale preguntales preguntar pide pidele pedir ayuda habla hablar conversa conversar anota anotar escribe escribir dudas duda
    docente docentes profesor profesora tutor tutora familiar familiares familia semana hoy saben sabe saber ruta rutas carrera programa informacion busca
    buscar lee leer pagina oficial oficiales institucion instituciones requisitos cursos curso preguntas pensar piensan piensa opinan opina cuentales
    cuentale comparte lista haz hacer toma`.split(/\s+/),
  pregunta: `piensan piensas opinan opinas parece parecen conocen conoces estudie estudia trabaje trabaja familia ayudar apoyo necesito necesitas podemos
    podriamos organizar costo costos pension gastos pagar preocupa preocupan preocuparia ruta rutas carrera programa explore explorar explora averiguar
    averiguarlo juntos hablar conversar hacer pasos paso dudas duda parecido parecida importante`.split(/\s+/),
};

// Categorías que el código vigila SIEMPRE, aunque el estudiante haya escrito la misma palabra (reglas 2 y 4 de CLAUDE.md).
const NO_SABEMOS =
  /\b(becas?|becari[oa]s?|sueldos?|salarios?|ganar|ganas|gana|ganan|ingresos?|remunerac\w*|empleabilidad|emplead\w*|empleos?|demanda|mercado|oportunidades|contrat\w*|modalidad(es)?|virtual(es)?|semipresencial\w*|a distancia|remot[oa]s?|horarios?|turnos?|sedes?|campus|freelance|linkedin|practicas|pasantias?|garantiz\w*|asegur\w*|fechas?|vacantes?|ranking|afinidad|compatib\w*|puntaje|puntos|porcentaje)\b|https?|www\.|@/;
const EMPLEO = /\b(salidas?|trabaj\w*|laboral\w*)\b/; // en el "por qué": las salidas laborales las pone el catálogo, no el modelo
const COMPARA = /\b(mas|menos|mejor(es)?|peor(es)?|mayor(es)?|menor(es)?|superior(es)?|inferior(es)?|ideal(es)?|perfect[oa]s?|unic[oa]s?)\b/;
const CALIFICA =
  /\b(excelent\w*|sobresalient\w*|destacad\w*|brillant\w*|notable\w*|extraordinari\w*|magnific\w*|fantastic\w*|talentos\w*|geni[oa]\w*|buenas? notas|buenos? resultados|malas? notas|alto rendimiento|bajo rendimiento|debil\w*)\b/;
const DECIDE = /\b(deberias|debes|debe|tienes que|te conviene|te recomiendo|recomiend\w*|elige|escoge|lo mejor|la mejor)\b/;
const CONTACTO = /\b(contacta\w*|contacto|llama\w*|escribele|escribe a|desconocid\w*|empresas?|profesionales?)\b/;
const VERBOS_DE_INTERES = /\b(interesa|interesan|interes|intereses|gusta|gustan|apasiona|apasionan|atrae|atraen)\b/;

function construirVocabulario({ candidata, perfil, campo }) {
  const c = candidata.carrera;
  const base = [
    ...PALABRAS_NEUTRAS,
    ...PALABRAS_POR_CAMPO[campo],
    ...palabrasDe([c.nombre, c.area, c.tipo, ...c.cursos, ...c.intereses].join(' ')),
    ...(campo === 'porque' ? [] : palabrasDe(c.requisitos.join(' '))),
    // Lo que dijo el estudiante, sin la preocupación: esa la cita el código en el "Ojo", no el modelo.
    ...palabrasDe([...perfil.intereses, ...perfil.interesesLibres, ...perfil.fortalezas, ...Object.keys(perfil.notas ?? {}), perfil.preferencia ?? ''].join(' ')),
  ];
  const permitidas = new Set();
  for (const w of base) for (const f of formas(w)) permitidas.add(f);
  return permitidas;
}

const estaPermitida = (w, permitidas) => w.length <= 2 || [...formas(w)].some((f) => permitidas.has(f));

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

/** Una fortaleza ("creatividad") no puede presentarse como algo que le interesa, salvo que también lo dijo como interés. */
function fortalezaComoInteres(normal, perfil) {
  const intereses = new Set([...perfil.intereses, ...perfil.interesesLibres].map(normalizarTexto));
  const soloFortalezas = perfil.fortalezas.map(normalizarTexto).filter((f) => f && !intereses.has(f));
  if (!soloFortalezas.length) return false;
  return normal.split(/[.,;!?¿\n]+/).some(
    (frase) => VERBOS_DE_INTERES.test(frase) && soloFortalezas.some((f) => new RegExp(`(^|[^a-z])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(frase)),
  );
}

/** @returns {{ ok: boolean, motivos: string[] }}  motivos = códigos estables, nunca el texto evaluado. */
function validarTexto(texto, { candidata, perfil }, { campo, max }) {
  const motivos = [];
  const marca = (m) => {
    if (!motivos.includes(m)) motivos.push(m);
  };
  if (typeof texto !== 'string' || !texto.trim()) return { ok: false, motivos: ['vacio'] };
  const t = texto.trim();
  if (t.length > max) marca('largo');
  if (detectarDatosPersonales(t).length) marca('datos_personales');
  if (/\d/.test(t) || /%/.test(t)) marca('cifras');

  const normal = normalizarTexto(t);
  if (NO_SABEMOS.test(normal)) marca('afirma_lo_que_no_sabemos');
  if (campo === 'porque') {
    if (EMPLEO.test(normal)) marca('habla_de_empleo');
    if (COMPARA.test(normal)) marca('compara');
    if (CALIFICA.test(normal)) marca('califica');
    if (DECIDE.test(normal)) marca('decide_por_el');
    if (notasDistintas(normal, perfil).length) marca('nota_distinta');
    if (fortalezaComoInteres(normal, perfil)) marca('fortaleza_como_interes');
  }
  if (campo === 'siguientePaso' && CONTACTO.test(normal)) marca('contacto_con_desconocidos');

  const permitidas = construirVocabulario({ candidata, perfil, campo });
  if (palabrasDe(t).some((w) => !estaPermitida(w, permitidas))) marca('palabra_fuera_de_la_ficha');
  return { ok: motivos.length === 0, motivos };
}

export const validarPorque = (texto, ctx) => validarTexto(texto, ctx, { campo: 'porque', max: LIMITES_TEXTO.porque });
export const validarSiguientePaso = (texto, ctx) => validarTexto(texto, ctx, { campo: 'siguientePaso', max: LIMITES_TEXTO.siguientePaso });

/** Todo o nada: una sola pregunta mala hace que se use la lista fija. */
export function validarPreguntasCasa(preguntas, ctx) {
  if (!Array.isArray(preguntas) || preguntas.length === 0 || preguntas.length > LIMITES_TEXTO.preguntas) {
    return { ok: false, motivos: ['cantidad'] };
  }
  const motivos = [];
  for (const p of preguntas) {
    for (const m of validarTexto(p, ctx, { campo: 'pregunta', max: LIMITES_TEXTO.pregunta }).motivos) if (!motivos.includes(m)) motivos.push(m);
  }
  return { ok: motivos.length === 0, motivos };
}

/**
 * Elige, campo por campo, el texto de la IA (si es válido) o la plantilla. Nunca hace otra llamada al modelo.
 * @returns {{ porque, siguientePaso, preguntasParaCasa, origen, motivos }}  motivos = [{ campo, codigos }] (solo códigos)
 */
export function elegirTextos({ candidata, perfil, presentada }) {
  const ctx = { candidata, perfil };
  const motivos = [];
  const elegir = (campo, propuesto, validar, plantilla, limpiar) => {
    const r = validar(propuesto, ctx);
    if (r.ok) return { valor: limpiar(propuesto), origen: 'ia' };
    motivos.push({ campo, codigos: r.motivos });
    return { valor: plantilla(), origen: 'plantilla' };
  };
  const porque = elegir('porque', presentada?.porque, validarPorque, () => plantillaPorque(ctx), (t) => t.trim());
  const paso = elegir('siguientePaso', presentada?.siguientePaso, validarSiguientePaso, plantillaSiguientePaso, (t) => t.trim());
  const preguntas = elegir('preguntasParaCasa', presentada?.preguntasParaCasa, validarPreguntasCasa, plantillaPreguntasCasa, (l) => l.map((x) => x.trim()));
  return {
    porque: porque.valor,
    siguientePaso: paso.valor,
    preguntasParaCasa: preguntas.valor,
    origen: { porque: porque.origen, siguientePaso: paso.origen, preguntasParaCasa: preguntas.origen },
    motivos,
  };
}
