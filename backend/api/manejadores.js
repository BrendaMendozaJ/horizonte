// Funciones puras de la API: reciben el cuerpo ya leído y devuelven { status, cuerpo }.
// No saben nada de HTTP, así pueden moverse a Lambda sin cambios (ARQUITECTURA).
import { seleccionarRutas } from '../dominio/coincidencias.js';
import { GLOSARIO, terminosPublicables } from '../dominio/glosario.js';
import { SALUDO_INICIAL, SUGERENCIAS_BASE, elegirPregunta } from '../dominio/banco.js';
import { anclarIntereses } from '../dominio/anclaje.js';
import { MAX_PREGUNTAS, MAX_SEGUIMIENTOS, TEXTO_CONFIRMAR, contarSeguimientos, esPregunta, motivoParaConfirmar } from '../dominio/entrevista.js';
import { esRespuestaVacia } from '../dominio/respuestaVacia.js';
import { elegirAcuse } from '../dominio/acuse.js';
import { fusionarSinBorrar } from '../dominio/fusion.js';
import { hayTextoNoMostrableEnPerfil } from '../dominio/textoVisible.js';
import { hayRiesgoEnMensajes, hayRiesgoEnPerfil } from '../dominio/riesgo.js';
import { TEXTO_FUERA_DE_TEMA, esFueraDeTema } from '../dominio/fueraDeTema.js';
import { avisoDatosPersonales, detectarDatosPersonales, tiposEnPerfil } from '../dominio/privacidad.js';
import { hechosDeCarrera } from '../dominio/catalogo.js';
import { CORTE_UNIVERSIDADES, FUENTE_UNIVERSIDADES, cargarUniversidades } from '../dominio/universidades.js';
import { avisosAntesDeElegir } from '../dominio/explicaciones.js';
import { armarRutas, diferenciasConCatalogo } from '../dominio/rutas.js';
import { validarMensajes, validarPerfil, validarPresentarRutas } from '../dominio/validacion.js';

const ACCIONES = { pregunta: 'pregunta', confirmar: 'confirmar' };

export { SUGERENCIAS_BASE }; // las ideas para quien no sabe qué contar viven en el banco de preguntas (dominio/banco.js)

const CODIGOS_RECUPERADOS = new Set(['limite', 'salida_invalida', 'plazo']);
const MENSAJE_FALLA_IA = 'No pude generar la respuesta en este momento. Inténtalo de nuevo en unos segundos.';
const MENSAJE_FALLA_INTERNA = 'Algo salió mal de nuestro lado. Inténtalo de nuevo.';

const error = (status, mensaje) => ({ status, cuerpo: { tipo: 'error', mensaje } });
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const hayEvidenciaMinima = (perfil) => perfil.intereses.length + perfil.interesesLibres.length > 0;

