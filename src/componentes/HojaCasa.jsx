import { PARA_AVERIGUAR, PREGUNTAS_CASA, PREGUNTAS_PROFESIONAL, esSimulado, TEXTO_PENSION_CERO } from '../textos.js';

const Lista = ({ items }) => (
  <ul className="lista">
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

/** Hoja para conversar en casa. Se imprime con window.print(): no se guarda ni se envía nada. */
export default function HojaCasa({ perfil, nombre = null, rutas, modo, onVolver }) {
  const intereses = [...perfil.intereses, ...perfil.interesesLibres];
  return (
    <section className="hoja" aria-label="Hoja para conversar en casa">
      <h2 className="titulo-seccion">Para conversar en casa</h2>
      <p className="frase-final">Es una guía para conversar, no una decisión.</p>

      <div className="bloque">
        <h3>{nombre ? `Lo que conté (${nombre})` : 'Lo que conté'}</h3>
        <p>
          <strong>Me interesa:</strong> {intereses.length ? intereses.join(', ') : 'todavía no lo sé'}.
        </p>
        <p>
          <strong>Prefiero:</strong> {perfil.preferencia ?? 'todavía no lo sé'}
        </p>
        <p>
          <strong>Me preocupa:</strong> {perfil.preocupacion ?? 'no dije nada por ahora'}
        </p>
      </div>

      <div className="bloque">
        <h3>Rutas para explorar</h3>
        <p className="suave">No hay un orden de mejor a peor.</p>
        {rutas.map((r) => (
          <div key={r.id} className="ruta-hoja">
            <h4>{r.catalogo.nombre}</h4>
            <p>
              {r.catalogo.tipo} · {r.catalogo.area} · dura {r.catalogo.duracionAnios} años
            </p>
            {r.porqueHoja && (
              <p>
                <strong>Por qué aparece:</strong> {r.porqueHoja}
              </p>
            )}
            <p>
              Costo referencial: S/ {r.catalogo.costoMin} a S/ {r.catalogo.costoMax} al mes (no es tarifa oficial).
            </p>
            {r.catalogo.costoMin === 0 && <p>{TEXTO_PENSION_CERO}</p>}
          </div>
        ))}
        <div className="ruta-hoja">
          <h4>Para cada ruta falta averiguar</h4>
          <Lista items={PARA_AVERIGUAR} />
        </div>
      </div>

      <div className="bloque">
        <h3>Tres preguntas para conversar en casa</h3>
        <Lista items={PREGUNTAS_CASA} />
      </div>

      <div className="bloque">
        <h3>Tres preguntas para alguien que estudie o trabaje en eso</h3>
        <p className="suave">Búscalo con la ayuda de un docente o de tu familia.</p>
        <Lista items={PREGUNTAS_PROFESIONAL} />
      </div>

      <div className="bloque">
        <h3>Lo que piensa mi familia</h3>
        <div className="renglones" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>

      {esSimulado(modo) && <p className="suave">Hecha con Horizonte en modo de prueba, sin IA.</p>}

      <div className="acciones noprint">
        <button type="button" className="boton principal ancho" onClick={() => window.print()}>
          Imprimir o guardar como PDF
        </button>
        <button type="button" className="boton secundario ancho" onClick={onVolver}>
          Volver a mis rutas
        </button>
      </div>
    </section>
  );
}
