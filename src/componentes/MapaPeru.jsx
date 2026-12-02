// Mapa del Perú por departamentos: SVG en línea con la geometría de data/fuentes/peru-departamentos.json (Natural Earth, dominio público).
// Sin librerías de mapas, sin servicios externos y sin geolocalización. Sin estado propio: quien lo usa guarda la región elegida y la que se señala.
// Accesible: cada departamento es UN botón (la primera de sus formas lleva el foco; Lima tiene dos y se resaltan juntas). El Callao es diminuto:
// tiene su propio botón. El menú «¿Dónde quieres mirar?» hace lo mismo con teclado o lector de pantalla.
import GEOMETRIA from '../../data/fuentes/peru-departamentos.json';
import { ROTULO_MAPA, ROTULO_NORTE, ROTULO_OCEANO, cantidadDeUniversidades } from '../textos.js';

export const GEOMETRIA_PERU = GEOMETRIA;
const CALLAO = 'Callao';

/** Intensidad según la cantidad: 0 ninguna, 1 (1–2), 2 (3–4), 3 (5–9), 4 (10 o más). */
export const nivelDe = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4);

// Altura del Callao en el dibujo (en %), para poner su botón a la misma altura, sobre el mar.
const alturaDe = (nombre) => {
  const numeros = GEOMETRIA.deps.find((f) => f.nombre === nombre).d.match(/-?\d+(?:\.\d+)?/g).map(Number);
  const ys = numeros.filter((_, i) => i % 2 === 1);
  return Math.round(((Math.min(...ys) + Math.max(...ys)) / 2 / GEOMETRIA.h) * 1000) / 10;
};
export const ALTURA_DEL_CALLAO = alturaDe(CALLAO);

export default function MapaPeru({ cantidadDe, region, sobre = null, onRegion, onSobre }) {
  const vistos = new Set();
  const callao = cantidadDe(CALLAO);
  const señalar = (nombre) => () => onSobre?.(nombre);
  return (
    <div className="mapa-peru">
      <span className="mapa-mar" aria-hidden="true">
        {ROTULO_OCEANO}
      </span>
      <span className="mapa-norte" aria-hidden="true">
        {ROTULO_NORTE}
      </span>
      <div className="mapa-lienzo">
        <svg viewBox={`0 0 ${GEOMETRIA.w} ${GEOMETRIA.h}`} role="group" aria-label={ROTULO_MAPA}>
          {GEOMETRIA.deps.map((f, i) => {
            const primera = !vistos.has(f.id);
            vistos.add(f.id);
            const esBoton = primera && f.nombre !== CALLAO; // el botón del Callao es el de abajo
            const n = cantidadDe(f.nombre);
            const elegida = region === f.nombre;
            return (
              <path
                key={i}
                d={f.d}
                data-dep={f.id}
                className={`dep nivel-${nivelDe(n)}${elegida ? ' sel' : ''}${sobre === f.nombre ? ' hov' : ''}`}
                {...(esBoton ? { tabIndex: 0, role: 'button', 'aria-label': `${f.nombre}: ${cantidadDeUniversidades(n)}`, 'aria-pressed': elegida } : { 'aria-hidden': 'true' })}
                onClick={() => onRegion(f.nombre)}
                onKeyDown={
                  esBoton
                    ? (e) => {
                        if (e.key !== 'Enter' && e.key !== ' ') return;
                        e.preventDefault(); // Espacio no debe desplazar la página
                        onRegion(f.nombre);
                      }
                    : undefined
                }
                onMouseEnter={señalar(f.nombre)}
                onMouseLeave={señalar(null)}
                onFocus={esBoton ? señalar(f.nombre) : undefined}
                onBlur={esBoton ? señalar(null) : undefined}
              />
            );
          })}
        </svg>
        <button
          type="button"
          className={`boton-callao${region === CALLAO ? ' sel' : ''}`}
          style={{ top: `${ALTURA_DEL_CALLAO}%` }}
          aria-label={`${CALLAO}: ${cantidadDeUniversidades(callao)}`}
          aria-pressed={region === CALLAO}
          onClick={() => onRegion(CALLAO)}
          onMouseEnter={señalar(CALLAO)}
          onMouseLeave={señalar(null)}
          onFocus={señalar(CALLAO)}
          onBlur={señalar(null)}
        >
          {region === CALLAO && <span aria-hidden="true">✓ </span>}
          {CALLAO}
        </button>
      </div>
      <p className="mapa-etiqueta" aria-hidden="true">
        {sobre ? `${sobre} · ${cantidadDeUniversidades(cantidadDe(sobre))}` : ''}
      </p>
    </div>
  );
}
