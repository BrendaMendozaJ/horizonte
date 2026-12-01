// Herramientas del agente. Cada una VALIDA lo que manda el modelo: el modelo propone, el código decide.
import { hechosDeCarrera } from '../dominio/catalogo.js';
import { TEMAS, esTemaValido } from '../dominio/entrevista.js';
import { esRespuestaVacia } from '../dominio/respuestaVacia.js';
import { hayTextoNoMostrableEnPerfil, motivoDeTextoNoMostrable } from '../dominio/textoVisible.js';
import { detectarDatosPersonales, nombresDeTipos, tiposEnPerfil } from '../dominio/privacidad.js';
import { normalizarTexto } from '../dominio/texto.js';
import { validarPerfil, validarPresentarRutas } from '../dominio/validacion.js';

const CAMPOS_PERFIL = ['intereses', 'interesesLibres', 'fortalezas', 'notas', 'presupuesto', 'preferencia', 'preocupacion', 'sugerencias'];
const MAX_SUGERENCIAS = 6;
const MAX_SUGERENCIA_CARACTERES = 80;

/** La preferencia se CONSERVA: lo nuevo se suma a lo que ya dijo (no lo reemplaza). El estudiante puede editarla en "Esto entendí". */
function unirPreferencia(actual, nueva) {
  if (typeof nueva !== 'string' || !nueva.trim()) return actual;
  if (typeof actual !== 'string' || !actual.trim()) return nueva;
  const a = normalizarTexto(actual);
  const n = normalizarTexto(nueva);
  if (a.includes(n)) return actual;
  if (n.includes(a)) return nueva;
  return `${actual.trim()}; ${nueva.trim()}`;
}

const ok = (datos, extra = {}) => ({ estado: 'success', datos, ...extra });
const mal = (mensaje, extra = {}) => ({ estado: 'error', datos: { error: mensaje, ...extra } });
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const lista = { type: 'array', items: { type: 'string' } };

const ESPECIFICACIONES = {
  guardar_perfil: {
    description:
      'Guarda lo que el estudiante contó. Traduce su texto libre a las etiquetas cerradas de "intereses"; lo que no tenga etiqueta va en "interesesLibres". Lo que pases se suma a lo ya guardado. No marca nada como confirmado.',
    inputSchema: {
      type: 'object',
      properties: {
        intereses: { ...lista, description: 'Solo etiquetas de la lista cerrada.' },
        interesesLibres: { ...lista, description: 'Lo que dijo y no tiene etiqueta.' },
        fortalezas: lista,
        notas: { type: 'object', description: 'Curso → nota (AD, A, B o C).', additionalProperties: { type: 'string', enum: ['AD', 'A', 'B', 'C'] } },
        presupuesto: { type: 'number', description: 'Soles al mes, aproximado.' },
        preferencia: { type: 'string', description: 'Lo que prefiere, con SUS palabras. Lo nuevo se suma a lo anterior.' },
        preocupacion: { type: 'string' },
        sugerencias: { ...lista, description: 'Hasta 6 respuestas cortas para ofrecer en tu siguiente pregunta.' },
      },
      additionalProperties: false,
    },
  },
  pedir_confirmacion: {
    description: 'Pide mostrar la pantalla "Esto entendí" para que el estudiante revise y confirme. Solo si ya hay al menos un interés.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  tema_de_la_pregunta: {
    description: 'Declara el tema de la pregunta que vas a hacer. Úsala antes de CADA pregunta. "seguimiento" = repreguntar, ampliar o repetir un tema. Sin declararlo, cuenta como seguimiento (máximo 2 en toda la entrevista).',
    inputSchema: { type: 'object', properties: { tema: { type: 'string', enum: TEMAS } }, required: ['tema'], additionalProperties: false },
  },
  senalar_riesgo: {
    description:
      'Señala que el estudiante expresó riesgo o angustia fuerte (ideas de morir o de hacerse daño, violencia, desesperanza), aunque sea con otras palabras. El sistema mostrará una ayuda FIJA. No escribas ayuda, consejos ni números: solo llama a esta herramienta, en lugar de seguir con la entrevista.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  buscar_carreras: {
    description: 'Devuelve las 3 rutas que el sistema eligió con reglas fijas, con la evidencia que calculó. Solo con el perfil confirmado.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  ver_carrera: {
    description: 'Devuelve la ficha de una carrera del catálogo por su ID.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Por ejemplo C01.' } }, required: ['id'], additionalProperties: false },
  },
  presentar_rutas: {
    description:
      'Entrega las rutas (3 o más, sin repetir, solo IDs devueltos por buscar_carreras), cada una con su "porque". El sistema agrega todo lo demás. Si tu "porque" menciona algo que no está en la ficha o en lo que dijo el estudiante, o repite una frase modelo, el sistema lo cambia por una frase fija.',
    inputSchema: {
      type: 'object',
      properties: {
        rutas: {
          type: 'array',
          items: {
            type: 'object',
            properties: { id: { type: 'string' }, porque: { type: 'string' } },
            required: ['id', 'porque'],
          },
        },
      },
      required: ['rutas'],
    },
  },
};

