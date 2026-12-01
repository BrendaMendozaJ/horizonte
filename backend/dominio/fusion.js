// Fusiona el perfil que ya había con el que devuelve el modelo SIN BORRAR nada (red de seguridad en la API; la herramienta guardar_perfil
// ya hace lo mismo). Una respuesta vacía no sobrescribe un dato guardado; las listas y las notas solo crecen o cambian de valor.
import { esRespuestaVacia } from './respuestaVacia.js';

const unir = (antes = [], nuevas = []) => [...new Set([...antes, ...nuevas.filter((x) => !esRespuestaVacia(x))])];
const escalar = (antes, ahora) => (esRespuestaVacia(ahora) ? (esRespuestaVacia(antes) ? null : antes) : ahora);

export function fusionarSinBorrar(anterior, nuevo) {
  return {
    intereses: unir(anterior.intereses, nuevo.intereses),
    interesesLibres: unir(anterior.interesesLibres, nuevo.interesesLibres),
    fortalezas: unir(anterior.fortalezas, nuevo.fortalezas),
    notas: { ...(anterior.notas ?? {}), ...(nuevo.notas ?? {}) },
    presupuesto: typeof nuevo.presupuesto === 'number' && Number.isFinite(nuevo.presupuesto) ? nuevo.presupuesto : (anterior.presupuesto ?? null),
    preferencia: escalar(anterior.preferencia, nuevo.preferencia),
    preocupacion: escalar(anterior.preocupacion, nuevo.preocupacion),
    confirmado: false, // lo confirma el estudiante, nunca la fusión
  };
}
