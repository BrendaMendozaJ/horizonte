// Límite de tokens por persona y por hora (solo en el despliegue; en local el servidor escucha en 127.0.0.1 y no hace falta).
// «Persona» = la IP desde la que se conecta. La IP NUNCA se guarda: la clave es un hash con sal (HMAC-SHA256) de IP + hora,
// así no se puede volver a la IP ni seguir a alguien de una hora a otra. Cada registro se borra solo a las 2 horas (TTL de DynamoDB).
import { createHmac } from 'node:crypto';

export const LIMITE_TOKENS_HORA = 40000; // una conversación completa usa unos 12 000 tokens (eval/RESULTADOS.md): alcanza para 3
export const TEXTO_LIMITE =
  'Llegaste al límite de uso de esta hora. Es para que la herramienta alcance para todas las personas. Vuelve a intentarlo en un rato.';

const horaDe = (ms) => Math.floor(ms / 3600000);

/** Clave anónima de la persona en esta hora. */
export function claveDe(persona, ms, sal) {
  return createHmac('sha256', String(sal)).update(`${persona}|${horaDe(ms)}`).digest('hex').slice(0, 32);
}

/** En memoria (pruebas y desarrollo). */
export function crearCuotaMemoria({ limite = LIMITE_TOKENS_HORA, ahora = Date.now, sal = 'local' } = {}) {
  const usados = new Map();
  return {
    limite,
    async agotada(persona) {
      return (usados.get(claveDe(persona, ahora(), sal)) ?? 0) >= limite;
    },
    async sumar(persona, tokens) {
      if (!(tokens > 0)) return;
      const k = claveDe(persona, ahora(), sal);
      usados.set(k, (usados.get(k) ?? 0) + tokens);
    },
  };
}

/**
 * En DynamoDB (despliegue): una tabla con clave «k» (texto) y TTL en «exp». `cliente` es un DynamoDBClient del AWS SDK v3.
 * Si DynamoDB falla, deja pasar el pedido (lo registra): el tope mensual de la cuenta sigue cortando el gasto.
 */
export function crearCuotaDynamo({ tabla, cliente, comandos, limite = LIMITE_TOKENS_HORA, ahora = Date.now, sal, log = () => {} }) {
  if (!sal) throw new Error('Falta CUOTA_SAL para el límite por persona.');
  const { GetItemCommand, UpdateItemCommand } = comandos;
  return {
    limite,
    async agotada(persona) {
      try {
        const r = await cliente.send(new GetItemCommand({ TableName: tabla, Key: { k: { S: claveDe(persona, ahora(), sal) } }, ConsistentRead: true }));
        return Number(r?.Item?.t?.N ?? 0) >= limite;
      } catch (e) {
        log({ evento: 'cuota_error', codigo: String(e?.name ?? 'Error').slice(0, 40) });
        return false;
      }
    },
    async sumar(persona, tokens) {
      if (!(tokens > 0)) return;
      try {
        await cliente.send(
          new UpdateItemCommand({
            TableName: tabla,
            Key: { k: { S: claveDe(persona, ahora(), sal) } },
            UpdateExpression: 'ADD t :n SET #e = :e',
            ExpressionAttributeNames: { '#e': 'exp' },
            ExpressionAttributeValues: { ':n': { N: String(Math.round(tokens)) }, ':e': { N: String(Math.floor(ahora() / 1000) + 7200) } },
          }),
        );
      } catch (e) {
        log({ evento: 'cuota_error', codigo: String(e?.name ?? 'Error').slice(0, 40) });
      }
    },
  };
}

/**
 * IP de quien usa la web. Comprobado en el despliegue: Amplify agrega la IP real a X-Forwarded-For, y después su capa interna y
 * API Gateway agregan dos IP más. La persona es la TERCERA desde el final; lo que el navegador ponga al inicio se ignora (no se puede falsear).
 */
export function personaDe(evento) {
  const xff = String(evento?.headers?.['x-forwarded-for'] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return xff.length >= 3 ? xff[xff.length - 3] : String(evento?.requestContext?.http?.sourceIp ?? 'desconocida');
}
