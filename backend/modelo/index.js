// Elige el modelo según MODO_IA: "simulado" (desarrollo, sin IA) o "bedrock" (agente real).
import { crearAgente } from '../agente/agente.js';
import { crearClienteBedrock, leerConfiguracion } from './bedrock.js';
import { crearModeloSimulado } from './simulado.js';

// plazoMs (opcional): el plazo total del agente. En Lambda detrás de API Gateway (corta a los 30 s) se usa uno menor; ver backend/lambda.js.
export async function crearModelo({ modo = 'simulado', catalogo, env = process.env, cliente, log = () => {}, plazoMs }) {
  if (modo === 'simulado') return crearModeloSimulado({ catalogo });
  if (modo === 'bedrock') {
    const configuracion = leerConfiguracion(env); // falla con un mensaje claro si falta algo; no llama a AWS
    const bedrock = await crearClienteBedrock({ ...configuracion, cliente });
    return crearAgente({ converse: bedrock.converse, catalogo, registrar: (m) => log({ evento: 'modelo', ...m }), ...(plazoMs ? { plazoMs } : {}) });
  }
  throw new Error(`MODO_IA desconocido: «${String(modo).slice(0, 20)}». Usa "simulado" o "bedrock".`);
}
