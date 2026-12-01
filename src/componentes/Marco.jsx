import { useEffect, useRef } from 'react';
import paisaje from '../assets/horizonte.svg';
import { esSimulado } from '../textos.js';

const PASOS = ['Cuéntame', 'Rutas', 'Cómo llego', 'En casa'];
const PRIMER_PASO_SIN_CONSTRUIR = 2; // "Cómo llego" y "En casa" llegan en R4

/** Banda que avisa que no hay IA real. Se muestra en TODAS las pantallas mientras el modo sea simulado. */
export function BandaModo({ modo }) {
  if (!esSimulado(modo)) return null;
  return (
    <p className="banda-prueba" role="status">
      <strong>Modo de prueba sin IA.</strong> Las respuestas salen de un guion fijo, no de una inteligencia artificial.
    </p>
  );
}

function Pasos({ actual }) {
  return (
    <ol className="pasos" aria-label="Pasos">
      {PASOS.map((nombre, i) => (
        <li key={nombre} className={i < actual ? 'hecho' : i > actual ? 'pendiente' : undefined} aria-current={i === actual ? 'step' : undefined}>
          {nombre}
          {i >= PRIMER_PASO_SIN_CONSTRUIR && <span className="solo-lector"> (todavía no disponible)</span>}
        </li>
      ))}
    </ol>
  );
}

/** Banda de modo + cabecera corta con paisaje + pasos + contenido sobre fondo liso. */
export default function Marco({ modo, titulo, paso, children }) {
  const encabezado = useRef(null);
  useEffect(() => {
    encabezado.current?.focus(); // al cambiar de pantalla, el lector de pantalla empieza por el título
  }, []);
  return (
    <div className="pantalla">
      <BandaModo modo={modo} />
      <header className="cabecera">
        <img className="paisaje" src={paisaje} alt="" />
        <div className="cabecera-texto">
          <strong>Horizonte</strong>
          <h1 ref={encabezado} tabIndex={-1}>
            {titulo}
          </h1>
        </div>
      </header>
      <main className="cuerpo">
        {paso !== null && paso !== undefined && <Pasos actual={paso} />}
        {children}
      </main>
    </div>
  );
}
