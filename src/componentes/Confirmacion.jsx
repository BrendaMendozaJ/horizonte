import { useState } from 'react';
import { proponerEtiquetas } from '../../backend/dominio/propuestas.js';
import { perfilSinDatos } from '../../backend/dominio/sinDatos.js';
import { BOTON_IDEAS, BOTON_RUTAS, ENLACE_EXPLORAR, TEXTO_CONFIRMAR_VACIO, TEXTO_ESPERA_RUTAS } from '../textos.js';
import { TARJETAS } from '../tarjetas.js';
import Actividades, { alternarEtiqueta, alternarTarjeta } from './Actividades.jsx';
import Mascota from './Mascota.jsx';
import { AvisoDato, ErrorHonesto, Etiqueta } from './Piezas.jsx';

const MAX_PRESUPUESTO = 100000;

function Grupo({ titulo, ayuda, children }) {
  return (
    <div className="bloque">
      <span className="rotulo">{titulo}</span>
      {ayuda && <p className="suave">{ayuda}</p>}
      {children}
    </div>
  );
}

/** "Esto entendí": la puerta. El estudiante revisa y corrige; sin confirmar no hay rutas. */
export default function Confirmacion({ etiquetas, perfil, ocupado, error, aviso, onCambiar, onConfirmar, onCorregir, onReintentar, onExplorar }) {
  const [verTodas, setVerTodas] = useState(false);
  const quitar = (campo, valor) => onCambiar({ ...perfil, [campo]: perfil[campo].filter((x) => x !== valor) });
  const quitarNota = (curso) => {
    const { [curso]: _quitada, ...resto } = perfil.notas;
    onCambiar({ ...perfil, notas: resto });
  };
  const cambiarPresupuesto = (valor) => {
    const n = Number(valor);
    onCambiar({ ...perfil, presupuesto: valor === '' || !Number.isFinite(n) ? null : Math.min(Math.max(Math.round(n), 0), MAX_PRESUPUESTO) });
  };
  const cambiarTexto = (campo, valor) => onCambiar({ ...perfil, [campo]: valor === '' ? null : valor });

  const sinIntereses = perfil.intereses.length + perfil.interesesLibres.length === 0;
  const notas = Object.entries(perfil.notas);
  // Propuestas del código para lo escrito con sus palabras ("videos" → "medios"). Solo se suman si el estudiante las toca.
  const propuestas = proponerEtiquetas(perfil, etiquetas);

  return (
    <section aria-label="Esto entendí">
      <h2 className="titulo-seccion">Esto entendí</h2>
      <p>Revisa cada parte. Si algo no es cierto, quítalo o corrígelo. Sin tu confirmación no te muestro rutas.</p>

      <Grupo titulo="Lo que te interesa">
        {sinIntereses && (
          <div className="nosabe">
            <Mascota pose="pensando" tamano={112} />
            <div>
              <p>{TEXTO_CONFIRMAR_VACIO}</p>
              {onExplorar && (
                <button type="button" className="boton enlace" onClick={onExplorar} disabled={ocupado}>
                  {ENLACE_EXPLORAR}
                </button>
              )}
            </div>
          </div>
        )}
        <ul className="etiquetas">
          {perfil.intereses.map((x) => (
            <Etiqueta key={x} texto={x} onQuitar={() => quitar('intereses', x)} />
          ))}
          {perfil.interesesLibres.map((x) => (
            <Etiqueta key={x} texto={x} suave onQuitar={() => quitar('interesesLibres', x)} />
          ))}
        </ul>
        {perfil.interesesLibres.length > 0 && (
          <p className="suave">Las que tienen borde punteado las escribiste con tus palabras: no se usan para buscar rutas, pero sí salen en tu hoja para casa.</p>
        )}
        {propuestas.length > 0 && (
          <div className="propuestas" aria-label="Temas parecidos a lo que escribiste">
            <p>Lo que escribiste se parece a estos temas del catálogo. Súmalos solo si te representan:</p>
            <ul className="etiquetas">
              {propuestas.map((p) => (
                <li key={p.etiqueta}>
                  <button type="button" className="boton sugerencia" onClick={() => onCambiar({ ...perfil, intereses: [...perfil.intereses, p.etiqueta] })} aria-label={`Sumar ${p.etiqueta}, parecido a ${p.desde}`}>
                    + {p.etiqueta} <span className="suave">(por «{p.desde}»)</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Actividades tarjetas={TARJETAS} todas={etiquetas} elegidas={perfil.intereses} verTodas={verTodas} onAlternarTarjeta={(t) => onCambiar(alternarTarjeta(perfil, t))} onAlternarEtiqueta={(e) => onCambiar(alternarEtiqueta(perfil, e))} onVerTodas={() => setVerTodas((v) => !v)} />
      </Grupo>

      <Grupo titulo="Cursos y notas">
        {notas.length === 0 && <p className="suave">No me diste notas. Está bien: son opcionales.</p>}
        <ul className="etiquetas">
          {notas.map(([curso, nota]) => (
            <Etiqueta key={curso} texto={`${curso}: ${nota}`} onQuitar={() => quitarNota(curso)} />
          ))}
        </ul>
      </Grupo>

      <Grupo titulo="Lo que se te da bien">
        {perfil.fortalezas.length === 0 && <p className="suave">No dijiste nada por ahora.</p>}
        <ul className="etiquetas">
          {perfil.fortalezas.map((x) => (
            <Etiqueta key={x} texto={x} suave onQuitar={() => quitar('fortalezas', x)} />
          ))}
        </ul>
      </Grupo>

      <Grupo titulo="Datos opcionales">
        <div className="campo">
          <label htmlFor="presupuesto">Cuánto podrían pagar al mes, en soles (opcional)</label>
          <input id="presupuesto" type="number" inputMode="numeric" min="0" max={MAX_PRESUPUESTO} step="50" value={perfil.presupuesto ?? ''} onChange={(e) => cambiarPresupuesto(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="preferencia">Qué prefieres (opcional). Por ejemplo: universidad o programa técnico.</label>
          <input id="preferencia" type="text" maxLength={120} value={perfil.preferencia ?? ''} onChange={(e) => cambiarTexto('preferencia', e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="preocupacion">Qué te preocupa (opcional)</label>
          <input id="preocupacion" type="text" maxLength={200} value={perfil.preocupacion ?? ''} onChange={(e) => cambiarTexto('preocupacion', e.target.value)} />
        </div>
      </Grupo>

      <AvisoDato aviso={aviso} />
      <ErrorHonesto error={error} onReintentar={onReintentar} />
      {ocupado && (
        <div className="espera">
          <Mascota pose="pensando" tamano={200} />
          <p className="pensando" role="status">
            {TEXTO_ESPERA_RUTAS}
          </p>
          <svg viewBox="0 0 260 40" aria-hidden="true" focusable="false">
            <path className="camino-punteado" d="M4 30 C50 6 90 38 130 20 S210 4 256 18" />
          </svg>
          <div className="cinta" aria-hidden="true" />
        </div>
      )}

      <div className="acciones">
        <button type="button" className="boton principal ancho" onClick={onConfirmar} disabled={ocupado}>
          {perfilSinDatos(perfil) ? BOTON_IDEAS : BOTON_RUTAS}
        </button>
        <button type="button" className="boton secundario ancho" onClick={onCorregir} disabled={ocupado}>
          Quiero corregir en el chat
        </button>
      </div>
    </section>
  );
}
