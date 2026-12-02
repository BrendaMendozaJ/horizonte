import { useState } from 'react';
import paisaje from '../assets/horizonte.svg';
import { BOTON_EXPLORAR_PORTADA, esSimulado } from '../textos.js';
import { BandaModo } from './Marco.jsx';
import Mascota from './Mascota.jsx';
import { AvisoPrivacidad, ErrorHonesto } from './Piezas.jsx';

// Portada: UNA acción principal («Empezar»), centrada. Lo demás queda en segundo plano: «mirar primero» como enlace
// y el perfil de ejemplo plegado al pie (para quien solo quiere ver cómo funciona).
export default function Portada({ modo, ejemplos, ocupado, error, onEmpezar, onEjemplo, onReintentar, onExplorar }) {
  const [elegido, setElegido] = useState(ejemplos[0]?.id ?? '');
  return (
    <div className="pantalla">
      <BandaModo modo={modo} />
      <main className="cielo portada">
        <div className="cielo-contenido">
          <Mascota pose="saludo" tamano={200} />
          <p className="marca">
            <strong>Horizonte</strong>
          </p>
          <h1>
            Tu camino empieza con una <em>pregunta.</em>
          </h1>
          <p className="entradilla">Aunque en casa nadie conozca el proceso: explora al menos 3 rutas y entiende por qué aparece cada una.</p>

          <section className="llamado" aria-label="Empezar">
            <ErrorHonesto error={error} onReintentar={onReintentar} />
            <button type="button" className="boton principal grande empezar" onClick={onEmpezar} disabled={ocupado}>
              Empezar
            </button>
            {onExplorar && (
              <button type="button" className="boton enlace enlace-cielo" onClick={onExplorar} disabled={ocupado}>
                {BOTON_EXPLORAR_PORTADA}
              </button>
            )}
            <div className="aviso-portada">
              <AvisoPrivacidad simulado={esSimulado(modo)} />
            </div>
          </section>

          {ejemplos.length > 0 && (
            <details className="ejemplo-pie">
              <summary>¿Solo quieres ver cómo funciona? Usa un perfil de ejemplo</summary>
              <div className="ejemplo">
                <label htmlFor="ejemplo">Perfil de ejemplo</label>
                <select id="ejemplo" value={elegido} onChange={(e) => setElegido(e.target.value)}>
                  {ejemplos.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.id} · {e.grado} · {e.ciudad} (ficticio)
                    </option>
                  ))}
                </select>
                <button type="button" className="boton secundario ancho" disabled={ocupado} onClick={() => onEjemplo(ejemplos.find((e) => e.id === elegido))}>
                  Usar este perfil de ejemplo
                </button>
                <p className="suave">Son personas inventadas. No hay datos reales de nadie.</p>
              </div>
            </details>
          )}
        </div>
        <img className="paisaje" src={paisaje} alt="" />
      </main>
    </div>
  );
}