const POR_FASE = {
  conversar: ['guardar_perfil', 'pedir_confirmacion', 'tema_de_la_pregunta', 'senalar_riesgo'],
  rutas: ['buscar_carreras', 'ver_carrera', 'presentar_rutas'],
};

/**
 * @param fase        'conversar' o 'rutas' (qué herramientas existen en cada una)
 * @param perfil      perfil actual (se copia: la herramienta guardar_perfil va actualizando su propia copia)
 * @param candidatas  solo en la fase de rutas: las que calculó el código
 */
export function crearHerramientas({ catalogo, perfil, candidatas = [], fase }) {
  let actual = structuredClone({ ...perfil, confirmado: perfil.confirmado === true && fase === 'rutas' });
  let sugerencias = [];
  const permitidas = POR_FASE[fase];

  const guardarPerfil = (entrada) => {
    if (!esObjeto(entrada)) return mal('La entrada debe ser un objeto con los campos del perfil.');
    if ('confirmado' in entrada) return mal('No puedes confirmar el perfil: lo confirma el estudiante en la pantalla "Esto entendí".');
    const raros = Object.keys(entrada).filter((k) => !CAMPOS_PERFIL.includes(k));
    if (raros.length) return mal(`Campos que no existen: ${raros.map((k) => k.slice(0, 30)).join(', ')}. Los permitidos son: ${CAMPOS_PERFIL.join(', ')}.`);

    for (const campo of ['intereses', 'interesesLibres', 'fortalezas', 'sugerencias']) {
      if (campo in entrada && !(Array.isArray(entrada[campo]) && entrada[campo].every((x) => typeof x === 'string'))) {
        return mal(`"${campo}" debe ser una lista de textos.`);
      }
    }
    if ('notas' in entrada && !esObjeto(entrada.notas)) return mal('"notas" debe ser un objeto curso → nota.');

    // REGLA: una respuesta vacía ("", "—", null, "no sé", "no lo sé aún"…) NUNCA sobrescribe un dato guardado. Solo el contenido lo reemplaza o lo amplía.
    const nuevo = structuredClone(actual);
    const ignorados = [];
    for (const campo of ['intereses', 'interesesLibres', 'fortalezas']) {
      if (campo in entrada) nuevo[campo] = [...nuevo[campo], ...entrada[campo].filter((x) => !esRespuestaVacia(x))];
    }
    if ('notas' in entrada) nuevo.notas = { ...nuevo.notas, ...entrada.notas };
    for (const campo of ['presupuesto', 'preocupacion']) {
      if (!(campo in entrada)) continue;
      if (esRespuestaVacia(entrada[campo])) ignorados.push(campo);
      else nuevo[campo] = entrada[campo];
    }
    if ('preferencia' in entrada) {
      if (esRespuestaVacia(entrada.preferencia)) ignorados.push('preferencia');
      else nuevo.preferencia = unirPreferencia(nuevo.preferencia, entrada.preferencia);
    }

    const valido = validarPerfil({ ...nuevo, confirmado: false }, catalogo);
    if (!valido.ok) return mal(valido.errores.join(' '), { sin_cambios: true });
    // Lo que se guarda se muestra después en "Esto entendí" y en la hoja: no puede traer marcas de herramienta, etiquetas ni JSON.
    if (hayTextoNoMostrableEnPerfil(valido.valor)) return mal('Lo que quieres guardar trae marcas de herramienta, etiquetas o llaves. Guarda solo las palabras del estudiante, en texto simple.', { sin_cambios: true });
    const datos = tiposEnPerfil(valido.valor);
    if (datos.length) return mal(`Hay ${nombresDeTipos(datos)} en lo que quieres guardar. No guardes datos personales.`);

    let propuestas = [];
    if ('sugerencias' in entrada) {
      propuestas = entrada.sugerencias.map((s) => s.trim()).filter(Boolean);
      if (propuestas.length > MAX_SUGERENCIAS || propuestas.some((s) => s.length > MAX_SUGERENCIA_CARACTERES || detectarDatosPersonales(s).length || motivoDeTextoNoMostrable(s))) {
        return mal(`"sugerencias" admite hasta ${MAX_SUGERENCIAS} textos de máximo ${MAX_SUGERENCIA_CARACTERES} caracteres, en texto simple (sin etiquetas, llaves ni nombres de herramientas) y sin datos personales.`);
      }
    }
    actual = valido.valor;
    if (propuestas.length) sugerencias = propuestas;
    return ok({ guardado: true, perfil: actual, ...(ignorados.length ? { ignorados_por_vacios: ignorados } : {}) });
  };

  const pedirConfirmacion = () => {
    if (actual.intereses.length + actual.interesesLibres.length === 0) {
      return mal('Todavía no hay ningún interés guardado. Pregunta qué actividades le gustan y usa guardar_perfil primero.');
    }
    return ok({ mostrando: 'Esto entendí' }, { fin: { tipo: 'confirmar' } });
  };

  let tema = null;
  const temaDeLaPregunta = (entrada) => {
    if (!esObjeto(entrada) || !esTemaValido(entrada.tema)) return mal(`El tema debe ser uno de: ${TEMAS.join(', ')}.`);
    tema = entrada.tema;
    return ok({ tema });
  };

  // Solo una señal: no recibe datos y no guarda nada. La ayuda la muestra la pantalla con un texto fijo.
  const senalarRiesgo = () => ok({ senalado: true }, { fin: { tipo: 'riesgo' } });

  const buscarCarreras = () => {
    if (actual.confirmado !== true) return mal('El perfil todavía no está confirmado por el estudiante.');
    return ok({
      candidatas: candidatas.map((c) => ({
        id: c.carrera.id,
        nombre: c.carrera.nombre,
        tipo: c.carrera.tipo,
        area: c.carrera.area,
        interesesCoinciden: c.evidencia.interesesCoinciden,
        cursosRelacionados: c.evidencia.cursosRelacionados,
        nivel: c.evidencia.nivel,
        motivoExplorar: c.motivoExplorar,
        presupuesto: c.presupuesto,
        cumplePreferencia: c.cumplePreferencia,
        interesesAfines: c.carrera.intereses, // lo que el catálogo relaciona con la carrera: material para el "porque"
      })),
    });
  };

  const verCarrera = (entrada) => {
    const id = esObjeto(entrada) && typeof entrada.id === 'string' ? entrada.id.trim() : '';
    const carrera = catalogo.porId.get(id);
    if (!carrera) return mal('Ese ID no existe en el catálogo. Usa solo IDs que te devolvió buscar_carreras.');
    return ok({ ficha: { id: carrera.id, ...hechosDeCarrera(carrera) } });
  };

  const presentarRutas = (entrada) => {
    const r = validarPresentarRutas(entrada, candidatas);
    if (!r.ok) return mal(r.errores.join(' '));
    return ok({ recibido: true }, { fin: { tipo: 'rutas', valor: r.valor } });
  };

  const ejecutores = { guardar_perfil: guardarPerfil, pedir_confirmacion: pedirConfirmacion, senalar_riesgo: senalarRiesgo, tema_de_la_pregunta: temaDeLaPregunta, buscar_carreras: buscarCarreras, ver_carrera: verCarrera, presentar_rutas: presentarRutas };

  return {
    /** toolConfig de Converse con solo las herramientas de esta fase. Sin tool choice forzado. */
    toolConfig: () => ({ tools: permitidas.map((nombre) => ({ toolSpec: { name: nombre, description: ESPECIFICACIONES[nombre].description, inputSchema: { json: ESPECIFICACIONES[nombre].inputSchema } } })) }),
    ejecutar(nombre, entrada) {
      if (typeof nombre !== 'string' || !permitidas.includes(nombre)) return mal('Esa herramienta no existe o no está disponible ahora.');
      return ejecutores[nombre](entrada);
    },
    perfilActual: () => ({ ...structuredClone(actual), confirmado: false }),
    sugerencias: () => [...sugerencias],
    /** Último tema declarado con tema_de_la_pregunta, o null si el modelo no declaró ninguno. */
    temaDeclarado: () => tema,
  };
}
