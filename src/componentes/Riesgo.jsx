import { ROTULO_REGLA_FIJA, TEXTO_AYUDA_RIESGO } from '../textos.js';

/**
 * Ayuda fija ante señales de riesgo. El texto sale de src/textos.js (no lo escribe la IA ni el servidor) y se rotula como regla fija.
 * No hay cuadro de respuesta: la entrevista no sigue como si nada. La única salida es empezar de nuevo, que borra todo.
 */
export default function Riesgo({ onReiniciar }) {
  return (
    <section aria-label="Ayuda" role="alert">
      <div className="bloque ojo">
        <span className="rotulo">{ROTULO_REGLA_FIJA}</span>
        <p className="texto-ayuda">{TEXTO_AYUDA_RIESGO}</p>
      </div>
      <div className="acciones">
        <button type="button" className="boton secundario ancho" onClick={onReiniciar}>
          Empezar de nuevo
        </button>
      </div>
    </section>
  );
}
