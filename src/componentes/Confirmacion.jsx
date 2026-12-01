import { useState } from 'react';
import { TEXTO_ESPERA_RUTAS } from '../textos.js';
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
export default function Confirmacion({ etiquetas, perfil, ocupado, error, aviso, onCambiar, onConfirmar, onCorregir, onReintentar }) {
  const [nuevo, setNuevo] = useState('');
  const quitar = (campo, valor) => onCambiar({ ...perfil, [campo]: perfil[campo].filter((x) => x !== valor) });
  const quitarNota = (curso) => {
    const { [curso]: _quitada, ...resto } = perfil.notas;
    onCambiar({ ...perfil, notas: resto });
  };
  const agregar = () => {
    if (!nuevo || perfil.intereses.includes(nuevo)) return;
    onCambiar({ ...perfil, intereses: [...perfil.intereses, nuevo] });
    setNuevo('');
  };
  const cambiarPresupuesto = (valor) => {
    const n = Number(valor);
    onCambiar({ ...perfil, presupuesto: valor === '' || !Number.isFinite(n) ? null : Math.min(Math.max(Math.round(n), 0), MAX_PRESUPUESTO) });
  };
  const cambiarTexto = (campo, valor) => onCambiar({ ...perfil, [campo]: valor === '' ? null : valor });

  const disponibles = etiquetas.filter((e) => !perfil.intereses.includes(e));
  const sinIntereses = perfil.intereses.length + perfil.interesesLibres.length === 0;
  const notas = Object.entries(perfil.notas);

  return (
    <section aria-label="Esto entendí">
      <h2 className="titulo-seccion">Esto entendí</h2>
      <p>Revisa cada parte. Si algo no es cierto, quítalo o corrígelo. Sin tu confirmación no te muestro rutas.</p>

      <Grupo titulo="Lo que te interesa">
        {sinIntereses && <p className="suave">Todavía no tengo ningún interés tuyo. Agrega uno o vuelve al chat.</p>}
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
        <div className="agregar">
          <label htmlFor="nuevo-interes">Agregar un interés</label>
          <div className="fila">
            <select id="nuevo-interes" value={nuevo} onChange={(e) => setNuevo(e.target.value)}>
              <option value="">Elige uno…</option>
              {disponibles.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
            <button type="button" className="boton secundario" onClick={agregar} disabled={!nuevo}>
              Agregar
            </button>
          </div>
        </div>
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
        <p className="pensando" role="status">
          {TEXTO_ESPERA_RUTAS}
        </p>
      )}

      <div className="acciones">
        <button type="button" className="boton principal ancho" onClick={onConfirmar} disabled={ocupado || sinIntereses}>
          Sí, es correcto: ver mis rutas
        </button>
        <button type="button" className="boton secundario ancho" onClick={onCorregir} disabled={ocupado}>
          Quiero corregir en el chat
        </button>
      </div>
    </section>
  );
}
