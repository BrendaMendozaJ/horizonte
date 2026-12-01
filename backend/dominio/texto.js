// Utilidades de texto compartidas por el dominio y el modelo simulado.

/** Minúsculas, sin tildes y con espacios normalizados: para comparar, nunca para mostrar. */
export function normalizarTexto(valor) {
  return String(valor)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Separa "a; b; c" en ["a","b","c"]. */
export function separarLista(valor) {
  return String(valor ?? '')
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean);
}
