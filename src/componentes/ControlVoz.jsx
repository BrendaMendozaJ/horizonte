// «Responder con tu voz»: el micrófono y, junto a él, un botón ⓘ que despliega el aviso de voz COMPLETO (AVISO_VOZ, sin cambiar su redacción).
// Sin estado propio (sin hooks): quien lo usa guarda `microfono` y `infoAbierta`. El aviso siempre está en la página, solo se pliega.
import { AVISO_VOZ, ETIQUETA_INFO_VOZ } from '../textos.js';

const ICONO_INFO = (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 11v6" />
    <circle cx="12" cy="7.6" r="0.6" fill="currentColor" />
  </svg>
);

export default function ControlVoz({ microfono, ocupado, infoAbierta, onMicrofono, onAlternarInfo }) {
  return (
    <div className="voz-microfono">
      <div className="voz-fila">
        <button
          type="button"
          className={`boton secundario ancho${microfono === 'grabando' ? ' grabando' : ''}`}
          onClick={onMicrofono}
          disabled={ocupado || microfono === 'transcribiendo'}
          aria-pressed={microfono === 'grabando'}
        >
          {microfono === 'grabando' ? '⏹ Terminar de hablar' : microfono === 'transcribiendo' ? 'Escribiendo lo que dijiste…' : '🎤 Responder con tu voz'}
        </button>
        <button type="button" className="boton secundario boton-info" aria-label={ETIQUETA_INFO_VOZ} aria-expanded={infoAbierta} aria-controls="aviso-voz" onClick={onAlternarInfo}>
          {ICONO_INFO}
        </button>
      </div>
      <p id="aviso-voz" className="suave" hidden={!infoAbierta}>
        {AVISO_VOZ}
      </p>
    </div>
  );
}
