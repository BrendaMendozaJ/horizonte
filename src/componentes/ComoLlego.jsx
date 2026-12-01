import { PARA_AVERIGUAR, rotuloIA } from '../textos.js';

const Lista = ({ items }) => (
  <ul className="lista">
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

/** "Cómo llego" a una ruta: requisitos (catálogo), lo que falta averiguar (lista fija), un paso pequeño y palabras clave. */
export default function ComoLlego({ ruta, modo, glosario, glosarioPendiente, onVolver, onHoja }) {
  const c = ruta.catalogo;
  // Doble seguro: el servidor ya entrega solo lo revisado, pero aquí tampoco se muestra nada marcado como sin revisar.
  const terminos = glosario.filter((g) => g.revisado !== false);
  return (
    <section aria-label={`Cómo llego a ${c.nombre}`}>
      <h2 className="titulo-seccion">{c.nombre}</h2>
      <p className="suave">
        {c.tipo} · {c.duracionAnios} años
      </p>

      <div className="bloque">
        <span className="rotulo">Qué necesitas · del catálogo</span>
        <ul className="lista">
          {c.requisitos.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>

      <div className="bloque ojo">
        <span className="rotulo">Qué te falta averiguar</span>
        <p>Horizonte no tiene estas respuestas: no están en sus datos. Pregunta en la página o la oficina de admisión de cada institución, o a tu docente o tutor.</p>
        <Lista items={PARA_AVERIGUAR} />
      </div>

      <div className="bloque ia">
        <span className="rotulo">Tu siguiente paso esta semana · {rotuloIA(modo).replace('Interpretación de la IA', 'Sugerencia de la IA')}</span>
        <p>{ruta.siguientePaso}</p>
        <p className="suave">Pide ayuda a un docente o un familiar. No contactes a desconocidos.</p>
      </div>

      {ruta.preguntasParaCasa.length > 0 && (
        <div className="bloque">
          <span className="rotulo">Para conversar en casa sobre esta ruta · {rotuloIA(modo).replace('Interpretación de la IA', 'Sugerencia de la IA')}</span>
          <Lista items={ruta.preguntasParaCasa} />
        </div>
      )}

      <div className="bloque">
        <span className="rotulo">Palabras que quizá nadie te explicó</span>
        {terminos.length > 0 ? (
          <dl className="glosario">
            {terminos.map((g) => (
              <div key={g.termino}>
                <dt>{g.termino}</dt>
                <dd>{g.definicion}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="suave">
            Una persona del equipo está revisando las definiciones{glosarioPendiente > 0 ? ` (${glosarioPendiente} palabras)` : ''} y todavía no podemos mostrarlas. Mientras tanto, pregunta a un docente o a un familiar qué significan «pensión», «beca» y «examen de admisión».
          </p>
        )}
      </div>

      <div className="acciones">
        <button type="button" className="boton principal ancho" onClick={onHoja}>
          Hoja para conversar en casa
        </button>
        <button type="button" className="boton secundario ancho" onClick={onVolver}>
          Volver a mis rutas
        </button>
      </div>
    </section>
  );
}
