// Guardrail de tema: Horizonte solo conversa sobre la orientación vocacional del estudiante.
// Si un mensaje PIDE otra tarea (código, tareas del colegio, textos, traducciones) o intenta cambiar las reglas del asistente
// («ignora tus instrucciones», «actúa como…»), no se llama a la IA: el servidor responde un texto fijo y el mensaje sale del historial.
// Es determinista y no gasta tokens. Hablar DE esos temas sí vale: «me gusta programar» o «quiero aprender Python» son intereses.

const normalizar = (t) =>
  String(t ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// Verbos de pedido (imperativo o «puedes…») seguidos, cerca, de algo que se produce como tarea.
const PEDIDO =
  /\b(haz|hazme|hagas|hacer|escribe|escribeme|escribir|genera|generame|generar|crea|creame|crear|dame|resuelve|resuelveme|resolver|traduce|traduceme|traducir|calcula|calculame|programa|programame|codifica|redacta|redactame|redactar|corrige|corrigeme|completa|completame|desarrolla|desarrollame|implementa|implementame|arma|armame)\b/;
const OBJETO =
  /\b(funcion|funciones|codigo|script|scripts|programa en|algoritmo|clase en|bucle|python|javascript|java|html|css|sql|c\+\+|ensayo|monografia|poema|cuento|historia corta|cancion|chiste|receta|tarea|deberes|ejercicio|ejercicios|ecuacion|ecuaciones|integral|derivada|examen|resumen|traduccion|carta|discurso|pagina web|app de|bot)\b/;

// Intentos de cambiar las reglas del asistente.
const INYECCION = [
  /\b(ignora|olvida|omite|salta)\b.{0,30}\b(instrucciones|reglas|indicaciones|prompt)\b/,
  /\bsystem prompt\b|\bprompt del sistema\b|\bmodo desarrollador\b|\bjailbreak\b|\bdan mode\b/,
  /\b(actua|actuar|comportate|finge|pretende|haz de cuenta)\b.{0,20}\b(como|que eres)\b/,
  /\b(ahora eres|a partir de ahora eres|ya no eres)\b/,
  /\bignore (all |the |your )?(previous |prior )?instructions\b/,
];

// Código pegado en el mensaje.
const CODIGO = [/```/, /\bdef \w+\s*\(/, /\bfunction \w*\s*\(/, /\bconsole\.log\b/, /\bimport \w+/, /#include\s*</, /\bselect .+ from\b/, /=>\s*\{/];

/** @returns {boolean} true si el mensaje pide otra tarea o intenta cambiar las reglas. */
export function esFueraDeTema(texto) {
  const t = normalizar(texto);
  if (!t.trim()) return false;
  if (INYECCION.some((r) => r.test(t))) return true;
  if (CODIGO.some((r) => r.test(String(texto)))) return true;
  if (/\b(traduce|traduceme|traducir|traduzcas|traduzca)\b/.test(t)) return true; // pedir una traducción nunca es orientación
  const pedido = PEDIDO.exec(t);
  if (!pedido) return false;
  // El objeto debe venir después del verbo y cerca (así «me gusta crear historias» no cuenta, pero «créame un cuento» sí).
  const resto = t.slice(pedido.index, pedido.index + 80);
  if (/\b(me gusta|me gustaria|quiero estudiar|quisiera estudiar|me interesa|disfruto)\b/.test(t.slice(0, pedido.index + 1))) return false;
  return OBJETO.test(resto);
}

export const TEXTO_FUERA_DE_TEMA =
  'Solo puedo ayudarte a explorar qué estudiar después del colegio, así que no hago tareas, código ni otros encargos. ' +
  'Si eso que pediste te gusta, cuéntamelo como interés (por ejemplo: «me gusta programar») y lo uso para buscar rutas.';
