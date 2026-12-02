import { esSimulado, rotuloTexto, ROTULO_REGLAS, ROTULO_REGLAS_CORTO, TEXTO_SIN_COINCIDENCIAS, TEXTO_SIN_DATOS, TEXTO_PENSION_CERO, ETIQUETA_ENCAJA, ETIQUETA_EXPLORAR_MIRANDO, ENLACE_EXPLORAR } from '../textos.js';
import Mascota from './Mascota.jsx';

const ESTADO_PRESUPUESTO = {
  entra: (p) => `Con S/ ${p} al mes: el costo referencial máximo entra.`,
  'algunas opciones': (p) => `Con S/ ${p} al mes: algunas opciones podrían entrar y otras no.`,
  supera: (p) => `Con S/ ${p} al mes: el costo referencial es más alto. Puede haber otras opciones: hay que averiguarlo.`,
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
/**
 * `variante="catalogo"`: la ruta se está MIRANDO en el catálogo, sin respuestas de la persona. No muestra «Tú dijiste», «Tus notas» ni el porqué,
 * ni el botón «Cómo llego»; el costo (con su aviso de pensión 0) y las salidas laborales (con su aviso) quedan exactamente igual.
 */
export function TarjetaRuta({ ruta, modo, presupuesto, onComoLlego, variante }) {
  const c = ruta.catalogo;
  const idTitulo = `ruta-${ruta.id}`;
  const ev = ruta.evidencia ?? {};
  const delCatalogo = variante === 'catalogo';
  const explorar = delCatalogo || ev.nivel === 'para explorar'; // el dato que ya trae cada ruta: sin intereses en común = para explorar
  return (
    <article className={explorar ? 'tarjeta-ruta explorar' : 'tarjeta-ruta encaja'} aria-labelledby={idTitulo}>
      {/* La etiqueta va primero y dice con texto de qué tipo es (el borde sólido o punteado solo lo refuerza) */}
      {explorar ? <p className="etq etq-explorar">{delCatalogo ? ETIQUETA_EXPLORAR_MIRANDO : 'Para explorar: todavía sabemos poco'}</p> : <p className="etq etq-encaja">{ETIQUETA_ENCAJA}</p>}
      <h2 id={idTitulo}>{c.nombre}</h2>
      <p className="datos-ruta">
        <span className="dato dato-tipo">{c.tipo}</span>
        <span className="solo-lector"> · </span>
        <span className="dato dato-duracion">{c.duracionAnios} años</span>
      </p>
      {ruta.cumplePreferencia === false && <p className="insignia aviso-insignia">No es el tipo de estudio que preferías</p>}

      {!delCatalogo && (
        <Bloque rotulo="Tú dijiste · perfil">
          {ev.interesesCoinciden.length > 0 ? (
            <p>Intereses que mencionaste: {ev.interesesCoinciden.join(', ')}.</p>
          ) : (
            <p>Todavía no dijiste algo que coincida directamente con esta ruta.</p>
          )}
        </Bloque>
      )}

      {!delCatalogo && (
        <Bloque rotulo="Tus notas · perfil y catálogo">
          <ul className="lista">
            {ev.cursosRelacionados.map((x) => (
              <li key={x.curso}>
                {x.curso}: {x.nota ?? 'sin nota'}
              </li>
            ))}
          </ul>
        </Bloque>
      )}

      <Bloque rotulo="Requisitos · catálogo">
        <Lista items={c.requisitos} />
      </Bloque>

      <Bloque rotulo="Salidas laborales · catálogo">
        <Lista items={c.salidas} />
        <p className="suave">Son posibles salidas. No dicen cuánta demanda de trabajo hay.</p>
      </Bloque>

      <Bloque rotulo="Costo referencial · no es tarifa oficial">
        <p>
          S/ {c.costoMin} a S/ {c.costoMax} al mes
        </p>
        {ruta.presupuesto && presupuesto !== null && <p>{ESTADO_PRESUPUESTO[ruta.presupuesto](presupuesto)}</p>}
        {c.costoMin === 0 && <p className="suave">{TEXTO_PENSION_CERO}</p>}
      </Bloque>

      {!delCatalogo && (
        <Bloque rotulo={rotuloTexto(ruta.origen?.porque, modo, 'Interpretación de la IA', ROTULO_REGLAS_CORTO)} clase="ia">
          <p>{ruta.porque}</p>
        </Bloque>
      )}

      {/* El "Ojo" lo arma el código con el catálogo y tu perfil: la IA no lo escribe. Solo trae lo propio de esta ruta. */}
      {ruta.ojo?.length > 0 && (
        <Bloque rotulo={`Ojo · ${ROTULO_REGLAS_CORTO}`} clase="ojo">
          <ul className="lista">
            {ruta.ojo.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        </Bloque>
      )}

      {onComoLlego && !delCatalogo && (
        <button type="button" className="boton principal ancho separado" aria-label={`Cómo llego a ${c.nombre}`} onClick={() => onComoLlego(ruta.id)}>
          Cómo llego
        </button>
      )}
    </article>
  );
}

export default function ListaRutas({ rutas, antesDeElegir = [], sinCoincidencias = false, sinDatos = false, onContarMas, modo, presupuesto, onNinguna, onReiniciar, onComoLlego, onHoja, onExplorar }) {
  return (
    <section aria-label="Tus rutas">
      {sinCoincidencias && (
        <aside className="aviso nosabe" aria-label="Está bien no saber todavía">
          <Mascota pose="pensando" tamano={112} />
          <div>
            <p className="rotulo">{ROTULO_REGLAS}</p>
            <p>{sinDatos ? TEXTO_SIN_DATOS : TEXTO_SIN_COINCIDENCIAS}</p>
            {onExplorar && (
              <button type="button" className="boton enlace" onClick={onExplorar}>
                {ENLACE_EXPLORAR}
              </button>
            )}
          </div>
        </aside>
      )}
      {sinCoincidencias ? (
        <p>No hay un orden de mejor a peor. Son ideas para explorar con calma.</p>
      ) : (
        // Celebra una sola vez al entrar (el rebote y el confeti no se repiten). Va sobre el fondo de la imagen, como en la maqueta.
        <div className="celebra">
          <Mascota pose="celebrando" tamano={150} />
          <p>No hay un orden de mejor a peor. Son ideas para explorar con calma.</p>
        </div>
      )}
      <p className="suave">
        Una ruta es una carrera o un programa que podrías explorar. Cada bloque dice de dónde sale: de lo que tú contaste, del catálogo de Horizonte (una lista fija de carreras y programas con sus datos), de {esSimulado(modo) ? 'un texto de prueba (sin IA)' : 'la IA'} o de las reglas fijas de Horizonte.
      </p>
      <div className="rutas">
        {rutas.map((r) => (
          <TarjetaRuta key={r.id} ruta={r} modo={modo} presupuesto={presupuesto} onComoLlego={onComoLlego} />
        ))}
      </div>
      {antesDeElegir.length > 0 && (
        <aside className="bloque ojo antes-de-elegir" aria-labelledby="antes-de-elegir">
          <h3 id="antes-de-elegir" className="rotulo">
            Antes de elegir, averigua · {ROTULO_REGLAS}
          </h3>
          <p className="suave">Esto vale para todas las rutas.</p>
          <ul className="lista">
            {antesDeElegir.map((aviso) => (
              <li key={aviso}>{aviso}</li>
            ))}
          </ul>
        </aside>
      )}
      <p className="frase-final">Es una guía para conversar, no una decisión.</p>
      <div className="acciones">
        {onHoja && (
          <button type="button" className="boton principal ancho" onClick={onHoja}>
            Hoja para conversar en casa
          </button>
        )}
        {onContarMas && (
          <button type="button" className="boton secundario ancho" onClick={onContarMas}>
            Contarme más
          </button>
        )}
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
