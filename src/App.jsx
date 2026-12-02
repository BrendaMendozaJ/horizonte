import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import Chat from './componentes/Chat.jsx';
import Confirmacion from './componentes/Confirmacion.jsx';
import Explorar from './componentes/Explorar.jsx';
import ComoLlego from './componentes/ComoLlego.jsx';
import HojaCasa from './componentes/HojaCasa.jsx';
import ListaRutas from './componentes/ListaRutas.jsx';
import Marco from './componentes/Marco.jsx';
import { ErrorHonesto } from './componentes/Piezas.jsx';
import Portada from './componentes/Portada.jsx';
import Riesgo from './componentes/Riesgo.jsx';
import { obtenerCatalogo, obtenerUniversidades } from './api.js';
import { crearControlador, preguntaParaContarMas } from './controlador.js';
import { estadoInicial, reducir } from './flujo.js';
import { conTransicion } from './transicion.js';
import { TITULO_EXPLORAR } from './textos.js';
import { saludoDeLumi } from './nombre.js';
import Bienvenida from './componentes/Bienvenida.jsx';
import Estrellas from './componentes/Estrellas.jsx';
import Intro from './componentes/Intro.jsx';

const sinAccion = () => {};
const ESPERA_MINIMA_CARGA_MS = 1200; // la primera carga se ve al menos esto: si no, termina antes de que caiga una estrella
// Paso de la barra lateral donde estaba la persona al empezar a explorar («tu lugar»). Desde la portada no hay paso.
const LUGAR_EN_LOS_PASOS = { chat: 0, confirmar: 0, rutas: 1 };

