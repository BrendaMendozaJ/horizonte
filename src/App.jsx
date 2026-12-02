import { useEffect, useMemo, useReducer, useRef } from 'react';
import Chat from './componentes/Chat.jsx';
import Confirmacion from './componentes/Confirmacion.jsx';
import ComoLlego from './componentes/ComoLlego.jsx';
import HojaCasa from './componentes/HojaCasa.jsx';
import ListaRutas from './componentes/ListaRutas.jsx';
import Marco from './componentes/Marco.jsx';
import { ErrorHonesto } from './componentes/Piezas.jsx';
import Portada from './componentes/Portada.jsx';
import Riesgo from './componentes/Riesgo.jsx';
import { crearControlador, preguntaParaContarMas } from './controlador.js';
import { estadoInicial, reducir } from './flujo.js';

// Une las pantallas con la lógica: flujo.js decide los pasos y controlador.js habla con la API.
export default function App() {
  const [estado, dispatch] = useReducer(reducir, estadoInicial);
  const { paso, modo, ocupado, error, perfil } = estado;

  const ultimo = useRef(estado);
  ultimo.current = estado;
  const { cargar, empezar, enviar, confirmar, reintentar, reiniciar, contarMas } = useMemo(
    () => crearControlador({ dispatch, leer: () => ultimo.current }),
    [],
  );
  useEffect(() => {
    cargar();
  }, [cargar]);

  switch (paso) {
    case 'cargando':
      return (
        <p className="cargando" role="status">
          Cargando Horizonte…
        </p>
      );
    case 'sin_servidor':
      return (
        <Marco key={paso} modo={modo} titulo="No pude conectar" paso={null}>
          <ErrorHonesto error={error} onReintentar={reintentar} />
        </Marco>
      );
    case 'portada':
      return <Portada modo={modo} ejemplos={estado.ejemplos} ocupado={ocupado} error={error} onEmpezar={empezar} onEjemplo={(e) => dispatch({ tipo: 'usar_ejemplo', perfil: e.perfil })} onReintentar={reintentar} />;
    case 'chat':
      return (
        <Marco key={paso} modo={modo} titulo="Cuéntame de ti" paso={0}>
          <Chat modo={modo} mensajes={estado.mensajes} sugerencias={estado.sugerencias} ocupado={ocupado} error={error} aviso={estado.aviso} desdeConfirmacion={estado.desdeConfirmacion} onEnviar={enviar} onReintentar={reintentar} onReiniciar={reiniciar} />
        </Marco>
      );
    case 'confirmar':
      return (
        <Marco key={paso} modo={modo} titulo="Cuéntame de ti" paso={0}>
          <Confirmacion modo={modo} etiquetas={estado.etiquetas} perfil={perfil} ocupado={ocupado} error={error} aviso={estado.aviso} onCambiar={(p) => dispatch({ tipo: 'editar_perfil', perfil: p })} onConfirmar={confirmar} onCorregir={() => dispatch({ tipo: 'corregir_en_chat' })} onReintentar={reintentar} />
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
        >
          <ListaRutas rutas={estado.rutas} antesDeElegir={estado.antesDeElegir} sinCoincidencias={estado.sinCoincidencias} sinDatos={estado.sinDatos} onContarMas={estado.sinCoincidencias && preguntaParaContarMas(estado) ? contarMas : undefined} modo={modo} presupuesto={perfil.presupuesto} onNinguna={() => dispatch({ tipo: 'ninguna_convence' })} onReiniciar={reiniciar} onComoLlego={(id) => dispatch({ tipo: 'ver_como_llego', id })} onHoja={() => dispatch({ tipo: 'ver_hoja' })} />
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
          <HojaCasa perfil={perfil} rutas={estado.rutas} modo={modo} onVolver={() => dispatch({ tipo: 'volver_rutas' })} />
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
