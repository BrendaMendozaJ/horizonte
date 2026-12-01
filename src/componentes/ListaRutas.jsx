import { rotuloIA, esSimulado } from '../textos.js';

const ESTADO_PRESUPUESTO = {
  entra: (p) => `Entra en lo que dijiste (S/ ${p} al mes).`,
  'algunas opciones': (p) => `Algunas opciones podrían entrar en lo que dijiste (S/ ${p} al mes) y otras no.`,
  supera: (p) => `Supera lo que dijiste (S/ ${p} al mes). Puede haber otras opciones: hay que averiguarlo.`,
};

function Bloque({ rotulo, clase = '', children }) {
  return (
    <div className={`bloque ${clase}`.trim()}>
      <span className="rotulo">{rotulo}</span>
      {children}
    </div>
  );
}

const Lista = ({ items }) => (
  <ul className="lista">
    {items.map((x) => (
      <li key={x}>{x}</li>
    ))}
  </ul>
);

/** Recibo de evidencia: cada bloque dice de dónde sale (catálogo, tú, o IA). Los hechos vienen del código. */
export function TarjetaRuta({ ruta, modo, presupuesto }) {
  const c = ruta.catalogo;
  const idTitulo = `ruta-${ruta.id}`;
  const ev = ruta.evidencia;
  return (
    <article className="tarjeta" aria-labelledby={idTitulo}>
      <h2 id={idTitulo}>{c.nombre}</h2>
      <p className="suave">
        {c.tipo} · {c.duracionAnios} años
      </p>
      {ev.nivel === 'para explorar' && <p className="insignia">Para explorar: todavía sabemos poco</p>}
      {ruta.cumplePreferencia === false && <p className="insignia aviso-insignia">No es el tipo de estudio que preferías</p>}

      <Bloque rotulo="Tú dijiste">
        {ev.interesesCoinciden.length > 0 ? (
          <p>Dijiste que te interesa: {ev.interesesCoinciden.join(', ')}.</p>
        ) : (
          <p>Todavía no dijiste algo que coincida directamente con esta ruta.</p>
        )}
      </Bloque>

      <Bloque rotulo="Tus notas relacionadas · de lo que contaste">
        <ul className="lista">
          {ev.cursosRelacionados.map((x) => (
            <li key={x.curso}>
              {x.curso}: {x.nota ?? 'sin nota'}
            </li>
          ))}
        </ul>
      </Bloque>

      <Bloque rotulo="Requisitos · del catálogo">
        <Lista items={c.requisitos} />
      </Bloque>

      <Bloque rotulo="Salidas laborales · del catálogo">
        <Lista items={c.salidas} />
        <p className="suave">Son posibles salidas. No dicen cuánta demanda de trabajo hay.</p>
      </Bloque>

      <Bloque rotulo="Costo referencial · no es tarifa oficial">
        <p>
          S/ {c.costoMin} a S/ {c.costoMax} al mes
        </p>
        {ruta.presupuesto && presupuesto !== null && <p>Con lo que dijiste: {ESTADO_PRESUPUESTO[ruta.presupuesto](presupuesto)}</p>}
        {c.costoMin === 0 && <p className="suave">Existe oferta pública sin pensión. No asegura ingreso ni que todo sea gratis.</p>}
      </Bloque>

      <Bloque rotulo={rotuloIA(modo)} clase="ia">
        <p>{ruta.porque}</p>
      </Bloque>

      <Bloque rotulo={esSimulado(modo) ? 'Ojo · Texto de prueba (sin IA)' : 'Ojo'} clase="ojo">
        <p>{ruta.ojo}</p>
      </Bloque>
    </article>
  );
}

export default function ListaRutas({ rutas, modo, presupuesto, onNinguna, onReiniciar }) {
  return (
    <section aria-label="Tus rutas">
      <p>No hay un orden de mejor a peor. Son ideas para explorar con calma.</p>
      <div className="rutas">
        {rutas.map((r) => (
          <TarjetaRuta key={r.id} ruta={r} modo={modo} presupuesto={presupuesto} />
        ))}
      </div>
      <p className="frase-final">Es una guía para conversar, no una decisión.</p>
      <div className="acciones">
        <button type="button" className="boton secundario ancho" onClick={onNinguna}>
          Ninguna me convence
        </button>
        <button type="button" className="boton enlace" onClick={onReiniciar}>
          Empezar de nuevo
        </button>
      </div>
    </section>
  );
}