export function crearApi({ catalogo, ejemplos, modelo, glosario = GLOSARIO, log = () => {}, universidades }) {
  let listaDeUniversidades; // se lee del CSV la primera vez que se pide (en las pruebas se puede pasar la lista)
  /** Registra solo el tipo de falla. Nunca el texto del estudiante ni el mensaje del proveedor. */
  const registrarFalla = (donde, e) => log({ evento: 'falla', donde, codigo: String(e?.name ?? 'Error').slice(0, 40) });

  /**
   * Señal de riesgo: solo { tipo:'riesgo', modo }. El texto de ayuda NO sale del servidor (lo muestra la pantalla desde src/textos.js).
   * Se registra únicamente que hubo una señal y dónde; nunca el mensaje.
   */
  const señalDeRiesgo = (donde) => {
    log({ evento: 'riesgo', donde });
    return { status: 200, cuerpo: { tipo: 'riesgo', modo: modelo.modo } };
  };

  return {
    async salud() {
      return { status: 200, cuerpo: { estado: 'ok', modo: modelo.modo } };
    },

    async inicio() {
      const publicables = terminosPublicables(glosario);
      return {
        status: 200,
        cuerpo: { modo: modelo.modo, etiquetas: catalogo.etiquetas, ejemplos, glosario: publicables, glosarioPendiente: glosario.length - publicables.length },
      };
    },

    /**
     * La vista «Explorar qué hay»: el catálogo tal cual, sin modelo y sin datos del estudiante (no recibe nada).
     * Solo lo que la tarjeta de ruta necesita (los mismos hechos del catálogo que ya salen en las rutas), en orden alfabético.
     */
    async catalogo() {
      const alfabetico = (a, b) => a.localeCompare(b, 'es');
      const carreras = [...catalogo.carreras].sort((a, b) => alfabetico(a.nombre, b.nombre) || alfabetico(a.id, b.id));
      const cuenta = new Map();
      for (const c of carreras) cuenta.set(c.area, (cuenta.get(c.area) ?? 0) + 1);
      const areas = [...cuenta].sort(([a], [b]) => alfabetico(a, b)).map(([nombre, cantidad]) => ({ nombre, cantidad }));
      return { status: 200, cuerpo: { tipo: 'catalogo', areas, rutas: carreras.map((c) => ({ id: c.id, catalogo: hechosDeCarrera(c) })) } };
    },

    /** «Dónde estudiar»: la lista de universidades licenciadas, igual que el catálogo: sin parámetros, sin modelo y sin datos del estudiante. */
    async universidades() {
      listaDeUniversidades ??= universidades ?? cargarUniversidades();
      return { status: 200, cuerpo: { fuente: FUENTE_UNIVERSIDADES, corte: CORTE_UNIVERSIDADES, total: listaDeUniversidades.length, universidades: listaDeUniversidades.map((u) => ({ ...u })) } };
    },

    async chat(cuerpo) {
      if (!esObjeto(cuerpo)) return error(400, 'La solicitud no tiene el formato esperado.');
      // Lo primero, sobre el cuerpo SIN validar (un mensaje muy largo no debe esconder la señal): ni modelo, ni rutas, ni otras reglas.
      if (hayRiesgoEnMensajes(cuerpo.mensajes)) return señalDeRiesgo('mensajes');
      if (hayRiesgoEnPerfil(cuerpo.perfil)) return señalDeRiesgo('perfil');
      const mensajes = validarMensajes(cuerpo.mensajes ?? []);
      if (!mensajes.ok) return error(400, mensajes.errores[0]);
      const perfil = validarPerfil(cuerpo.perfil ?? {}, catalogo);
      if (!perfil.ok) return error(400, perfil.errores[0]);

      // Datos personales: nunca llegan al modelo ni se registran (solo se anota el TIPO).
      const enPerfil = tiposEnPerfil(perfil.valor);
      if (enPerfil.length) {
        log({ evento: 'privacidad', donde: 'perfil', tipos: enPerfil });
        return error(400, avisoDatosPersonales(enPerfil, 'campo'));
      }
      const descartar = [];
      const tiposMensajes = new Set();
      mensajes.valor.forEach((m, i) => {
        const t = detectarDatosPersonales(m.texto);
        if (t.length) {
          descartar.push(i);
          t.forEach((x) => tiposMensajes.add(x));
        }
      });
      if (descartar.length) {
        const tipos = [...tiposMensajes].sort();
        log({ evento: 'privacidad', donde: 'mensajes', tipos });
        return {
          status: 200,
          cuerpo: { tipo: 'privacidad', texto: avisoDatosPersonales(tipos, 'servidor'), descartar, perfil: { ...perfil.valor, confirmado: false }, modo: modelo.modo },
        };
      }

      // Guardrail de tema: si el ÚLTIMO mensaje del estudiante pide otra tarea (código, deberes, textos) o intenta cambiar las reglas,
      // no se llama al modelo. Ese mensaje sale del historial (igual que con los datos personales) y se registra solo el evento.
      const ultimoIndice = mensajes.valor.length - 1;
      if (ultimoIndice >= 0 && mensajes.valor[ultimoIndice].rol === 'estudiante' && esFueraDeTema(mensajes.valor[ultimoIndice].texto)) {
        log({ evento: 'fuera_de_tema', donde: 'chat' });
        return { status: 200, cuerpo: { tipo: 'fuera_de_tema', texto: TEXTO_FUERA_DE_TEMA, descartar: [ultimoIndice], perfil: { ...perfil.valor, confirmado: false }, modo: modelo.modo } };
      }

      // Sin mensajes es el saludo inicial: texto FIJO del código. No se llama al modelo (ahorra una llamada por conversación)
      // y la pantalla no lo presenta como texto de la IA (origen: 'fijo').
      // Si el recorrido inicial (pantallas de nombre, intereses, año y qué estudiar) ya llenó el perfil, el chat no repite eso:
      // empieza por lo que falta, también desde el banco fijo. El año y el nombre nunca llegan aquí (se quedan en la pantalla).
      if (mensajes.valor.length === 0 && (hayEvidenciaMinima(perfil.valor) || perfil.valor.preferencia)) {
        const primera = elegirPregunta({ mensajes: [], perfil: perfil.valor, temaSugerido: undefined, puedeSeguimiento: true });
        if (primera) {
          return {
            status: 200,
            cuerpo: { tipo: 'pregunta', texto: primera.texto, sugerencias: primera.sugerencias, perfil: { ...perfil.valor, confirmado: false }, modo: modelo.modo, origen: 'fijo', tema: primera.tema },
          };
        }
      }
      if (mensajes.valor.length === 0) {
        return {
          status: 200,
          cuerpo: { tipo: 'pregunta', texto: SALUDO_INICIAL, sugerencias: SUGERENCIAS_BASE, perfil: { ...perfil.valor, confirmado: false }, modo: modelo.modo, origen: 'fijo', tema: 'intereses' },
        };
      }

      // El modelo nunca confirma: lo que llegue como confirmado se descarta.
      const perfilActual = { ...perfil.valor, confirmado: false };
      let salida;
      try {
        salida = await modelo.conversar({ mensajes: mensajes.valor, perfil: perfilActual, catalogo });
      } catch (e) {
        registrarFalla('chat', e);
        return error(502, MENSAJE_FALLA_IA);
      }
      // El agente se recuperó de una falla sin perder lo guardado (ver RECUPERABLES en agente.js): se anota solo el código, nunca texto.
      if (CODIGOS_RECUPERADOS.has(salida?.recuperado)) log({ evento: 'recuperado', donde: 'chat', codigo: salida.recuperado });

      // El modelo puede detectar riesgo con otras palabras: solo manda la señal (accion 'riesgo'); no redacta la ayuda ni se guarda nada.
      if (salida?.accion === 'riesgo') return señalDeRiesgo('modelo');

      // La salida del modelo tampoco es de fiar: se valida igual que lo que llega del navegador.
      // El modelo YA NO ESCRIBE preguntas ni botones: solo guarda el perfil y propone un TEMA (o pide confirmar). El texto sale del banco fijo.
      const nuevo = esObjeto(salida) ? validarPerfil(salida.perfil ?? {}, catalogo) : { ok: false };
      const conDatos = nuevo.ok && tiposEnPerfil(nuevo.valor).length > 0;
      const accion = salida?.accion === 'invalida' ? 'pregunta' : salida?.accion; // (compatibilidad: 'invalida' = sin tema útil)
      if (!nuevo.ok || conDatos || !ACCIONES[accion]) {
        registrarFalla('chat', { name: 'SalidaInvalida' });
        return error(502, MENSAJE_FALLA_IA);
      }
      // El texto libre del perfil que devuelve el modelo también se muestra ("Esto entendí", hoja): nada con llamadas a herramienta escritas como texto.
      if (hayTextoNoMostrableEnPerfil(nuevo.valor)) {
        registrarFalla('chat', { name: 'SalidaInvalida' });
        return error(502, MENSAJE_FALLA_IA);
      }
      // REGLA: una etiqueta de interés NUEVA solo vale si el estudiante la dijo (o es un sinónimo obvio de la lista fija). Si no, se descarta (lo que ella escribió ya está en el texto libre).
      const textoEstudiante = mensajes.valor.filter((m) => m.rol === 'estudiante').map((m) => m.texto).join('\n');
      const anclado = anclarIntereses(nuevo.valor, perfilActual, textoEstudiante, catalogo.etiquetas);
      if (anclado.descartadas.length) log({ evento: 'interes_no_anclado', cantidad: anclado.descartadas.length, etiquetas: anclado.descartadas }); // solo etiquetas del catálogo, nunca texto del estudiante
      // Red de seguridad: lo que ya estaba guardado NO se borra aunque el modelo devuelva un perfil con campos vacíos.
      const perfilNuevo = fusionarSinBorrar(perfilActual, anclado.perfil);
      // Lumi reacciona a lo que dijo la persona antes de seguir (el texto lo valida el código; si no pasa, frase fija o nada).
      const ultimoTexto = [...mensajes.valor].reverse().find((m) => m.rol === 'estudiante')?.texto;
      const acuse = elegirAcuse({ propuesto: salida.acuse, ultimoDelEstudiante: ultimoTexto });
      if (acuse) log({ evento: 'acuse', origen: acuse.origen }); // solo el origen, nunca el texto
      const conAcuse = acuse ? { acuse } : {};
      const confirmar = () => ({ status: 200, cuerpo: { tipo: 'confirmar', texto: TEXTO_CONFIRMAR, perfil: perfilNuevo, modo: modelo.modo, ...conAcuse } });
      const terminar = (motivo) => {
        log({ evento: 'entrevista_fin', motivo });
        return confirmar();
      };

      // CUÁNDO PARAR (lo decide el código): perfil suficiente, dos "no lo sé", 7 preguntas, o el modelo pide confirmar con algo de evidencia.
      const motivoFin = motivoParaConfirmar({ mensajes: mensajes.valor, perfil: perfilNuevo, seriaSeguimiento: false });
      if (motivoFin) return terminar(motivoFin);
      if (mensajes.valor.filter(esPregunta).length >= MAX_PREGUNTAS) return terminar('tope_preguntas');
      if (accion === 'confirmar' && hayEvidenciaMinima(perfilNuevo)) return terminar('el_modelo_lo_pidio');

      // PRÓXIMA PREGUNTA, del banco fijo. Seguimientos: máximo 2 en toda la entrevista (se cuentan sobre lo MOSTRADO) y ninguno justo después de un "no lo sé".
      const { seguimientos } = contarSeguimientos(mensajes.valor);
      const ultimo = [...mensajes.valor].reverse().find((m) => m.rol === 'estudiante');
      const puedeSeguimiento = seguimientos < MAX_SEGUIMIENTOS && !(ultimo && esRespuestaVacia(ultimo.texto));
      const pregunta = elegirPregunta({ mensajes: mensajes.valor, perfil: perfilNuevo, temaSugerido: accion === 'pregunta' ? salida.tema : undefined, puedeSeguimiento });
      if (!pregunta) return terminar(seguimientos >= MAX_SEGUIMIENTOS ? 'tope_seguimiento' : 'sin_mas_preguntas');
      const respuesta = { tipo: 'pregunta', texto: pregunta.texto, sugerencias: pregunta.sugerencias, perfil: perfilNuevo, tema: pregunta.tema, modo: modelo.modo, origen: 'fijo', ...conAcuse };
      return { status: 200, cuerpo: respuesta };
    },

    async rutas(cuerpo) {
      if (!esObjeto(cuerpo)) return error(400, 'La solicitud no tiene el formato esperado.');
      if (hayRiesgoEnPerfil(cuerpo.perfil)) return señalDeRiesgo('perfil'); // antes de confirmar, validar o buscar rutas
      const perfil = validarPerfil(cuerpo.perfil, catalogo);
      if (!perfil.ok) return error(400, perfil.errores[0]);
      const enPerfil = tiposEnPerfil(perfil.valor);
      if (enPerfil.length) {
        log({ evento: 'privacidad', donde: 'perfil', tipos: enPerfil });
        return error(400, avisoDatosPersonales(enPerfil, 'campo'));
      }
      if (perfil.valor.confirmado !== true) {
        return error(400, 'Primero confirma «Esto entendí» para ver tus rutas.');
      }

      // Las 3 rutas las elige el CÓDIGO (determinista); el modelo solo escribe el porqué de estas 3.
      // NUNCA CERO RUTAS: sin ninguna coincidencia de interés salen 3 rutas "para explorar" (sinCoincidencias: la pantalla pone un texto fijo encima).
      // Ya no se vuelve a preguntar después de confirmar.
      const { candidatas, sinCoincidencias, sinDatos } = seleccionarRutas(catalogo, perfil.valor);

      // La IA solo escribe el porqué de las rutas "con evidencia". Si las 3 son "para explorar", su texto se descartaría siempre
      // (lo arma el código): no se la llama, y las rutas salen al instante (en la corrida real de P10 esa llamada tardó 17 s).
      const necesitaIa = candidatas.some((c) => c.evidencia.nivel !== 'para explorar');
      const sinIa = (motivo) => ({ ok: true, valor: candidatas.map((c) => ({ id: c.carrera.id, sinIa: motivo })) });
      let presentadas;
      if (!necesitaIa) presentadas = sinIa('sin_ia');
      else {
        try {
          const salida = await modelo.presentarRutas({ perfil: perfil.valor, candidatas, catalogo });
          presentadas = validarPresentarRutas(salida, candidatas);
        } catch (e) {
          if (e?.codigo === 'plazo') {
            // La IA no llegó al presupuesto de tiempo: las mismas 3 rutas del código con la plantilla (la pantalla las rotula "Reglas de Horizonte").
            // NO es una falla: se registra aparte para que la evaluación cuente tiempos agotados y errores por separado.
            log({ evento: 'porques_tiempo_agotado', donde: 'rutas' });
            presentadas = sinIa('tiempo');
          } else {
            registrarFalla('rutas', e);
            return error(502, MENSAJE_FALLA_IA);
          }
        }
      }
      if (!presentadas.ok) {
        registrarFalla('rutas', { name: 'RutasInvalidas' });
        return error(502, MENSAJE_FALLA_IA);
      }

      try {
        // El "porque" del modelo se valida aquí; si no pasa, se usa la plantilla sin otra llamada.
        // Se registra el origen final y el código del motivo (nunca el texto del modelo ni el del estudiante).
        const rutas = armarRutas(catalogo, candidatas, presentadas.valor, perfil.valor, {
          alElegirPorque: ({ id, origen, codigos }) => log({ evento: 'porque_origen', ruta: id, origen, codigos }),
        });
        // Última barrera: ningún dato de catálogo puede salir distinto al CSV.
        if (rutas.some((r) => diferenciasConCatalogo(r, catalogo).length > 0)) throw new Error('Hechos distintos al catálogo');
        return { status: 200, cuerpo: { tipo: 'rutas', rutas, antesDeElegir: avisosAntesDeElegir(perfil.valor, catalogo.etiquetas, rutas.map((r) => r.catalogo?.duracionAnios)), sinCoincidencias, sinDatos: sinDatos === true, modo: modelo.modo } };
      } catch (e) {
        registrarFalla('rutas', e);
        return error(500, MENSAJE_FALLA_INTERNA);
      }
    },
  };
}
