import { useEffect } from 'react';
import { NOMBRE_GUIA } from '../nombre.js';
import Estrellas from './Estrellas.jsx';
import Mascota from './Mascota.jsx';

export const DURACION_INTRO_MS = 5200;

/** Las tres frases de la carga explicativa: para qué es el chat, antes de abrirlo. */
export const frasesIntro = (nombre) => [
  `${nombre ? `${nombre}, a` : 'A'}hora vas a conversar con ${NOMBRE_GUIA}.`,
  'Te hará unas preguntas cortas para conocerte mejor.',
  'Con eso te mostrará al menos 3 caminos. Tú decides.',
];

/** Carga explicativa (~5 s, con estrellas) entre el recorrido inicial y el chat. Se puede saltar con «Ya entendí». */
export default function Intro({ nombre, onFin }) {
  useEffect(() => {
    const t = setTimeout(onFin, DURACION_INTRO_MS);
    return () => clearTimeout(t);
  }, [onFin]);
  return (
    <div className="carga intro" role="status">
      <Estrellas />
      <div className="intro-contenido">
        <Mascota pose="celebrando" tamano={140} />
        <p className="carga-texto">Siguiendo las estrellas…</p>
        <ol className="frases-intro">
          {frasesIntro(nombre).map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ol>
        <button type="button" className="boton enlace enlace-cielo" onClick={onFin}>
          Ya entendí, vamos
        </button>
      </div>
    </div>
  );
}
