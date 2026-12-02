import { useEffect, useRef, useState } from 'react';
import { BOTON_MOSTRAR_PANEL, BOTON_OCULTAR_PANEL, BOTON_VOLVER_EXPLORAR, ETIQUETA_LADO_EXPLORAR, TEXTO_TU_LUGAR, esSimulado } from '../textos.js';
import Mascota from './Mascota.jsx';
import Paisaje from './Paisaje.jsx';
import { AvisoPrivacidad } from './Piezas.jsx';

const PASOS = ['Cuéntame', 'Rutas', 'Cómo llego', 'En casa'];

/** Banda que avisa que no hay IA real. Se muestra en TODAS las pantallas mientras el modo sea simulado. */
export function BandaModo({ modo }) {
  if (!esSimulado(modo)) return null;
  return (
    <p className="banda-prueba" role="status">
      <strong>Modo de prueba sin IA.</strong> Las respuestas salen de un guion fijo, no de una inteligencia artificial.
    </p>
  );
}

/**
 * `lugar` (solo en la barra lateral, mientras se explora): el paso donde estaba la persona. Es un botón que la devuelve ahí (onLugar).
 * Con `actual` null (explorando) ningún paso se marca como actual.
 */
function Pasos({ actual, lugar = null, onLugar }) {
  return (
    <ol className="pasos" aria-label="Pasos">
      {PASOS.map((nombre, i) => {
        if (lugar === i && onLugar) {
          return (
            <li key={nombre} className="lugar">
              <button type="button" className="paso-lugar" onClick={onLugar} aria-label={`${nombre} (${TEXTO_TU_LUGAR}): ${BOTON_VOLVER_EXPLORAR.toLowerCase()}`}>
                <span>{nombre}</span>
                <small className="tu-lugar">{TEXTO_TU_LUGAR}</small>
              </button>
            </li>
          );
        }
        return (
          <li key={nombre} className={actual !== null && i < actual ? 'hecho' : actual !== null && i > actual ? 'pendiente' : undefined} aria-current={i === actual ? 'step' : undefined}>
            {nombre}
            {actual !== null && i < actual && <span className="solo-lector"> (hecho)</span>}
            {actual !== null && i > actual && <span className="solo-lector"> (pendiente)</span>}
          </li>
        );
      })}
    </ol>
  );
}

// Brújula de «Explorar» (decorativa).
const BRUJULA = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9.5" />
    <path d="M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5z" />
  </svg>
);

/**
 * Banda de modo + cabecera corta con paisaje + pasos + contenido sobre fondo liso.
 * En pantallas de 900 px o más (solo CSS) pasa a barra lateral fija (Lucero, pasos y aviso) + contenido; esa barra no se ve en el celular.
 * `lateral` (opcional) es un panel a la derecha, solo visible en pantallas anchas.
 * `explorar` (opcional, solo se ve en la barra lateral): { activo, onEntrar, onSalir, lugar, desactivado }. Sin él, no hay grupo «Explorar».
 */
export default function Marco({ modo, titulo, paso, lateral, explorar, children }) {
  const encabezado = useRef(null);
  const [panelAbierto, setPanelAbierto] = useState(true); // solo importa en pantallas anchas: en el celular el panel no existe
  useEffect(() => {
    window.scrollTo?.(0, 0); // la pantalla nueva empieza arriba, no a media altura de la anterior
    encabezado.current?.focus(); // y el lector de pantalla empieza por el título
  }, []);
  return (
    <div className={lateral ? `pantalla marco con-lateral${panelAbierto ? '' : ' sin-panel'}` : 'pantalla marco'}>
      <BandaModo modo={modo} />
      <div className="lado">
        <Mascota pose={paso === 1 ? 'celebrando' : 'saludo'} tamano={150} />
        <p className="marca-lado">
          <strong>Horizonte</strong>
        </p>
        {((paso !== null && paso !== undefined) || explorar?.activo) && <Pasos actual={explorar?.activo ? null : paso} lugar={explorar?.activo ? explorar.lugar ?? null : null} onLugar={explorar?.onSalir} />}
        {explorar && (
          <div className="lado-explorar">
            <button type="button" className="lado-item" aria-current={explorar.activo ? 'page' : undefined} onClick={explorar.activo ? undefined : explorar.onEntrar} disabled={!explorar.activo && explorar.desactivado}>
              {BRUJULA}
              <span>{ETIQUETA_LADO_EXPLORAR}</span>
            </button>
          </div>
        )}
        <AvisoPrivacidad simulado={esSimulado(modo)} />
      </div>
      {/* data-paso: el cielo de la cabecera avanza con los pasos (solo CSS: degradado y posición del sol) */}
      <header className="cabecera" data-paso={paso ?? undefined}>
        <Paisaje />
        <div className="cabecera-texto">
          <strong>Horizonte</strong>
          <h1 ref={encabezado} tabIndex={-1}>
            {titulo}
          </h1>
        </div>
        {/* Control del panel «Esto entendí»: va en la cabecera (es un control de la pantalla, no un mensaje del chat) */}
        {lateral && (
          <div className="barra-panel">
            <button type="button" className="alternar-panel" aria-expanded={panelAbierto} aria-controls="panel-lateral" onClick={() => setPanelAbierto((v) => !v)}>
              {panelAbierto ? BOTON_OCULTAR_PANEL : BOTON_MOSTRAR_PANEL}
              <span aria-hidden="true" className="alternar-flecha">{panelAbierto ? '›' : '‹'}</span>
            </button>
          </div>
        )}
      </header>
      <main className="cuerpo">
        {paso !== null && paso !== undefined && <Pasos actual={paso} />}
        {children}
      </main>
      {lateral && (
        <aside className="der" id="panel-lateral" hidden={!panelAbierto}>
          {lateral}
        </aside>
      )}
    </div>
  );
}
