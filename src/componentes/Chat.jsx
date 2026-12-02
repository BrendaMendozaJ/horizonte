import { useEffect, useRef, useState } from 'react';
import { detectarDatosPersonales } from '../../backend/dominio/privacidad.js';
import { AVISO_VOZ, ROTULO_PRUEBA, ROTULO_SALUDO, esSimulado } from '../textos.js';
import { detenerLectura, empezarGrabacion, estadoVoz, leerEnVoz, transcribir } from '../voz.js';
import Avatar from './Avatar.jsx';
import { AvisoDato, AvisoPrivacidad, ErrorHonesto } from './Piezas.jsx';

export const MAX_CARACTERES = 1000;

export default function Chat({ modo, mensajes, sugerencias, ocupado, error, aviso, desdeConfirmacion, onEnviar, onReintentar, onReiniciar }) {
  const [texto, setTexto] = useState('');
  const fin = useRef(null);
  // Voz (Sol): solo aparece si el servidor la tiene encendida. Escribir siempre sigue disponible.
  const [voz, setVoz] = useState({ leer: false, escuchar: false });
  const [microfono, setMicrofono] = useState('listo'); // listo | grabando | transcribiendo
  const [errorVoz, setErrorVoz] = useState(null);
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

  function enviar(e) {
    e.preventDefault();
    const limpio = texto.trim();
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
        {mensajes.map((m, i) => {
          const mensaje = (
            <div className={`mensaje ${m.rol}`}>
              <span className="solo-lector">{m.rol === 'estudiante' ? 'Tú: ' : 'Horizonte: '}</span>
              <p>{m.texto}</p>
              {m.rol === 'asistente' && voz.leer && (
                <button type="button" className="boton voz-leer" onClick={() => escuchar(m.texto, i)} disabled={leyendo !== null} aria-label="Escuchar este mensaje en voz alta">
                  <span aria-hidden="true">🔊</span> {leyendo === i ? 'Preparando voz…' : 'Escuchar'}
                </button>
              )}
              {m.rol === 'asistente' && m.origen === 'fijo' && <span className="rotulo">{ROTULO_SALUDO}</span>}
              {m.rol === 'asistente' && m.origen !== 'fijo' && esSimulado(modo) && <span className="rotulo">{ROTULO_PRUEBA}</span>}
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
        {ocupado && (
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

      {!ocupado && sugerencias.length > 0 && (
        <ul className="sugerencias" aria-label="Respuestas sugeridas">
          {sugerencias.map((s) => (
            <li key={s}>
              <button type="button" className="boton sugerencia" onClick={() => onEnviar(s)}>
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
          placeholder="Escribe con tus palabras"
          autoComplete="off"
        />
        {voz.escuchar && (
          <div className="voz-microfono">
            <button
              type="button"
              className={`boton secundario ancho${microfono === 'grabando' ? ' grabando' : ''}`}
              onClick={microfonoPulsado}
              disabled={ocupado || microfono === 'transcribiendo'}
              aria-pressed={microfono === 'grabando'}
            >
              {microfono === 'grabando' ? '⏹ Terminar de hablar' : microfono === 'transcribiendo' ? 'Escribiendo lo que dijiste…' : '🎤 Responder con tu voz'}
            </button>
            <p className="suave">{AVISO_VOZ}</p>
          </div>
        )}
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
        <button type="submit" className="boton principal ancho" disabled={ocupado || !texto.trim()}>
          Enviar
        </button>
      </form>

      <button type="button" className="boton enlace" onClick={onReiniciar}>
        Empezar de nuevo
      </button>
    </section>
  );
}
