// Elige el modelo según MODO_IA: "simulado" (desarrollo, sin IA) o "bedrock" (agente real).
import { crearAgente } from '../agente/agente.js';
import { crearClienteBedrock, leerConfiguracion } from './bedrock.js';
import { crearModeloSimulado } from './simulado.js';

export async function crearModelo({ modo = 'simulado', catalogo, env = process.env, cliente, log = () => {} }) {
  if (modo === 'simulado') return crearModeloSimulado({ catalogo });
  if (modo === 'bedrock') {
    const configuracion = leerConfiguracion(env); // falla con un mensaje claro si falta algo; no llama a AWS
    const bedrock = await crearClienteBedrock({ ...configuracion, cliente });
    return crearAgente({ converse: bedrock.converse, catalogo, registrar: (m) => log({ evento: 'modelo', ...m }) });
  }
  throw new Error(`MODO_IA desconocido: «${String(modo).slice(0, 20)}». Usa "simulado" o "bedrock".`);
}