// Une las pantallas con la lógica: flujo.js decide los pasos y controlador.js habla con la API.
export default function App() {
  const [estado, dispatch] = useReducer(reducir, estadoInicial);
  const { paso, modo, ocupado, error, perfil } = estado;

  const ultimo = useRef(estado);
  ultimo.current = estado;
  const { cargar, terminarBienvenida, enviar, confirmar, reintentar, reiniciar, contarMas } = useMemo(
    () => crearControlador({ dispatch, leer: () => ultimo.current, esperaMinimaMs: ESPERA_MINIMA_CARGA_MS }),
    [],
  );
  useEffect(() => {
    cargar();
  }, [cargar]);
  const explorar = () => dispatch({ tipo: 'explorar' }); // «Explorar qué hay»: mirar el catálogo sin responder nada (el reductor lo ignora si hay una petición en curso)
  const entradaExplorar = { activo: false, onEntrar: explorar, desactivado: ocupado }; // grupo «Explorar» de la barra lateral (escritorio)
  const finIntro = useCallback(() => conTransicion(() => dispatch({ tipo: 'intro_fin' })), []); // Lumi «viaja» de la carga al primer mensaje del chat

  switch (paso) {
    case 'cargando':
      return (
        <div className="carga" role="status">
          <Estrellas />
          <p className="carga-texto">Siguiendo las estrellas…</p>
        </div>
      );
    case 'bienvenida':
      return <Bienvenida modo={modo} onTerminar={terminarBienvenida} onVolver={() => dispatch({ tipo: 'bienvenida_volver' })} onRiesgo={() => dispatch({ tipo: 'riesgo' })} />;
    case 'intro':
      return <Intro nombre={estado.nombre} onFin={finIntro} />;
    case 'sin_servidor':
      return (
        <Marco key={paso} modo={modo} titulo="No pude conectar" paso={null}>
          <ErrorHonesto error={error} onReintentar={reintentar} />
        </Marco>
      );
    case 'portada':
      return <Portada modo={modo} ejemplos={estado.ejemplos} ocupado={ocupado} error={error} onEmpezar={() => conTransicion(() => dispatch({ tipo: 'bienvenida' }))} onEjemplo={(e) => dispatch({ tipo: 'usar_ejemplo', perfil: e.perfil })} onReintentar={reintentar} onExplorar={explorar} />;
    case 'chat':
      return (
        <Marco
          key={paso}
          modo={modo}
          titulo={estado.nombre ? `Cuéntame de ti, ${estado.nombre}` : 'Cuéntame de ti'}
          paso={0}
          explorar={entradaExplorar}
          lateral={
            // Solo se ve en pantallas anchas: «Esto entendí» como resumen de lo que va entendiendo Horizonte. Sus botones no se ven ahí (siguen en el chat y en la pantalla de confirmación).
            <Confirmacion modo={modo} etiquetas={estado.etiquetas} perfil={perfil} ocupado={false} error={null} aviso={null} onCambiar={(p) => dispatch({ tipo: 'editar_perfil', perfil: p })} onConfirmar={sinAccion} onCorregir={sinAccion} onReintentar={sinAccion} />
          }
        >
          <Chat modo={modo} mensajes={estado.mensajes} sugerencias={estado.sugerencias} ocupado={ocupado} error={error} aviso={estado.aviso} desdeConfirmacion={estado.desdeConfirmacion} onEnviar={enviar} onReintentar={reintentar} onReiniciar={reiniciar} saludo={estado.bienvenida ? saludoDeLumi({ nombre: estado.nombre, grado: estado.grado, actividades: estado.actividades }) : null} />
        </Marco>
      );
    case 'confirmar':
      return (
        <Marco key={paso} modo={modo} titulo={estado.nombre ? `Revisa lo que entendí, ${estado.nombre}` : 'Cuéntame de ti'} paso={0} explorar={entradaExplorar}>
          <Confirmacion modo={modo} etiquetas={estado.etiquetas} perfil={perfil} ocupado={ocupado} error={error} aviso={estado.aviso} onCambiar={(p) => dispatch({ tipo: 'editar_perfil', perfil: p })} onConfirmar={confirmar} onCorregir={() => dispatch({ tipo: 'corregir_en_chat' })} onReintentar={reintentar} onExplorar={explorar} />
        </Marco>
      );
    case 'rutas':
      return (
        <Marco
          key={paso}
          modo={modo}
          titulo={
            <>
              {estado.rutas.length} rutas <em>para explorar</em>
            </>
          }
          paso={1}
          explorar={entradaExplorar}
        >
          <ListaRutas rutas={estado.rutas} antesDeElegir={estado.antesDeElegir} sinCoincidencias={estado.sinCoincidencias} sinDatos={estado.sinDatos} onContarMas={estado.sinCoincidencias && preguntaParaContarMas(estado) ? contarMas : undefined} modo={modo} presupuesto={perfil.presupuesto} onNinguna={() => dispatch({ tipo: 'ninguna_convence' })} onReiniciar={reiniciar} onComoLlego={(id) => dispatch({ tipo: 'ver_como_llego', id })} onHoja={() => dispatch({ tipo: 'ver_hoja' })} onExplorar={explorar} />
        </Marco>
      );
    case 'como_llego': {
      const ruta = estado.rutas.find((r) => r.id === estado.rutaId);
      if (!ruta) return null;
      return (
        <Marco
          key={paso}
          modo={modo}
          titulo={
            <>
              Cómo <em>llego</em>
            </>
          }
          paso={2}
        >
          <ComoLlego ruta={ruta} modo={modo} glosario={estado.glosario} onVolver={() => dispatch({ tipo: 'volver_rutas' })} onHoja={() => dispatch({ tipo: 'ver_hoja' })} />
        </Marco>
      );
    }
    case 'casa':
      return (
        <Marco
          key={paso}
          modo={modo}
          titulo={
            <>
              Para conversar <em>en casa</em>
            </>
          }
          paso={3}
        >
          <HojaCasa perfil={perfil} nombre={estado.nombre} rutas={estado.rutas} modo={modo} onVolver={() => dispatch({ tipo: 'volver_rutas' })} />
        </Marco>
      );
    case 'explorar':
      return (
        <Marco key={paso} modo={modo} titulo={TITULO_EXPLORAR} paso={null} explorar={{ activo: true, lugar: LUGAR_EN_LOS_PASOS[estado.explorarDesde] ?? null, onSalir: () => dispatch({ tipo: 'salir_explorar' }) }}>
          <Explorar cargar={obtenerCatalogo} cargarUniversidades={obtenerUniversidades} modo={modo} onVolver={() => dispatch({ tipo: 'salir_explorar' })} />
        </Marco>
      );
    case 'riesgo':
      return (
        <Marco key={paso} modo={modo} titulo="Antes de seguir" paso={null}>
          <Riesgo onReiniciar={reiniciar} />
        </Marco>
      );
    default:
      return null;
  }
}
