// Espacio para la mascota. Si existe src/assets/mascota/<pose>.svg lo muestra; si no, un marcador (círculo dorado con dos ojos)
// para que la app no se rompa mientras llega el dibujo. Es decorativa: alt vacío y aria-hidden (salvo que se diga lo contrario).

export const POSES = ['saludo', 'pensando', 'celebrando'];
const TAMANO_INICIAL = 96;
const TAMANO_MIN = 24;
const TAMANO_MAX = 320;

// Los archivos que haya en la carpeta (puede estar vacía: entonces es {}). Vite los resuelve al compilar.
const ARCHIVOS = import.meta.glob('../assets/mascota/*.svg', { eager: true, query: '?url', import: 'default' });

/** Dirección del dibujo de esa pose, o null si no hay archivo. `archivos` es un objeto { '.../<pose>.svg': dirección }. */
export function urlDePose(pose, archivos = ARCHIVOS) {
  const clave = Object.keys(archivos).find((k) => k.split('/').pop() === `${pose}.svg`);
  return clave ? String(archivos[clave]) : null;
}

/** Tamaño en px, entre 24 y 320; si no es un número, 96. */
export function tamanoValido(tamano) {
  const n = Number(tamano);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.max(Math.round(n), TAMANO_MIN), TAMANO_MAX) : TAMANO_INICIAL;
}

// Marcador: dos ojos y una boca que cambian un poco con la pose (sin texto, sin colores sueltos: los pone el CSS).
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

export default function Mascota({ pose = 'saludo', tamano = TAMANO_INICIAL, decorativa = true, descripcion = '', archivos = ARCHIVOS }) {
  const p = POSES.includes(pose) ? pose : 'saludo';
  const lado = tamanoValido(tamano);
  const url = urlDePose(p, archivos);
  const clase = `mascota mascota-${p}`;

  if (url) {
    return <img className={clase} data-pose={p} data-origen="archivo" src={url} alt={decorativa ? '' : descripcion} width={lado} height={lado} aria-hidden={decorativa ? 'true' : undefined} />;
  }
  return (
    <svg className={clase} data-pose={p} data-origen="marcador" viewBox="0 0 100 100" width={lado} height={lado} {...(decorativa ? { 'aria-hidden': 'true', focusable: 'false' } : { role: 'img', 'aria-label': descripcion })}>
      <circle className="mascota-cuerpo" cx="50" cy="50" r="46" />
      {OJOS[p]}
      {BOCA[p]}
    </svg>
  );
}
