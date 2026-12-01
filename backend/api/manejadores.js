// Funciones puras de la API: reciben el cuerpo ya leído y devuelven { status, cuerpo }.
// No saben nada de HTTP, así pueden moverse a Lambda sin cambios (ARQUITECTURA).
import { seleccionarRutas } from '../dominio/coincidencias.js';
import { GLOSARIO, terminosPublicables } from '../dominio/glosario.js';
import { MAX_SEGUIMIENTOS, TEXTO_CONFIRMAR, contarSeguimientos, esTemaValido, motivoParaConfirmar, seriaSeguimiento } from '../dominio/entrevista.js';
import { fusionarSinBorrar } from '../dominio/fusion.js';
import { hayTextoNoMostrableEnPerfil, motivoDeTextoNoMostrable } from '../dominio/textoVisible.js';
import { hayRiesgoEnMensajes, hayRiesgoEnPerfil } from '../dominio/riesgo.js';
import { avisoDatosPersonales, detectarDatosPersonales, tiposEnPerfil } from '../dominio/privacidad.js';
import { SALUDO_INICIAL, avisosAntesDeElegir } from '../dominio/explicaciones.js';
import { armarRutas, diferenciasConCatalogo } from '../dominio/rutas.js';
import { validarMensajes, validarPerfil, validarPresentarRutas } from '../dominio/validacion.js';

const ACCIONES = { pregunta: 'pregunta', confirmar: 'confirmar' };
const MAX_TEXTO_MODELO = 1000;
const MAX_SUGERENCIAS = 6;
const MAX_SUGERENCIA_CARACTERES = 80;

// Ideas para quien todavía no sabe qué contar. Todas son etiquetas reales del catálogo (lo vigila una prueba).
export const SUGERENCIAS_BASE = ['tecnología', 'dibujar', 'ayudar a personas', 'negocios', 'medio ambiente', 'máquinas'];

const PREGUNTA_DE_RESPALDO = 'Antes de seguir necesito saber un poco más de ti. ¿Qué cosas te gusta hacer?';
const MENSAJE_FALLA_IA = 'No pude generar la respuesta en este momento. Inténtalo de nuevo en unos segundos.';
const MENSAJE_FALLA_INTERNA = 'Algo salió mal de nuestro lado. Inténtalo de nuevo.';

const error = (status, mensaje) => ({ status, cuerpo: { tipo: 'error', mensaje } });
const esObjeto = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const hayEvidenciaMinima = (perfil) => perfil.intereses.length + perfil.interesesLibres.length > 0;

