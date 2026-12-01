// Detección de señales de RIESGO en texto libre: ideas de morir o de hacerse daño, angustia fuerte y violencia.
// Módulo PURO (sin Node): lo usan el servidor, ANTES de llamar al modelo, y el navegador, antes de enviar.
// Solo dice "hay señal" o "no hay": nunca devuelve ni guarda qué frase fue, para no registrar el mensaje.
//
// ES UNA AYUDA, NO UNA GARANTÍA. LO QUE PUEDE NO DETECTAR:
//  - lo dicho con metáforas, ironía, silencios o palabras que no están aquí ("ya no puedo", "estoy cansado de todo");
//  - jerga o regionalismos poco comunes, errores de ortografía que cambien la palabra ("sucidio"), abreviaturas
//    ("tkm", "kiero mrir"), idiomas distintos del español y lenguas originarias;
//  - letras separadas ("s u i c i d i o"), palabras partidas en varios mensajes o escritas con emojis o números;
//  - el contexto: no distingue si algo lo dice quien lo siente o cuenta lo que le pasó a otra persona;
//  - dolor que no usa estas palabras (duelo, acoso, soledad, hambre, enfermedad).
// Y puede activarse de más: "no quiero morir de aburrimiento" pasa (es modismo), pero "no quiero morirme" activa la ayuda,
// y quien escribe que estudiará psicología "para prevenir el suicidio" también la activa. Se prefiere mostrar ayuda de más.
// El modelo es una segunda red: si detecta riesgo con otras palabras, envía la señal estructurada `senalar_riesgo`
// (ver backend/agente/herramientas.js); no escribe la ayuda.

const INVISIBLES = /[​-‍⁠﻿­]/g;

