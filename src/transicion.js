// Transición portada → chat (propuesta 3, docs/PROPUESTA-TRANSICION.md): Lucero «viaja» de la portada al avatar del primer mensaje
// y el cielo se encoge hasta ser la cabecera. Usa la View Transitions API del navegador (sin librerías).
// Sin la API (Safari antiguo, Firefox) o con «reducir movimiento», el cambio es instantáneo, como antes: nada se rompe.
import { flushSync } from 'react-dom';

/** Ejecuta `cambio` (que actualiza el estado de React) dentro de una transición de vista, si se puede. */
export function conTransicion(cambio, { doc = globalThis.document, win = globalThis.window } = {}) {
  const reducir = win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc?.startViewTransition || reducir) return cambio();
  // flushSync: React debe pintar la pantalla nueva DENTRO de la captura, no después.
  doc.startViewTransition(() => flushSync(cambio));
}
