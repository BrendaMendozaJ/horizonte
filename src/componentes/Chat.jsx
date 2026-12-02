import { useEffect, useRef, useState } from 'react';
import { detectarDatosPersonales } from '../../backend/dominio/privacidad.js';
import { ROTULO_PRUEBA, ROTULO_SALUDO, esSimulado } from '../textos.js';
import Mascota from './Mascota.jsx';
import { AvisoDato, AvisoPrivacidad, ErrorHonesto } from './Piezas.jsx';

export const MAX_CARACTERES = 1000;

export default function Chat({ modo, mensajes, sugerencias, ocupado, error, aviso, desdeConfirmacion, onEnviar, onReintentar, onReiniciar }) {
  const [texto, setTexto] = useState('');
  const fin = useRef(null);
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
        {mensajes.map((m, i) => (
          <div key={i} className={`mensaje ${m.rol}`}>
            <span className="solo-lector">{m.rol === 'estudiante' ? 'Tú: ' : 'Horizonte: '}</span>
            <p>{m.texto}</p>
            {m.rol === 'asistente' && m.origen === 'fijo' && <span className="rotulo">{ROTULO_SALUDO}</span>}
            {m.rol === 'asistente' && m.origen !== 'fijo' && esSimulado(modo) && <span className="rotulo">{ROTULO_PRUEBA}</span>}
          </div>
        ))}
        {ocupado && (
          <div className="pensando-fila">
            <Mascota pose="pensando" tamano={48} />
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
