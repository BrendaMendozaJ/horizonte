// Adaptador MÍNIMO a Amazon Bedrock (API Converse). Solo llama al modelo: no decide nada.
// El bucle del agente, las herramientas y las validaciones viven en backend/agente/.
//
// La región y el ID del modelo salen SIEMPRE del entorno (AWS_REGION, BEDROCK_MODEL_ID): no hay valores
// por defecto ni inventados. Las credenciales las resuelve el SDK (perfil local de AWS_PROFILE);
// este archivo nunca las lee ni las muestra.
const ESPERA_MAXIMA_MS = 25000;

/** Lee y valida la configuración. El mensaje de error nombra las variables que faltan, nunca sus valores. */
export function leerConfiguracion(env = process.env) {
  const region = String(env.AWS_REGION ?? '').trim();
  const modelId = String(env.BEDROCK_MODEL_ID ?? '').trim();
  const faltan = [!region && 'AWS_REGION', !modelId && 'BEDROCK_MODEL_ID'].filter(Boolean);
  if (faltan.length) {
    throw new Error(`Falta configurar: ${faltan.join(' y ')}. Cópialas de la consola de AWS (ver docs/PRUEBA_BEDROCK.md); no se inventan.`);
  }
  return { region, modelId };
}

/**
 * @param cliente  (solo para pruebas) algo con send(comando); si no se da, se crea el cliente real del SDK.
 * @returns { converse(solicitud) } con la solicitud { system, messages, toolConfig?, maxTokens, temperature? }
 */
export async function crearClienteBedrock({ region, modelId, cliente }) {
  const sdk = await import('@aws-sdk/client-bedrock-runtime');
  const clienteSdk = cliente ?? new sdk.BedrockRuntimeClient({ region });
  return {
    async converse({ system, messages, toolConfig, maxTokens, temperature, timeoutMs }) {
      const input = {
        modelId,
        system: [{ text: system }],
        messages,
        ...(toolConfig ? { toolConfig } : {}),
        inferenceConfig: { maxTokens, ...(temperature === undefined ? {} : { temperature }) },
      };
      return clienteSdk.send(new sdk.ConverseCommand(input), { abortSignal: AbortSignal.timeout(Math.min(timeoutMs ?? ESPERA_MAXIMA_MS, ESPERA_MAXIMA_MS)) });
    },
  };
}

const PISTAS = {
  CredentialsProviderError: 'No se encontraron credenciales. Revisa AWS_PROFILE y que el perfil exista (paso 4 de docs/PRUEBA_BEDROCK.md).',
  AccessDeniedException: 'AWS reconoce al usuario pero no le permite esta acción o este modelo. Revisa la política mínima (paso 3) y que el modelo esté disponible para tu cuenta.',
  ResourceNotFoundException: 'El ID del modelo no existe en esta región, o hay que usar el ID de un perfil de inferencia. Cópialo de la consola (paso 2).',
  ValidationException: 'El ID del modelo o la solicitud no son válidos para ese modelo. Revisa el ID copiado de la consola.',
  ThrottlingException: 'Demasiadas solicitudes o cuota agotada. Espera unos minutos y vuelve a intentar una vez.',
  ModelNotReadyException: 'El modelo aún no está listo. Vuelve a intentar en unos minutos.',
  TimeoutError: 'La respuesta tardó demasiado. Revisa tu conexión y la región.',
  AbortError: 'La respuesta tardó demasiado. Revisa tu conexión y la región.',
};

/**
 * Describe un error de AWS usando SOLO datos permitidos: nombre, código HTTP y requestId.
 * El mensaje del proveedor NUNCA se imprime: puede traer ARN, nombres de usuario o direcciones de SSO.
 */
export function describirErrorBedrock(e) {
  const nombre = typeof e?.name === 'string' && /^[A-Za-z0-9_.]{1,60}$/.test(e.name) ? e.name : 'Error';
  const http = Number.isInteger(e?.$metadata?.httpStatusCode) ? e.$metadata.httpStatusCode : null;
  const id = e?.$metadata?.requestId;
  const requestId = typeof id === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(id) ? id : null;
  return { nombre, http, requestId, pista: PISTAS[nombre] ?? 'Error no reconocido. Copia el nombre, el código HTTP y el requestId (no contienen claves) para pedir ayuda.' };
}
