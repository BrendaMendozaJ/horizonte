// «Explorar qué hay»: el catálogo de Horizonte para mirar, sin IA y sin datos de la persona.
// Áreas (nombre y cantidad, tal cual el catálogo), filtro por tipo y las rutas del área elegida con la MISMA tarjeta de ruta (variante «catalogo»).
// Orden alfabético (lo pone el servidor): sin ranking. No guarda nada y no llama al modelo: solo pide el catálogo UNA vez, al entrar.
import { useEffect, useState } from 'react';
import {
  BOTON_VOLVER_EXPLORAR,
  ENLACES_DONDE_MIRAR,
  FILTRO_TODAS,
  ROTULO_DONDE_MIRAR,
  ROTULO_EXPLORAR_AREAS,
  ROTULO_EXPLORAR_TIPO,
  ROTULO_VISTAS,
  TEXTO_DONDE_MIRAR,
  TEXTO_EXPLORAR_AVISO,
  TEXTO_EXPLORAR_CARGANDO,
  TEXTO_EXPLORAR_ELIGE,
  TEXTO_EXPLORAR_VACIO,
  TEXTO_SE_ABRE_FUERA,
  VISTA_AREAS,
  VISTA_ESTUDIAR,
  cantidadDeRutas,
  tituloRutasDeArea,
} from '../textos.js';
import DondeEstudiar from './DondeEstudiar.jsx';
import IconoArea, { claseDeAcento } from './IconosArea.jsx';
import { TarjetaRuta } from './ListaRutas.jsx';
import Mascota from './Mascota.jsx';
import { ErrorHonesto } from './Piezas.jsx';

export const TODAS = 'todas';

/** Los tipos que hay en el catálogo (sin inventar ninguno), en orden alfabético. */
export const tiposDe = (datos) => [...new Set(datos.rutas.map((r) => r.catalogo.tipo))].sort((a, b) => a.localeCompare(b, 'es'));

/** Las rutas de un área, con el filtro de tipo. Conserva el orden del servidor (alfabético). */
export const rutasDeArea = (datos, area, tipo = TODAS) => datos.rutas.filter((r) => r.catalogo.area === area && (tipo === TODAS || r.catalogo.tipo === tipo));

const datosValidos = (d) => Boolean(d) && Array.isArray(d.areas) && Array.isArray(d.rutas);

