// «Dónde estudiar»: universidades licenciadas por la Sunedu, por región. Mapa del Perú propio (MapaPeru: SVG en línea, sin servicios externos ni
// geolocalización) y, como alternativa para teclado y lector de pantalla, un menú «¿Dónde quieres mirar?».
// PRIVACIDAD: la región elegida es solo estado de la pantalla. No se guarda, no va en la dirección, no se envía a ningún servidor ni al modelo.
// La lista se pide UNA vez, al entrar a la vista. No dice qué carreras tiene cada universidad: para eso se enlaza a TUNI.pe.
import { useEffect, useState } from 'react';
import { DEPARTAMENTOS, NOMBRES_DE_DEPARTAMENTOS } from '../departamentos.js';
import {
  AVISO_UNIVERSIDADES,
  ENLACES_DONDE_MIRAR,
  ENLACE_CARRERAS_TUNI,
  ETIQUETA_REGION,
  NIVELES_DEL_MAPA,
  OPCION_ELEGIR_REGION,
  ROTULO_LICENCIADA,
  ROTULO_PROVINCIA,
  ROTULO_SIN_REGION,
  TEXTO_CARGANDO_UNIVERSIDADES,
  TEXTO_ELIGE_REGION,
  TEXTO_LEYENDA_MAPA,
  TEXTO_REGION_VACIA,
  TEXTO_SE_ABRE_FUERA,
  TEXTO_SIN_REGION,
  cantidadDeUniversidades,
  segunLaPagina,
  tituloUniversidadesDe,
} from '../textos.js';
import MapaPeru, { nivelDe } from './MapaPeru.jsx';
import Mascota from './Mascota.jsx';
import { ErrorHonesto } from './Piezas.jsx';

export const SIN_REGION = 'sin-region'; // filas cuyo «departamento» en la página no es ninguno de los 25 (no se corrigen)
const URL_TUNI = ENLACES_DONDE_MIRAR.find((e) => e.id === 'tuni').url;
const EN_ORDEN = [...DEPARTAMENTOS].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Las universidades de una región (o las sin región clara), en el orden del servidor. */
export const universidadesDe = (datos, region) =>
  datos.universidades.filter((u) => (region === SIN_REGION ? !NOMBRES_DE_DEPARTAMENTOS.includes(u.departamento) : u.departamento === region));

export { nivelDe };
export const fechaLegible = (fecha) => fecha.replaceAll('-', '/');

function Universidad({ u, sinRegion }) {
  return (
    <li className="universidad">
      <h3>{u.nombre}</h3>
      <p>
        <span className="dato dato-tipo">{u.gestion}</span>
      </p>
      <p>{sinRegion ? segunLaPagina(u.departamento, u.provincia) : `${ROTULO_PROVINCIA}: ${u.provincia}`}</p>
      <p>
        {ROTULO_LICENCIADA}: {fechaLegible(u.fechaLicenciamiento)}
      </p>
      <a className="enlace-tuni" href={URL_TUNI} target="_blank" rel="noopener noreferrer">
        <span className="enlace-texto">{ENLACE_CARRERAS_TUNI}</span>
        <span className="solo-lector"> ({u.nombre})</span>
        <span className="enlace-fuera">{TEXTO_SE_ABRE_FUERA}</span>
      </a>
    </li>
  );
}

