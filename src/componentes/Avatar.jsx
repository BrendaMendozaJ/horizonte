// Avatar de Horizonte en el chat: la cara de Lucero recortada en un círculo azul con borde dorado (el recorte lo hace el CSS: tamaño 240 %, posición 50 % 33 %).
// `late`: late (el brillo del borde sube y baja) mientras Horizonte responde. Decorativo. Sin imagen queda el círculo azul, sin romper nada.
import { urlDeLucero } from './Mascota.jsx';

export default function Avatar({ late = false, archivos }) {
  const url = archivos === undefined ? urlDeLucero() : urlDeLucero(archivos);
  return <span className={late ? 'avatar late' : 'avatar'} aria-hidden="true" style={url ? { backgroundImage: `url(${url})` } : undefined} />;
}
