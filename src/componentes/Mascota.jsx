// Lucero, la mascota: UNA sola imagen (src/assets/mascota/lucero.webp) para las tres poses. Las capas y el CSS siguen docs/maqueta-lucero.html.
// Todo el movimiento es CSS (sin librerías ni GIF) y se apaga con prefers-reduced-motion. Es decorativa: alt vacío y aria-hidden.
// Si la imagen falta o no carga, se ve el marcador (círculo dorado con dos ojos) y la app sigue igual.
// Sin hooks: se puede probar sin navegador.

export const POSES = ['saludo', 'pensando', 'celebrando'];
const TAMANO_INICIAL = 96;
const TAMANO_MIN = 24;
const TAMANO_MAX = 320;
const COMPACTA_HASTA = 140; // las Lucero chicas llevan menos niebla y no llevan puntitos (como en la maqueta, pantalla «No sé»)

// La imagen, si está en la carpeta (si no, {}). Vite la resuelve al compilar.
const ARCHIVOS = import.meta.glob('../assets/mascota/lucero.webp', { eager: true, query: '?url', import: 'default' });

/** Dirección de lucero.webp, o null si no hay archivo. `archivos` es un objeto { '.../lucero.webp': dirección }. */
export function urlDeLucero(archivos = ARCHIVOS) {
  const clave = Object.keys(archivos).find((k) => k.split('/').pop() === 'lucero.webp');
  return clave ? String(archivos[clave]) : null;
}

/** Tamaño en px, entre 24 y 320; si no es un número, 96. */
export function tamanoValido(tamano) {
  const n = Number(tamano);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.max(Math.round(n), TAMANO_MIN), TAMANO_MAX) : TAMANO_INICIAL;
}

/** Si la imagen no carga: la oculta y muestra el marcador que va a su lado. */
export function alFallarLaImagen(e) {
  const img = e?.currentTarget;
  if (!img) return;
  img.style.display = 'none';
  img.parentElement?.querySelector?.('.mascota-marcador')?.classList.remove('oculto');
}

// Marcador: dos ojos y una boca que cambian un poco con la pose (sin texto; los colores los pone el CSS).
const OJOS = {
  saludo: [<circle key="i" className="mascota-ojo" cx="36" cy="44" r="6" />, <circle key="d" className="mascota-ojo" cx="64" cy="44" r="6" />],
  pensando: [<circle key="i" className="mascota-ojo" cx="39" cy="39" r="6" />, <circle key="d" className="mascota-ojo" cx="67" cy="39" r="6" />],
  celebrando: [<path key="i" className="mascota-trazo" d="M29 47Q36 36 43 47" />, <path key="d" className="mascota-trazo" d="M57 47Q64 36 71 47" />],
};
const BOCA = {
  saludo: <path className="mascota-trazo" d="M36 64Q50 76 64 64" />,
  pensando: <path className="mascota-trazo" d="M42 68H60" />,
  celebrando: <path className="mascota-boca" d="M33 60Q50 86 67 60Z" />,
};

function Marcador({ pose, oculto }) {
  return (
    <svg className={oculto ? 'mascota-marcador oculto' : 'mascota-marcador'} viewBox="0 0 100 100" focusable="false" aria-hidden="true">
      <circle className="mascota-cuerpo" cx="50" cy="50" r="46" />
      {OJOS[pose]}
      {BOCA[pose]}
    </svg>
  );
}

// Confeti de la celebración: 10 papelitos que salen en círculo, UNA sola vez (ángulo y distancia como en la maqueta).
const CONFETI = [
  [0, 90], [36, 96], [72, 84], [108, 92], [144, 88], [180, 96], [216, 84], [252, 92], [288, 88], [324, 94],
];
const Chispa = ({ n }) => <span className={`chispa c${n}`} />;

export default function Mascota({ pose = 'saludo', tamano = TAMANO_INICIAL, decorativa = true, descripcion = '', archivos = ARCHIVOS }) {
  const p = POSES.includes(pose) ? pose : 'saludo';
  const lado = tamanoValido(tamano);
  const url = urlDeLucero(archivos);
  const compacta = lado < COMPACTA_HASTA;
  const accesible = decorativa ? { 'aria-hidden': 'true' } : { role: 'img', 'aria-label': descripcion };

  return (
    <div className={`lucero mascota pose-${p}`} data-pose={p} data-origen={url ? 'imagen' : 'marcador'} style={{ '--s': `${lado}px` }} {...accesible}>
      <div className="aura" />
      <div className="mover">
        {url && <img src={url} alt="" onError={alFallarLaImagen} />}
        <Marcador pose={p} oculto={Boolean(url)} />
      </div>
      {p === 'saludo' && [1, 2, 3, 4].map((n) => <Chispa key={n} n={n} />)}
      {p === 'pensando' && (
        <>
          <span className="niebla n1" />
          <span className="niebla n2" />
          {!compacta && <span className="niebla n3" />}
          {!compacta && (
            <span className="puntos">
              <i />
              <i />
              <i />
            </span>
          )}
        </>
      )}
      {p === 'celebrando' && (
        <>
          {[1, 2, 4].map((n) => <Chispa key={n} n={n} />)}
          <span className="confeti">
            {CONFETI.map(([a, d]) => (
              <i key={a} style={{ '--a': `${a}deg`, '--d': `${d}px` }} />
            ))}
          </span>
        </>
      )}
    </div>
  );
}