/** La vista, sin estado propio (se puede probar sin navegador). */
export function VistaDondeEstudiar({ datos, error, region, sobre, onRegion, onSobre, onReintentar }) {
  const sinRegion = datos ? universidadesDe(datos, SIN_REGION) : [];
  const lista = datos && region ? universidadesDe(datos, region) : [];
  return (
    <div className="donde-estudiar">
      <p className="aviso" role="note">
        {AVISO_UNIVERSIDADES}
      </p>
      <ErrorHonesto error={error} onReintentar={onReintentar} />
      {!datos && !error && (
        <p className="pensando" role="status">
          {TEXTO_CARGANDO_UNIVERSIDADES}
        </p>
      )}

      {datos && (
        <div className="donde-columnas">
          <div className="donde-mapa">
            <MapaPeru cantidadDe={(nombre) => universidadesDe(datos, nombre).length} region={region} sobre={sobre} onRegion={onRegion} onSobre={onSobre} />
            <ul className="mapa-leyenda">
              {NIVELES_DEL_MAPA.map((texto, nivel) => (
                <li key={texto}>
                  <span className={`muestra nivel-${nivel}`} aria-hidden="true" />
                  {texto}
                </li>
              ))}
            </ul>
            <p className="suave">{TEXTO_LEYENDA_MAPA}</p>
          </div>

          <div className="donde-panel">
            <div className="campo">
              <label htmlFor="region">{ETIQUETA_REGION}</label>
              <select id="region" value={region ?? ''} onChange={(e) => onRegion(e.target.value || null)}>
                <option value="">{OPCION_ELEGIR_REGION}</option>
                {EN_ORDEN.map((d) => (
                  <option key={d.nombre} value={d.nombre}>
                    {`${d.nombre} (${universidadesDe(datos, d.nombre).length})`}
                  </option>
                ))}
                {sinRegion.length > 0 && <option value={SIN_REGION}>{`${ROTULO_SIN_REGION} (${sinRegion.length})`}</option>}
              </select>
            </div>
            {sinRegion.length > 0 && (
              <button type="button" className="boton secundario ancho boton-sin-region" aria-pressed={region === SIN_REGION} onClick={() => onRegion(SIN_REGION)}>
                {`${ROTULO_SIN_REGION} (${sinRegion.length})`}
              </button>
            )}

            <div className="donde-lista" aria-live="polite">
              {!region ? (
                <p className="nota">{TEXTO_ELIGE_REGION}</p>
              ) : (
                <>
                  <h2 className="titulo-seccion">{region === SIN_REGION ? ROTULO_SIN_REGION : tituloUniversidadesDe(region)}</h2>
                  {region === SIN_REGION && <p className="suave">{TEXTO_SIN_REGION}</p>}
                  {lista.length === 0 ? (
                    <div className="nosabe vacio-explorar">
                      <Mascota pose="pensando" tamano={96} />
                      <p>{TEXTO_REGION_VACIA}</p>
                    </div>
                  ) : (
                    <>
                      <p className="suave">{cantidadDeUniversidades(lista.length)}</p>
                      <ul className="universidades">
                        {lista.map((u) => (
                          <Universidad key={u.nombre} u={u} sinRegion={region === SIN_REGION} />
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const datosValidos = (d) => Boolean(d) && Array.isArray(d.universidades);

/** Pide la lista al entrar (una vez) y guarda la región elegida SOLO en memoria. */
export default function DondeEstudiar({ cargar }) {
  const [carga, setCarga] = useState({ datos: null, error: null });
  const [intento, setIntento] = useState(0);
  const [region, setRegion] = useState(null);
  const [sobre, setSobre] = useState(null); // la región señalada con el ratón o el foco (solo para resaltarla)

  useEffect(() => {
    let vivo = true;
    setCarga({ datos: null, error: null });
    cargar()
      .then((d) => {
        if (!vivo) return;
        if (datosValidos(d)) setCarga({ datos: d, error: null });
        else setCarga({ datos: null, error: { mensaje: 'No pude entender la respuesta. Inténtalo de nuevo.' } });
      })
      .catch((e) => vivo && setCarga({ datos: null, error: { mensaje: e?.message || 'No pude cargar la lista. Inténtalo de nuevo.' } }));
    return () => {
      vivo = false;
    };
  }, [cargar, intento]);

  return <VistaDondeEstudiar datos={carga.datos} error={carga.error} region={region} sobre={sobre} onRegion={setRegion} onSobre={setSobre} onReintentar={() => setIntento((i) => i + 1)} />;
}
