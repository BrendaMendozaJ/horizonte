import { useEffect, useRef, useState } from 'react';
import { detectarDatosPersonales } from '../../backend/dominio/privacidad.js';
import { hayRiesgoEnMensajes } from '../../backend/dominio/riesgo.js';
import { PLACEHOLDER_NOMBRE, PREGUNTA_NOMBRE, SUGERENCIAS_NOMBRE, limpiarNombre, saludoConNombre } from '../nombre.js';
import { ROTULO_ESCRITO_CON_IA, ROTULO_PRUEBA, esSimulado } from '../textos.js';
import { detenerLectura, empezarGrabacion, estadoVoz, leerEnVoz, transcribir } from '../voz.js';
import Avatar from './Avatar.jsx';
import ControlVoz from './ControlVoz.jsx';
import { AvisoDato, AvisoPrivacidad, ErrorHonesto } from './Piezas.jsx';

export const MAX_CARACTERES = 1000;

/** ¿Esta tecla envía el mensaje? Solo Enter sin Shift, fuera de una composición (acentos, IME) y no en pantallas táctiles. */
export function debeEnviarConEnter(e, tactil = false) {
  return e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing && !e.isComposing && !tactil;
}

export default function Chat({ modo, mensajes, sugerencias, ocupado, error, aviso, desdeConfirmacion, onEnviar, onReintentar, onReiniciar, nombre = null, pidiendoNombre = false, nombreRespondido = false, onNombre = () => {}, onRiesgo = () => {} }) {
  const [texto, setTexto] = useState('');
  const fin = useRef(null);
  // Voz (Sol): solo aparece si el servidor la tiene encendida. Escribir siempre sigue disponible.
  const [voz, setVoz] = useState({ leer: false, escuchar: false });
  const [microfono, setMicrofono] = useState('listo'); // listo | grabando | transcribiendo
  const [errorVoz, setErrorVoz] = useState(null);
  const [infoVozAbierta, setInfoVozAbierta] = useState(false); // el aviso de voz completo, plegado detrás del botón ⓘ
  const [leyendo, setLeyendo] = useState(null); // índice del mensaje cuya voz se está preparando (tarda unos segundos)
  const grabacion = useRef(null);
  useEffect(() => {
    let vivo = true;
    estadoVoz().then((e) => vivo && setVoz(e));
    return () => {
      vivo = false;
      detenerLectura();
      grabacion.current?.detener();
    };
  }, []);

  async function escuchar(t, i) {
    setErrorVoz(null);
    setLeyendo(i);
    try {
      await leerEnVoz(t);
    } catch (e) {
      setErrorVoz(e.message);
    } finally {
      setLeyendo(null);
    }
  }

  async function microfonoPulsado() {
    setErrorVoz(null);
    if (microfono === 'grabando') {
      grabacion.current?.detener();
      return;
    }
    if (microfono !== 'listo') return;
    try {
      detenerLectura();
      grabacion.current = await empezarGrabacion();
      setMicrofono('grabando');
      const audio = await grabacion.current.terminado; // al tocar "Terminar" o a los 30 s
      grabacion.current = null;
      setMicrofono('transcribiendo');
      const dicho = await transcribir(audio);
      // El texto va al cuadro, SIN enviarse: el estudiante lo revisa y lo corrige.
      if (dicho) setTexto((antes) => (antes.trim() ? `${antes.trim()} ${dicho}` : dicho).slice(0, MAX_CARACTERES));
      else setErrorVoz('No entendí lo que dijiste. Inténtalo de nuevo o escribe tu respuesta.');
    } catch (e) {
      setErrorVoz(e.message);
    } finally {
      grabacion.current = null;
      setMicrofono('listo');
    }
  }
  useEffect(() => {
    fin.current?.scrollIntoView?.({ block: 'nearest' });
  }, [mensajes.length, ocupado]);

  // El nombre se queda en esta pantalla: no pasa por onEnviar (que habla con el servidor).
  function darNombre(t) {
    if (hayRiesgoEnMensajes([{ rol: 'estudiante', texto: t }])) return onRiesgo();
    onNombre(detectarDatosPersonales(t).length ? null : limpiarNombre(t));
    setTexto('');
  }

  // Enter envía; Shift+Enter hace un salto de línea. En el celular (pantalla táctil) Enter sigue siendo salto de línea y se envía con el botón.
  function teclaEnTexto(e) {
    if (!debeEnviarConEnter(e, globalThis.matchMedia?.('(pointer: coarse)').matches)) return;
    enviar(e);
  }

  function enviar(e) {
    e.preventDefault();
    const limpio = texto.trim();
    if (pidiendoNombre) {
      if (limpio) darNombre(limpio);
      return;
    }
    if (!limpio || ocupado) return;
    onEnviar(limpio);
    // Si traía un dato personal, no se envió: el texto queda en el cuadro para que lo corrija en vez de reescribirlo todo.
    if (!detectarDatosPersonales(limpio).length) setTexto('');
  }

  return (
    <section aria-label="Conversación">
      <AvisoPrivacidad simulado={esSimulado(modo)} />
      {desdeConfirmacion && <p className="nota">Cuéntame qué quieres corregir o agregar.</p>}

      <div className="mensajes" role="log" aria-live="polite" aria-label="Mensajes">
        {(pidiendoNombre || nombreRespondido) && (
          <div className="fila-asistente">
            <Avatar />
            <div className="mensaje asistente">
              <span className="solo-lector">Horizonte: </span>
              <p>{PREGUNTA_NOMBRE}</p>
            </div>
          </div>
        )}
        {nombreRespondido && (
          <div className="fila-estudiante">
            <div className="mensaje estudiante">
              <span className="solo-lector">Tú: </span>
              <p>{nombre ?? SUGERENCIAS_NOMBRE[0]}</p>
            </div>
          </div>
        )}
        {!pidiendoNombre && mensajes.map((m, i) => {
          const visible = nombreRespondido ? saludoConNombre(m.texto, nombre) : m.texto;
          const mensaje = (
            <div className={`mensaje ${m.rol}`}>
              <span className="solo-lector">{m.rol === 'estudiante' ? 'Tú: ' : 'Horizonte: '}</span>
              <p>{visible}</p>
              {m.rol === 'asistente' && voz.leer && (
                <button type="button" className="boton voz-leer" onClick={() => escuchar(visible, i)} disabled={leyendo !== null} aria-label="Escuchar este mensaje en voz alta">
                  <span aria-hidden="true">🔊</span> {leyendo === i ? 'Preparando voz…' : 'Escuchar'}
                </button>
              )}
              {/* Las preguntas fijas ya no llevan etiqueta (se explica una vez en «Horizonte te orienta…»); solo lo que NO es fijo se rotula. */}
              {m.rol === 'asistente' && m.origen !== 'fijo' && <span className="rotulo rotulo-ia">{esSimulado(modo) ? ROTULO_PRUEBA : ROTULO_ESCRITO_CON_IA}</span>}
            </div>
          );
          // Los mensajes de Horizonte llevan el avatar de Lucero a la izquierda; los tuyos, no.
          return m.rol === 'asistente' ? (
            <div key={i} className="fila-asistente">
              <Avatar />
              {mensaje}
            </div>
          ) : (
            <div key={i} className="fila-estudiante">
              {mensaje}
            </div>
          );
        })}
        {ocupado && !pidiendoNombre && (
          <div className="pensando-fila">
            <Avatar late />
            <p className="pensando" role="status">
              Pensando…
            </p>
          </div>
        )}
        <div ref={fin} />
      </div>

      <AvisoDato aviso={aviso} />
      <ErrorHonesto error={error} onReintentar={onReintentar} />

      {(pidiendoNombre ? SUGERENCIAS_NOMBRE : !ocupado ? sugerencias : []).length > 0 && (
        <ul className="sugerencias" aria-label="Respuestas sugeridas">
          {(pidiendoNombre ? SUGERENCIAS_NOMBRE : sugerencias).map((s) => (
            <li key={s}>
              <button type="button" className="boton sugerencia" onClick={() => (pidiendoNombre ? darNombre(s) : onEnviar(s))}>
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={enviar} className="formulario">
        <label htmlFor="respuesta">Tu respuesta</label>
        <textarea
          id="respuesta"
          rows={2}
          maxLength={MAX_CARACTERES}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={teclaEnTexto}
          enterKeyHint="send"
          placeholder={pidiendoNombre ? PLACEHOLDER_NOMBRE : 'Escribe con tus palabras'}
          autoComplete="off"
        />
        {voz.escuchar && <ControlVoz microfono={microfono} ocupado={ocupado} infoAbierta={infoVozAbierta} onMicrofono={microfonoPulsado} onAlternarInfo={() => setInfoVozAbierta((v) => !v)} />}
        {errorVoz && (
          <p className="suave" role="alert">
            {errorVoz}
          </p>
        )}
        {texto.length > MAX_CARACTERES - 150 && (
          <p className="suave">
            {texto.length} de {MAX_CARACTERES} caracteres
          </p>
        )}
        <button type="submit" className="boton principal ancho" disabled={(ocupado && !pidiendoNombre) || !texto.trim()}>
          Enviar
        </button>
      </form>

      <button type="button" className="boton enlace" onClick={onReiniciar}>
        Empezar de nuevo
      </button>
    </section>
  );
}
