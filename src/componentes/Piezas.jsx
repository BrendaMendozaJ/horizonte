// Piezas pequeñas que se repiten.
import { AVISO_PREGUNTAS_FIJAS } from '../textos.js';

/** Aviso de privacidad y de límites. El mismo en la portada y en el chat. */
export function AvisoPrivacidad({ simulado }) {
  return (
    <aside className="aviso" aria-label="Antes de empezar">
      <p>
        <strong>Horizonte te orienta, no decide por ti.</strong>{' '}
        {simulado ? 'Ahora estás en modo de prueba: no hay IA, solo un guion fijo.' : 'Es una IA y puede equivocarse.'}
      </p>
      <p>No escribas tu DNI, colegio, teléfono ni dirección. Tu nombre o apodo se queda solo en tu pantalla.</p>
      {/* Con IA real: la distinción «pregunta fija / escrito con IA» va aquí, en una línea, y no en cada burbuja del chat. */}
      {!simulado && <p>{AVISO_PREGUNTAS_FIJAS}</p>}
    </aside>
  );
}

/** Error honesto: dice qué pasó y deja intentar de nuevo. Nunca se reemplaza por una respuesta inventada. */
export function ErrorHonesto({ error, onReintentar }) {
  if (!error) return null;
  return (
    <div className="error" role="alert">
      <p>{error.mensaje}</p>
      <button type="button" className="boton principal" onClick={onReintentar}>
        Intentar de nuevo
      </button>
    </div>
  );
}

/** Una etiqueta (interés, fortaleza, nota). Si se puede quitar, lleva un botón con nombre claro. */
export function Etiqueta({ texto, onQuitar, suave = false }) {
  return (
    <li className={suave ? 'etiqueta suave-etiqueta' : 'etiqueta'}>
      <span>{texto}</span>
      {suave && <span className="solo-lector"> (con tus palabras)</span>}
      {onQuitar && (
        <button type="button" className="quitar" onClick={onQuitar} aria-label={`Quitar ${texto}`}>
          <span aria-hidden="true">×</span>
        </button>
      )}
    </li>
  );
}

/** Aviso de que se quitó un dato personal. Dice el tipo de dato, nunca el dato. */
export function AvisoDato({ aviso }) {
  if (!aviso) return null;
  return (
    <div className="error" role="alert">
      <p>{aviso}</p>
    </div>
  );
}
