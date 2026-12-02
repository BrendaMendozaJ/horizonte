// ¿El perfil no tiene NADA con lo que armar rutas? Sin intereses (etiquetas ni texto libre), sin notas y sin fortalezas.
// El presupuesto, la preferencia y la preocupación no bastan: sirven para informar, no para elegir qué ideas mostrar.
// Módulo puro: lo usan el servidor (qué rutas mostrar) y la pantalla (qué botón poner).
const cuantos = (x) => (Array.isArray(x) ? x.length : 0);

export function perfilSinDatos(perfil) {
  if (!perfil || typeof perfil !== 'object') return true;
  return cuantos(perfil.intereses) + cuantos(perfil.interesesLibres) + cuantos(perfil.fortalezas) + Object.keys(perfil.notas ?? {}).length === 0;
}