/** La vista, sin estado propio (se puede probar sin navegador). */
export function VistaExplorar({ datos, error, area, tipo, modo, onArea, onTipo, onVolver, onReintentar, vista = 'areas', onVista, donde }) {
  const vistas = [
    ['areas', VISTA_AREAS],
    ['estudiar', VISTA_ESTUDIAR],
  ];
  return (
    <section className="explorar-vista" aria-label="Explorar qué hay">
      <p className="aviso" role="note">
        {TEXTO_EXPLORAR_AVISO}
      </p>
      <button type="button" className="boton secundario" onClick={onVolver}>
        {BOTON_VOLVER_EXPLORAR}
      </button>

      <div className="segmentado vistas" role="group" aria-label={ROTULO_VISTAS}>
        {vistas.map(([id, texto]) => (
          <button key={id} type="button" className="segmento segmento-vista" aria-pressed={vista === id} onClick={() => onVista?.(id)}>
            {vista === id && <span aria-hidden="true">✓ </span>}
            {texto}
          </button>
        ))}
      </div>

      {vista === 'estudiar' && (
        <>
          {donde}
          <button type="button" className="boton enlace" onClick={onVolver}>
            {BOTON_VOLVER_EXPLORAR}
          </button>
        </>
      )}
      {vista === 'areas' && (
        <>
          <ErrorHonesto error={error} onReintentar={onReintentar} />
          {!datos && !error && (
            <p className="pensando" role="status">
              {TEXTO_EXPLORAR_CARGANDO}
            </p>
          )}

          {datos && (
            <>
              <h2 className="titulo-seccion" id="explorar-areas">
                {ROTULO_EXPLORAR_AREAS}
              </h2>
              <div className="areas" role="group" aria-labelledby="explorar-areas">
                {datos.areas.map((a) => {
                  const elegida = a.nombre === area;
                  return (
                    <button key={a.nombre} type="button" className={`tarjeta area ${claseDeAcento(a.nombre)}`} aria-pressed={elegida} onClick={() => onArea(a.nombre)}>
                      {elegida && <span aria-hidden="true">✓ </span>}
                      <IconoArea area={a.nombre} />
                      <span className="area-texto">
                        <span className="area-nombre">{a.nombre}</span>
                        <span className="area-cantidad">{cantidadDeRutas(a.cantidad)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <h2 className="titulo-seccion" id="explorar-tipo">
                {ROTULO_EXPLORAR_TIPO}
              </h2>
              <div className="segmentado" role="group" aria-labelledby="explorar-tipo">
                {[TODAS, ...tiposDe(datos)].map((t) => (
                  <button key={t} type="button" className="segmento" aria-pressed={t === tipo} onClick={() => onTipo(t)}>
                    {t === tipo && <span aria-hidden="true">✓ </span>}
                    {t === TODAS ? FILTRO_TODAS : t}
                  </button>
                ))}
              </div>

              {area === null ? (
                <p className="nota">{TEXTO_EXPLORAR_ELIGE}</p>
              ) : (
                <div aria-live="polite">
                  <h2 className="titulo-seccion separado">{tituloRutasDeArea(area)}</h2>
                  {rutasDeArea(datos, area, tipo).length === 0 ? (
                    <div className="nosabe vacio-explorar">
                      <Mascota pose="pensando" tamano={96} />
                      <p>{TEXTO_EXPLORAR_VACIO}</p>
                    </div>
                  ) : (
                    <div className="rutas">
                      {rutasDeArea(datos, area, tipo).map((r) => (
                        <TarjetaRuta key={r.id} ruta={r} modo={modo} presupuesto={null} variante="catalogo" />
                      ))}
                    </div>
                  )}
                </div>
              )}
              <section className="donde-mirar" aria-labelledby="explorar-donde-mirar">
                <h2 className="titulo-seccion" id="explorar-donde-mirar">
                  {ROTULO_DONDE_MIRAR}
                </h2>
                <p className="suave">{TEXTO_DONDE_MIRAR}</p>
                <ul className="enlaces-externos">
                  {ENLACES_DONDE_MIRAR.map((e) => (
                    <li key={e.id}>
                      <a href={e.url} target="_blank" rel="noopener noreferrer">
                        <span className="enlace-texto">{e.texto}</span>
                        <span className="enlace-fuera">{TEXTO_SE_ABRE_FUERA}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
              <button type="button" className="boton enlace" onClick={onVolver}>
                {BOTON_VOLVER_EXPLORAR}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}

/** Pide el catálogo al entrar (una vez) y guarda solo lo que la persona está mirando (área y tipo), en memoria. */
export default function Explorar({ cargar, cargarUniversidades, modo, onVolver }) {
  const [vista, setVista] = useState('areas'); // «Por áreas» | «Dónde estudiar»: solo en memoria
  const [carga, setCarga] = useState({ datos: null, error: null });
  const [intento, setIntento] = useState(0);
  const [area, setArea] = useState(null);
  const [tipo, setTipo] = useState(TODAS);

  useEffect(() => {
    let vivo = true;
    setCarga({ datos: null, error: null });
    cargar()
      .then((d) => {
        if (!vivo) return;
        if (datosValidos(d)) setCarga({ datos: d, error: null });
        else setCarga({ datos: null, error: { mensaje: 'No pude entender la respuesta. Inténtalo de nuevo.' } });
      })
      .catch((e) => vivo && setCarga({ datos: null, error: { mensaje: e?.message || 'No pude cargar el catálogo. Inténtalo de nuevo.' } }));
    return () => {
      vivo = false;
    };
  }, [cargar, intento]);

  return (
    <VistaExplorar
      datos={carga.datos} error={carga.error} area={area} tipo={tipo} modo={modo} onArea={setArea} onTipo={setTipo} onVolver={onVolver} onReintentar={() => setIntento((i) => i + 1)}
      vista={vista} onVista={setVista} donde={<DondeEstudiar cargar={cargarUniversidades} />}
    />
  );
}