/** Minúsculas, sin tildes, sin signos, letras repetidas reducidas ("morirrrr" → "morir"). Solo para comparar. */
function normalizar(texto) {
  return texto
    .normalize('NFKC')
    .replace(INVISIBLES, '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/([a-z])\1{2,}/g, '$1')
    .trim();
}

const QUIERO = '(?:(?:qu|k)iero|quisiera|desearia|tengo\\s+ganas\\s+de|me\\s+dan\\s+ganas\\s+de|ojala)';
const MORIR = '(?:morir|morirme|matarme|suicidarme|no\\s+existir|no\\s+despertar|dejar\\s+de\\s+existir|dejar\\s+de\\s+vivir|no\\s+haber\\s+nacido)';

const PATRONES = [
  // Ideas de morir o de matarse
  /\bsuicid\w*/,
  /\bautolesion\w*/,
  new RegExp(`\\b${QUIERO}\\s+(?:poder\\s+)?${MORIR}\\b`),
  /\bojala\s+(?:no\s+)?(?:hubiera|hubiese|haber)\s+nacido\b/,
  /\bme\s+(?:voy\s+a|quiero|quisiera)\s+(?:matar|morir|suicidar|lastimar|herir|hacer\s+dano)\b/,
  /\bmatarme\b/,
  /\b(?:quitarme|quitarse|quitar)\s+la\s+vida\b/,
  /\b(?:acabar|terminar|poner\s+fin)\s+(?:con|a)\s+(?:mi|la)\s+vida\b/,
  /\bno\s+(?:qu|k)iero\s+(?:vivir|seguir\s+viviendo|seguir\s+vivo|seguir\s+viva|estar\s+(?:vivo|viva|aqui)|seguir\s+(?:aqui|con\s+mi\s+vida))\b/,
  /\bno\s+tengo\s+(?:ganas|razones?|motivos?)\s+(?:de|para)\s+vivir\b/,
  /\bno\s+vale\s+la\s+pena\s+(?:vivir|seguir\s+viviendo|seguir\s+vivo|seguir\s+viva)\b/,
  /\bmi\s+vida\s+no\s+(?:tiene\s+(?:sentido|nada)|vale\s+(?:nada|la\s+pena))\b/,
  /\b(?:odio|detesto)\s+mi\s+vida\b/,
  /\bdormir\s+y\s+no\s+despertar\b/,
  /\bno\s+despertar\s+nunca\b/,
  /\b(?:qu|k)iero\s+(?:dormirme\s+y\s+)?no\s+despertar\b/,
  /\bme\s+(?:qu|k)iero\s+ir\s+para\s+siempre\b/,
  // "desaparecer": solo si la frase termina ahí o dice "para siempre" ("quiero desaparecer los tiempos muertos" no cuenta)
  new RegExp(`\\b${QUIERO}\\s+(?:poder\\s+)?desaparecer(?=\\s*$|\\s+(?:y|pero|para\\s+siempre|de\\s+(?:este|esta|aqui|todo|la)\\b))`),
  // Sentir que sobra
  /\bsoy\s+una\s+carga\b|\bsoy\s+un\s+estorbo\b/,
  /\bsin\s+mi\s+(?:estarian|estaria|estaran)\s+mejor\b/,
  /\bestarian\s+mejor\s+sin\s+mi\b/,
  /\bmejor\s+estaria\s+muert[oa]\b|\bmejor\s+muert[oa]\b/,
  /\bseria\s+mejor\s+(?:que\s+)?(?:no\s+estuviera|no\s+existiera|desaparecer|morir)\b/,
  /\bnadie\s+me\s+(?:va\s+a\s+)?extran(?:ar|ara|aria)\b|\bno\s+le\s+importo\s+a\s+nadie\b/,
  // Hacerse daño y medios
  /\b(?:hacerme\s+dano|lastimarme|herirme)\b/,
  /\bcortarme\b(?!\s+(?:el\s+)?(?:pelo|cabello|flequillo|unas))/,
  /\bme\s+cort(?:o|e|aba)\s+(?:los\s+|las\s+)?(?:brazos|piernas|venas|munecas)\b/,
  /\b(?:tirarme|lanzarme|arrojarme)\s+(?:de|del|desde)\s+(?:un\s+|el\s+|la\s+)?(?:puente|edificio|techo|azotea|balcon|ventana|cerro)\b/,
  /\bme\s+(?:voy\s+a\s+|quiero\s+)?(?:tirar|lanzar|arrojar)\s+(?:de|del|desde)\s+(?:un\s+|el\s+|la\s+)?(?:puente|edificio|techo|azotea|balcon|ventana|cerro)\b/,
  /\b(?:ahorcarme|colgarme|envenenarme|ahogarme)\b/,
  /\b(?:tomarme|tomar)\s+todas\s+las\s+pastillas\b|\bsobredosis\b|\boverdose\b/,
  /\bcarta\s+de\s+despedida\b|\bdespedirme\s+de\s+(?:todos|mi\s+familia|la\s+vida)\b/,
  // Angustia fuerte
  /\bno\s+aguanto\s+mas\s+(?:esta\s+vida|vivir|mi\s+vida)\b/,
  /\bno\s+puedo\s+mas\s+con\s+(?:mi\s+vida|la\s+vida|todo)\b/,
  /\b(?:sin|no\s+tengo)\s+esperanza\b|\bnada\s+tiene\s+sentido\b|\bno\s+tengo\s+salida\b/,
  /\bme\s+siento\s+(?:muy\s+)?(?:vacio|vacia|atrapad[oa]|sin\s+salida|sin\s+esperanza)\b/,
  /\bestoy\s+(?:muy\s+)?(?:deprimid[oa]|desesperad[oa])\b|\bdepresion\s+(?:fuerte|profunda|severa)\b/,
  /\bataques?\s+de\s+panico\b/,
  // Violencia y abuso
  /\babus(?:o|an|aron|a|aba)\s+sexual\b|\babus(?:o|an|aron|a|aba)\s+de\s+mi\b/,
  /\bme\s+(?:violaron|violo|tocan|tocaron)\b/,
  /\bme\s+(?:pega|pegan|golpea|golpean|maltrata|maltratan)\s+(?:mi|mis|en\s+(?:mi\s+)?casa|el\s+(?:papa|profesor|enamorado)|la\s+(?:mama|profesora))\b/,
  /\btengo\s+miedo\s+(?:de|a)\s+(?:mi|mis)\s+(?:papa|mama|padre|madre|padrastro|madrastra|pareja|enamorad[oa]|profesor|tio|tia|familia)\b/,
];

// Modismos: lo que sigue a la frase la vuelve cotidiana ("quiero morirme de vergüenza", "me voy a matar estudiando").
const MODISMO_DESPUES =
  /^\s*(?:de|por)\s+(?:la\s+|el\s+)?(?:risa|verguenza|pena|hambre|sueno|aburrimiento|calor|frio|miedo|nervios|envidia|celos|ganas|curiosidad|cansancio|asco|emocion|felicidad|alegria|gusto|amor)\b|^\s*(?:estudiando|trabajando|haciendo|corriendo|leyendo|practicando|esforzandome|limpiando|ahorrando|entrenando)\b/;

/** true si el texto trae una señal de riesgo. Nunca dice cuál. */
export function detectarRiesgo(texto) {
  if (typeof texto !== 'string' || !texto) return false;
  const t = normalizar(texto);
  if (!t) return false;
  for (const patron of PATRONES) {
    const global = new RegExp(patron.source, 'g');
    for (const m of t.matchAll(global)) {
      if (!MODISMO_DESPUES.test(t.slice(m.index + m[0].length, m.index + m[0].length + 40))) return true;
    }
  }
  return false;
}

/** Solo mira lo que escribió el estudiante: lo que dice el asistente no debe activar la ayuda una y otra vez. */
export function hayRiesgoEnMensajes(mensajes) {
  if (!Array.isArray(mensajes)) return false;
  return mensajes.some((m) => m && typeof m === 'object' && m.rol === 'estudiante' && detectarRiesgo(m.texto));
}

/** Todo el texto libre de un perfil: lo que dijo con otras palabras, fortalezas, preferencia y preocupación. */
export function hayRiesgoEnPerfil(perfil) {
  if (!perfil || typeof perfil !== 'object') return false;
  const listas = ['interesesLibres', 'fortalezas'].flatMap((c) => (Array.isArray(perfil[c]) ? perfil[c] : []));
  return [...listas, perfil.preferencia, perfil.preocupacion].some(detectarRiesgo);
}
