// Tarjetas de actividades tocables (lenguaje cotidiano) y, si se piden, las 49 etiquetas del catálogo como fichas.
// Cada una es un <button> nativo: se llega con Tab y se toca con Enter o Espacio. Componente SIN estado (sin hooks): quien lo usa guarda `verTodas`
// (así se puede probar sin navegador).

/** Agrega la etiqueta a los intereses si no estaba, o la quita si ya estaba. No modifica el perfil recibido. */
export const alternarEtiqueta = (perfil, etiqueta) => ({
  ...perfil,
  intereses: perfil.intereses.includes(etiqueta) ? perfil.intereses.filter((x) => x !== etiqueta) : [...perfil.intereses, etiqueta],
});

/** true si están TODAS las etiquetas de la tarjeta, 'mixed' si solo algunas (la persona quitó alguna), false si ninguna. */
export function estadoDeTarjeta(intereses, tarjeta) {
  const presentes = tarjeta.etiquetas.filter((e) => intereses.includes(e)).length;
  return presentes === 0 ? false : presentes === tarjeta.etiquetas.length ? true : 'mixed';
}

/**
 * Tocar una tarjeta: si ya están todas sus etiquetas, las retira; si no (ninguna o algunas), agrega las que faltan.
 * Las etiquetas quedan en `intereses`: ella las puede quitar una por una. No modifica el perfil recibido.
 */
export function alternarTarjeta(perfil, tarjeta) {
  if (estadoDeTarjeta(perfil.intereses, tarjeta) === true) return { ...perfil, intereses: perfil.intereses.filter((e) => !tarjeta.etiquetas.includes(e)) };
  return { ...perfil, intereses: [...perfil.intereses, ...tarjeta.etiquetas.filter((e) => !perfil.intereses.includes(e))] };
}

const MARCA = { true: '✓ ', mixed: '– ' };

export default function Actividades({ tarjetas, elegidas, todas, verTodas, onAlternarTarjeta, onAlternarEtiqueta, onVerTodas }) {
  return (
    <div className="agregar">
      <p id="actividades-rotulo" className="rotulo-fichas">
        Agregar un interés
      </p>
      <div className="tarjetas" role="group" aria-label="Toca las actividades que te suenen interesantes" aria-describedby="actividades-rotulo">
        {tarjetas.map((t) => {
          const estado = estadoDeTarjeta(elegidas, t);
          return (
            <button key={t.id} type="button" className="tarjeta" aria-pressed={estado} onClick={() => onAlternarTarjeta(t)}>
              {estado !== false && <span aria-hidden="true">{MARCA[estado]}</span>}
              {t.texto}
            </button>
          );
        })}
      </div>
      <button type="button" className="boton enlace" aria-expanded={verTodas} onClick={onVerTodas}>
        {verTodas ? 'Ocultar las etiquetas' : 'Ver todas las etiquetas'}
      </button>
      {verTodas && (
        <div className="fichas" role="group" aria-label="Todas las etiquetas: toca para elegir o quitar">
          {todas.map((e) => {
            const elegida = elegidas.includes(e);
            return (
              <button key={e} type="button" className="ficha" aria-pressed={elegida} onClick={() => onAlternarEtiqueta(e)}>
                {elegida && <span aria-hidden="true">✓ </span>}
                {e}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
