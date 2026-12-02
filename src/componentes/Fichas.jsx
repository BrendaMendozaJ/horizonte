// Fichas tocables para elegir intereses (en lugar de un menú desplegable). Cada ficha es un <button> nativo: se llega con Tab y se toca con Enter o Espacio.
// Componente SIN estado (sin hooks): quien lo usa guarda si están desplegadas las 49 (así se puede probar sin navegador).

/** Agrega la etiqueta a los intereses si no estaba, o la quita si ya estaba. No modifica el perfil recibido. */
export const alternarInteres = (perfil, etiqueta) => ({
  ...perfil,
  intereses: perfil.intereses.includes(etiqueta) ? perfil.intereses.filter((x) => x !== etiqueta) : [...perfil.intereses, etiqueta],
});

export default function Fichas({ sugeridas, todas, elegidas, verTodas, onAlternar, onVerMas }) {
  const visibles = verTodas ? todas : sugeridas;
  return (
    <div className="agregar">
      <p id="fichas-rotulo" className="rotulo-fichas">
        Agregar un interés
      </p>
      <div className="fichas" role="group" aria-label="Toca para elegir o quitar un interés" aria-describedby="fichas-rotulo">
        {visibles.map((e) => {
          const elegida = elegidas.includes(e);
          return (
            <button key={e} type="button" className="ficha" aria-pressed={elegida} onClick={() => onAlternar(e)}>
              {elegida && <span aria-hidden="true">✓ </span>}
              {e}
            </button>
          );
        })}
      </div>
      <button type="button" className="boton enlace" aria-expanded={verTodas} onClick={onVerMas}>
        {verTodas ? 'Ver menos' : 'Ver más'}
      </button>
    </div>
  );
}
