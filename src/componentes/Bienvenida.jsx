import { useEffect, useRef, useState } from 'react';
import { detectarDatosPersonales } from '../../backend/dominio/privacidad.js';
import { hayRiesgoEnMensajes } from '../../backend/dominio/riesgo.js';
import { GRADOS, NOMBRE_GUIA, PLACEHOLDER_NOMBRE, TIPOS_DE_ESTUDIO, limpiarNombre } from '../nombre.js';
import { TARJETAS } from '../tarjetas.js';
import { BandaModo } from './Marco.jsx';
import Mascota from './Mascota.jsx';

const PASOS = 4; // nombre · intereses · año · qué estudiar
const NO_SE = 'Aún no lo sé';

/**
 * Recorrido inicial, ANTES del chat: pantallas centradas, una pregunta por pantalla.
 * Nombre y año se quedan en el navegador (no entran al perfil). Intereses (etiquetas de las tarjetas) y tipo de estudio sí van al perfil.
 */
export default function Bienvenida({ modo, onTerminar, onVolver, onRiesgo }) {
  const [paso, setPaso] = useState(0);
  const [nombreTexto, setNombreTexto] = useState('');
  const [nombre, setNombre] = useState(null);
  const [elegidas, setElegidas] = useState([]); // ids de tarjetas
  const [noSe, setNoSe] = useState(false);
  const [grado, setGrado] = useState(null);
  const [estudio, setEstudio] = useState(null);
  const [enMente, setEnMente] = useState('');
  const [aviso, setAviso] = useState(null);
  const titulo = useRef(null);
  useEffect(() => titulo.current?.focus(), [paso]);

  const ir = (n) => {
    setAviso(null);
    setPaso(n);
  };
  // Antes de usar cualquier texto escrito: señal de riesgo → ayuda fija; dato personal → se pide no escribirlo.
  const revisar = (t) => {
    if (hayRiesgoEnMensajes([{ rol: 'estudiante', texto: t }])) {
      onRiesgo();
      return false;
    }
    if (detectarDatosPersonales(t).length) {
      setAviso('Mejor no escribas datos como tu DNI, teléfono, correo, colegio o dirección. No hacen falta.');
      return false;
    }
    return true;
  };

  function guardarNombre(e, sinNombre = false) {
    e?.preventDefault();
    if (sinNombre) {
      setNombre(null);
      return ir(1);
    }
    const t = nombreTexto.trim();
    if (!t || !revisar(t)) return;
    setNombre(limpiarNombre(t));
    ir(1);
  }

  const alternar = (id) => {
    setNoSe(false);
    setElegidas((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  };

  function terminar(e) {
    e.preventDefault();
    const extra = enMente.trim();
    if (extra && !revisar(extra)) return;
    const tipo = estudio && estudio !== NO_SE ? estudio : null;
    const preferencia = [tipo, extra].filter(Boolean).join(': ') || null;
    const tarjetas = TARJETAS.filter((t) => elegidas.includes(t.id));
    const intereses = [...new Set(tarjetas.flatMap((t) => t.etiquetas))];
    onTerminar({
      nombre,
      grado,
      actividades: tarjetas.map((t) => t.texto),
      perfil: { intereses, interesesLibres: [], fortalezas: [], notas: {}, presupuesto: null, preferencia, preocupacion: null, confirmado: false },
    });
  }

  const quien = nombre ? `, ${nombre}` : '';
  const pantallas = [
    <form key="n" className="paso-bienvenida" onSubmit={guardarNombre}>
      <h1 ref={titulo} tabIndex={-1}>¡Hola! Soy {NOMBRE_GUIA}. ¿Cómo quieres que te diga?</h1>
      <p className="entradilla">Puede ser tu nombre o un apodo. Se queda solo en tu pantalla.</p>
      <label htmlFor="nombre" className="solo-lector">Tu nombre o apodo</label>
      <input id="nombre" className="campo-cielo" value={nombreTexto} maxLength={40} autoComplete="off" placeholder={PLACEHOLDER_NOMBRE} onChange={(e) => setNombreTexto(e.target.value)} />
      <button type="submit" className="boton principal grande" disabled={!nombreTexto.trim()}>Continuar</button>
      <button type="button" className="boton enlace enlace-cielo" onClick={() => guardarNombre(null, true)}>Prefiero no decirlo</button>
    </form>,
    <form key="i" className="paso-bienvenida" onSubmit={(e) => (e.preventDefault(), ir(2))}>
      <h1 ref={titulo} tabIndex={-1}>¿Qué te gusta hacer{quien}?</h1>
      <p className="entradilla">Elige todas las que quieras. No tiene que ver con notas: piensa en lo que disfrutas.</p>
      <ul className="opciones-bienvenida" aria-label="Actividades">
        {TARJETAS.map((t) => (
          <li key={t.id}>
            <button type="button" className="opcion" aria-pressed={elegidas.includes(t.id)} onClick={() => alternar(t.id)}>
              {t.texto}
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="opcion" aria-pressed={noSe} onClick={() => (setElegidas([]), setNoSe((v) => !v))}>
            {NO_SE}
          </button>
        </li>
      </ul>
      <button type="submit" className="boton principal grande" disabled={!elegidas.length && !noSe}>Continuar</button>
    </form>,
    <div key="g" className="paso-bienvenida">
      <h1 ref={titulo} tabIndex={-1}>¿En qué año estás?</h1>
      <ul className="opciones-bienvenida una-columna" aria-label="Año">
        {GRADOS.map((g) => (
          <li key={g.id}>
            <button type="button" className="opcion" aria-pressed={grado === g.id} onClick={() => (setGrado(g.id), ir(3))}>
              {g.texto}
            </button>
          </li>
        ))}
      </ul>
    </div>,
    <form key="e" className="paso-bienvenida" onSubmit={terminar}>
      <h1 ref={titulo} tabIndex={-1}>¿Qué te gustaría estudiar?</h1>
      <ul className="opciones-bienvenida una-columna" aria-label="Tipo de estudio">
        {TIPOS_DE_ESTUDIO.map((t) => (
          <li key={t}>
            <button type="button" className="opcion" aria-pressed={estudio === t} onClick={() => setEstudio(t)}>
              {t}
            </button>
          </li>
        ))}
      </ul>
      <label htmlFor="en-mente" className="etiqueta-cielo">¿Alguna carrera en mente? (opcional)</label>
      <input id="en-mente" className="campo-cielo" value={enMente} maxLength={80} autoComplete="off" placeholder="Por ejemplo: diseño gráfico" onChange={(e) => setEnMente(e.target.value)} />
      <button type="submit" className="boton principal grande" disabled={!estudio}>Listo</button>
    </form>,
  ];

  return (
    <div className="pantalla">
      <BandaModo modo={modo} />
      <main className="cielo bienvenida">
        <div className="cielo-contenido">
          <Mascota pose="saludo" tamano={120} />
          <ol className="avance-bienvenida" aria-label={`Paso ${paso + 1} de ${PASOS}`}>
            {Array.from({ length: PASOS }, (_, i) => (
              <li key={i} className={i <= paso ? 'hecho' : ''} aria-current={i === paso ? 'step' : undefined} />
            ))}
          </ol>
          {pantallas[paso]}
          {aviso && (
            <p className="aviso-cielo" role="alert">
              {aviso}
            </p>
          )}
          <button type="button" className="boton enlace enlace-cielo atras-bienvenida" onClick={() => (paso === 0 ? onVolver() : ir(paso - 1))}>
            ← Atrás
          </button>
        </div>
      </main>
    </div>
  );
}
