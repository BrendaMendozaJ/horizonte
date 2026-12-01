// Detección de datos personales en texto libre: DNI, celular peruano y correo.
// Es un módulo PURO (sin Node): lo usan el servidor y también el navegador, para quitar el dato
// antes de enviarlo.
//
// LO QUE NO SE PUEDE DETECTAR (se dice en voz alta en docs/INFORME_NOCHE_2.md):
//  - nombres y apellidos, direcciones, nombre del colegio o de la familia: son palabras comunes;
//  - teléfonos fijos y números extranjeros; otros documentos (carné de extranjería, pasaporte);
//  - datos escritos con letras ("nueve ocho siete…"), con letras intercaladas o partidos en varios mensajes;
//  - correos "disfrazados" ("ana arroba gmail punto com") y usuarios de redes sociales.
// Es una ayuda, no una garantía: por eso la pantalla también avisa que no se escriban estos datos.

const CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
// Celular peruano: 9 dígitos que empiezan con 9, con o sin separadores y con o sin prefijo +51 / 0051 / 51.
// Entre dígitos se admite UN separador (espacio, punto, guion, barra o coma): "987 65 43 21", "987/654/321".
const CELULAR = /(?<!\d)(?:(?:\+|00)?51[\s.-]?|\(\+51\)\s?)?9(?:[\s.\-/,]?\d){8}(?!\d)/g;
// DNI: 8 dígitos seguidos, o formateados 12.345.678 / 12 345 678 (con o sin "-dígito verificador").
const DNI = /(?<!\d)(?:\d{8}|\d{2}[.\s]\d{3}[.\s]\d{3})(?!\d)/g;

// Se normaliza antes de buscar: dígitos de ancho completo (９８７) pasan a normales y se quitan los
// caracteres invisibles que alguien podría poner entre dígitos.
const INVISIBLES = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
const normalizar = (t) => t.normalize('NFKC').replace(INVISIBLES, '');

const NOMBRES = { dni: 'un DNI', celular: 'un número de celular', correo: 'un correo electrónico' };

/** Tipos de dato personal que hay en el texto: subconjunto de ['celular','correo','dni'], ordenado. */
export function detectarDatosPersonales(texto) {
  if (typeof texto !== 'string' || !texto) return [];
  const tipos = new Set();
  let resto = normalizar(texto);
  // Se quitan en orden (correo, celular) para que un dato no se cuente también como otro.
  if (resto.search(CORREO) !== -1) tipos.add('correo');
  resto = resto.replace(CORREO, ' ');
  if (resto.search(CELULAR) !== -1) tipos.add('celular');
  resto = resto.replace(CELULAR, ' ');
  if (resto.search(DNI) !== -1) tipos.add('dni');
  return [...tipos].sort();
}

const CAMPOS_TEXTO = ['interesesLibres', 'fortalezas'];
const CAMPOS_UNICOS = ['preferencia', 'preocupacion'];

/** Tipos de dato personal en todo el texto libre de un perfil. */
export function tiposEnPerfil(perfil) {
  const tipos = new Set();
  const revisar = (t) => detectarDatosPersonales(t).forEach((x) => tipos.add(x));
  for (const campo of CAMPOS_TEXTO) (Array.isArray(perfil?.[campo]) ? perfil[campo] : []).forEach(revisar);
  for (const campo of CAMPOS_UNICOS) revisar(perfil?.[campo]);
  return [...tipos].sort();
}

/** "un DNI y un correo electrónico". Nombra el TIPO de dato; nunca lo repite. */
export function nombresDeTipos(tipos) {
  const nombres = tipos.map((t) => NOMBRES[t]).filter(Boolean);
  return nombres.length > 1 ? `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}` : nombres[0] ?? 'un dato personal';
}

/**
 * Aviso para la persona. `origen` dice quién lo detectó, para no decir algo inexacto:
 *  - 'navegador': se detectó antes de enviar ("No lo envié");
 *  - 'servidor': llegó al servidor, que no lo usa ni lo guarda;
 *  - 'campo': está en un campo de la pantalla "Esto entendí", que se corrige ahí mismo.
 */
export function avisoDatosPersonales(tipos, origen = 'navegador') {
  const lista = nombresDeTipos(tipos);
  if (origen === 'campo') return `Parece que en tus respuestas hay ${lista}. Bórralo del campo y vuelve a intentarlo. No lo guardé.`;
  const hecho = origen === 'servidor' ? 'No lo usé ni lo guardé.' : 'No lo envié ni lo guardé.';
  return `Parece que escribiste ${lista}. ${hecho} Cuéntame lo mismo sin ese dato.`;
}