export function crearApi({ catalogo, ejemplos, modelo, glosario = GLOSARIO, log = () => {} }) {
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

      // Sin mensajes es el saludo inicial: texto FIJO del código. No se llama al modelo (ahorra una llamada por conversación)
      // y la pantalla no lo presenta como texto de la IA (origen: 'fijo').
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

      // El modelo puede detectar riesgo con otras palabras: solo manda la señal (accion 'riesgo'); no redacta la ayuda ni se guarda nada.
      if (salida?.accion === 'riesgo') return señalDeRiesgo('modelo');

      // La salida del modelo tampoco es de fiar: se valida igual que lo que llega del navegador.
      const nuevo = esObjeto(salida) ? validarPerfil(salida.perfil ?? {}, catalogo) : { ok: false };
      const sugerencias = Array.isArray(salida?.sugerencias) ? salida.sugerencias : [];
      const sugerenciasOk =
        sugerencias.length <= MAX_SUGERENCIAS &&
        sugerencias.every((s) => typeof s === 'string' && s.trim() && s.length <= MAX_SUGERENCIA_CARACTERES);
      const esInvalida = salida?.accion === 'invalida'; // el agente descartó el texto del modelo dos veces: no hay texto que validar
      const necesitaTexto = salida?.accion === 'pregunta';
      const textoOk = !necesitaTexto || (typeof salida?.texto === 'string' && salida.texto.trim() && salida.texto.length <= MAX_TEXTO_MODELO);
      const conDatos = (nuevo.ok && tiposEnPerfil(nuevo.valor).length > 0) || (necesitaTexto && detectarDatosPersonales(salida?.texto).length > 0);
      if (!nuevo.ok || conDatos || !(ACCIONES[salida?.accion] || esInvalida) || !textoOk || !sugerenciasOk) {
        registrarFalla('chat', { name: 'SalidaInvalida' });
        return error(502, MENSAJE_FALLA_IA);
      }
      // El texto libre del perfil que devuelve el modelo también se muestra ("Esto entendí", hoja): nada con marcas de herramienta o JSON.
      if (hayTextoNoMostrableEnPerfil(nuevo.valor)) {
        registrarFalla('chat', { name: 'SalidaInvalida' });
        return error(502, MENSAJE_FALLA_IA);
      }
      // Red de seguridad: lo que ya estaba guardado NO se borra aunque el modelo devuelva un perfil con campos vacíos.
      const perfilNuevo = fusionarSinBorrar(perfilActual, nuevo.valor);

      // TOPE DE SEGUIMIENTOS (lo garantiza el código, no el prompt): máximo 2 preguntas de seguimiento en toda la entrevista.
      // Si la pregunta que viene sería la 3.ª, NO se muestra: se pasa a "Esto entendí" (aunque todavía no haya intereses: ahí se agregan).
      // Se cuenta sobre lo que se MOSTRÓ: un texto descartado no entra en el historial, así que no gasta cupo.
      const { seguimientos, vistos } = contarSeguimientos(mensajes.valor);
      const sinCupo = seguimientos >= MAX_SEGUIMIENTOS;
      const confirmar = () => ({ status: 200, cuerpo: { tipo: 'confirmar', texto: TEXTO_CONFIRMAR, perfil: perfilNuevo, modo: modelo.modo } });
      const forzarConfirmar = () => {
        log({ evento: 'tope_seguimiento' });
        return confirmar();
      };
      const preguntaDeRespaldo = () => ({
        status: 200,
        cuerpo: { tipo: 'pregunta', texto: PREGUNTA_DE_RESPALDO, sugerencias: SUGERENCIAS_BASE, perfil: perfilNuevo, tema: 'seguimiento', modo: modelo.modo },
      });

      // TEXTO QUE NO SE PUEDE MOSTRAR (marcas de herramienta, etiquetas, JSON): nunca sale. Si el perfil ya basta, se pasa a "Esto entendí";
      // si no, se usa la pregunta fija de respaldo (que sí cuenta como pregunta mostrada) o, sin cupo, también "Esto entendí".
      const motivoTexto = esInvalida ? 'invalido_tras_reintento' : necesitaTexto ? motivoDeTextoNoMostrable(salida.texto) : null;
      if (motivoTexto) {
        log({ evento: 'texto_descartado', donde: 'chat', motivo: motivoTexto });
        if (hayEvidenciaMinima(perfilNuevo)) return confirmar();
        return sinCupo ? forzarConfirmar() : preguntaDeRespaldo();
      }

      // CUÁNDO PARAR DE PREGUNTAR (lo decide el código): perfil suficiente, dos "no lo sé", o un seguimiento justo después de un "no lo sé".
      if (salida.accion === 'pregunta') {
        const temaPropuesto = esTemaValido(salida.tema) ? salida.tema : 'seguimiento';
        const motivoFin = motivoParaConfirmar({ mensajes: mensajes.valor, perfil: perfilNuevo, seriaSeguimiento: seriaSeguimiento(temaPropuesto, vistos) });
        if (motivoFin) {
          log({ evento: 'entrevista_fin', motivo: motivoFin });
          return confirmar();
        }
      }

      // La puerta "Esto entendí" solo se abre si hay evidencia mínima (regla del código, no del modelo).
      if (salida.accion === 'confirmar' && !hayEvidenciaMinima(perfilNuevo)) {
        if (sinCupo) return forzarConfirmar(); // volver a preguntar sería la 3.ª pregunta de seguimiento
        return preguntaDeRespaldo();
      }
      // El texto de "Esto entendí" es SIEMPRE el fijo del código; el de una pregunta, el del modelo ya validado.
      const respuesta = { tipo: salida.accion, texto: salida.accion === 'confirmar' ? TEXTO_CONFIRMAR : salida.texto.trim(), perfil: perfilNuevo, modo: modelo.modo };
      if (salida.accion === 'pregunta') {
        // Sin tema declarado (o con uno desconocido) la pregunta cuenta como seguimiento.
        const tema = esTemaValido(salida.tema) ? salida.tema : 'seguimiento';
        if (seriaSeguimiento(tema, vistos) && sinCupo) return forzarConfirmar();
        respuesta.tema = tema;
      }
      // Sugerencias (botones): si alguna trae marcas, se descartan todas; la pregunta se muestra sin ellas.
      if (sugerencias.some((s) => motivoDeTextoNoMostrable(s))) log({ evento: 'texto_descartado', donde: 'sugerencias', motivo: 'marca_en_sugerencias' });
      else if (sugerencias.length) respuesta.sugerencias = sugerencias.map((s) => s.trim());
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
      const { candidatas, evidenciaSuficiente } = seleccionarRutas(catalogo, perfil.valor);
      if (!evidenciaSuficiente) {
        // Sin ninguna coincidencia exacta no se proponen rutas: se pide más información, sin presionar.
        return {
          status: 200,
          cuerpo: {
            tipo: 'pregunta',
            texto:
              'Todavía sé muy poco para proponerte rutas con sentido. Sin presión: ¿qué actividades concretas disfrutas, aunque sean pequeñas?',
            sugerencias: SUGERENCIAS_BASE,
            perfil: { ...perfil.valor, confirmado: false },
            tema: 'seguimiento', // vuelve a preguntar por intereses: cuenta como seguimiento (aquí no se puede topar: sin rutas no hay nada que mostrar)
            modo: modelo.modo,
          },
        };
      }

      let presentadas;
      try {
        const salida = await modelo.presentarRutas({ perfil: perfil.valor, candidatas, catalogo });
        presentadas = validarPresentarRutas(salida, candidatas);
      } catch (e) {
        registrarFalla('rutas', e);
        return error(502, MENSAJE_FALLA_IA);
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
        return { status: 200, cuerpo: { tipo: 'rutas', rutas, antesDeElegir: avisosAntesDeElegir(perfil.valor), modo: modelo.modo } };
      } catch (e) {
        registrarFalla('rutas', e);
        return error(500, MENSAJE_FALLA_INTERNA);
      }
    },
  };
}
