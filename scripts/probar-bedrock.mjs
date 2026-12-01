// Prueba de acceso a Amazon Bedrock: UNA sola llamada mínima a la API Converse.
// Hace una (1) solicitud de unos pocos tokens. Para ejecutarla, ver docs/PRUEBA_BEDROCK.md.
//
//   AWS_PROFILE=<tu-perfil> AWS_REGION=<región> BEDROCK_MODEL_ID=<id del modelo> node scripts/probar-bedrock.mjs
//
// - Región e ID del modelo salen SOLO del entorno: no hay valores por defecto ni inventados.
// - No muestra credenciales ni el contenido del entorno. Los mensajes de error se limpian antes de imprimirse.
// - No lee archivos .env: si quieres usar uno, hazlo tú con `node --env-file=...` (ver la guía).
import { crearClienteBedrock, leerConfiguracion } from '../backend/modelo/bedrock.js';

const PREGUNTA = 'Responde solo con la palabra: listo';
const MAX_TOKENS = 20;

/** Quita de un texto lo que podría identificar la cuenta (números de 12 dígitos, ARNs, claves). */
const limpiar = (t) =>
  String(t ?? '')
    .replace(/arn:aws[a-z-]*:[^\s"')]+/g, 'arn:…')
    .replace(/\b\d{12}\b/g, '«cuenta»')
    .replace(/\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g, '«clave»')
    .slice(0, 300);

const PISTAS = {
  CredentialsProviderError: 'No se encontraron credenciales. Revisa AWS_PROFILE y que el perfil exista (paso 4 de la guía).',
  AccessDeniedException: 'AWS reconoce al usuario pero no le permite esta acción o este modelo. Revisa la política mínima (paso 3) y que el modelo esté disponible para tu cuenta.',
  ResourceNotFoundException: 'El ID del modelo no existe en esta región, o hay que usar el ID de un perfil de inferencia. Cópialo de la consola (paso 2).',
  ValidationException: 'El ID del modelo o la solicitud no son válidos para ese modelo. Revisa el ID copiado de la consola.',
  ThrottlingException: 'Demasiadas solicitudes o cuota agotada. Espera unos minutos y vuelve a intentar una vez.',
  ModelNotReadyException: 'El modelo aún no está listo. Vuelve a intentar en unos minutos.',
  TimeoutError: 'La respuesta tardó demasiado. Revisa tu conexión y la región.',
};

let configuracion;
try {
  configuracion = leerConfiguracion(process.env);
} catch (e) {
  console.error(`✗ ${e.message}`);
  console.error('  Ejemplo: AWS_PROFILE=horizonte AWS_REGION=<región> BEDROCK_MODEL_ID=<id del modelo> node scripts/probar-bedrock.mjs');
  process.exit(2);
}

if (process.env.AWS_ACCESS_KEY_ID || process.env.AWS_SECRET_ACCESS_KEY) {
  console.warn('⚠ Hay claves de acceso en variables de entorno. Es más seguro usar un perfil (AWS_PROFILE). No se muestran.');
}
if (!process.env.AWS_PROFILE) {
  console.warn('⚠ AWS_PROFILE no está definido: el SDK buscará credenciales por su cadena habitual.');
}

console.log(`Región: ${configuracion.region}`);
console.log(`Modelo: ${configuracion.modelId}`);
console.log(`Perfil: ${process.env.AWS_PROFILE ?? '(no definido)'}`);
console.log('Enviando UNA solicitud mínima…');

const inicio = Date.now();
try {
  const bedrock = await crearClienteBedrock(configuracion);
  const r = await bedrock.converse({
    system: 'Eres una prueba de conexión. Responde con una sola palabra.',
    messages: [{ role: 'user', content: [{ text: PREGUNTA }] }],
    maxTokens: MAX_TOKENS,
    temperature: 0,
  });
  const texto = (r?.output?.message?.content ?? []).filter((b) => typeof b?.text === 'string').map((b) => b.text).join(' ').trim();
  console.log(`✓ El modelo respondió en ${Date.now() - inicio} ms`);
  console.log(`  stopReason: ${r?.stopReason ?? '(sin dato)'}`);
  console.log(`  tokens: entrada ${r?.usage?.inputTokens ?? '?'} · salida ${r?.usage?.outputTokens ?? '?'}`);
  console.log(`  texto: «${limpiar(texto)}»${texto ? '' : ' (vacío: algunos modelos devuelven primero un bloque de razonamiento; no es un error de acceso)'}`);
  console.log('Acceso a Bedrock: OK. Anota los tokens: sirven para estimar el costo (docs/PRUEBA_BEDROCK.md, paso 7).');
} catch (e) {
  const nombre = e?.name ?? 'Error';
  console.error(`✗ La llamada falló: ${nombre}${e?.$metadata?.httpStatusCode ? ` (HTTP ${e.$metadata.httpStatusCode})` : ''}`);
  console.error(`  ${PISTAS[nombre] ?? 'Error no reconocido. Copia el nombre del error y el código HTTP (sin claves) para pedir ayuda.'}`);
  console.error(`  Detalle limpio: ${limpiar(e?.message)}`);
  process.exit(1);
}
