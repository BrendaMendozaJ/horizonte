// Elige el modelo según MODO_IA. Hoy solo existe el simulado; Bedrock llega en R3.
import { crearModeloSimulado } from './simulado.js';

export function crearModelo({ modo = 'simulado', catalogo }) {
  if (modo === 'simulado') return crearModeloSimulado({ catalogo });
  if (modo === 'bedrock') throw new Error('MODO_IA=bedrock todavía no está disponible (llega en R3). Usa MODO_IA=simulado.');
  throw new Error(`MODO_IA desconocido: «${String(modo).slice(0, 20)}». Usa simulado.`);
}
