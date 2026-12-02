// ¿El perfil no tiene NINGUNA evidencia con la que armar rutas? Sin ninguna etiqueta de interés, sin ningún curso fuerte (nota AD o A) y sin fortalezas.
// El texto libre ("música", "no sé qué me gusta") NO es evidencia: el catálogo no lo entiende, así que no hay con qué ordenar las carreras (el orden por id
// dejaría Tecnología siempre primera). Tampoco lo son las notas B o C, el presupuesto, la preferencia ni la preocupación: informan, no ordenan.
// En ese caso se muestran 3 ideas muy distintas entre sí (ver elegirVariedad en coincidencias.js). Módulo puro: lo usan el servidor y la pantalla.
const cuantos = (x) => (Array.isArray(x) ? x.length : 0);
const esFuerte = (nota) => nota === 'AD' || nota === 'A';

export function perfilSinDatos(perfil) {
  if (!perfil || typeof perfil !== 'object') return true;
  const cursosFuertes = Object.values(perfil.notas ?? {}).filter(esFuerte).length;
  return cuantos(perfil.intereses) + cuantos(perfil.fortalezas) + cursosFuertes === 0;
}
