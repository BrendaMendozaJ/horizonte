// Ayudas compartidas por las pruebas (no es una prueba).
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { cargarCatalogo } from '../backend/dominio/catalogo.js';
import { cargarPerfilesEjemplo } from '../backend/dominio/perfiles.js';

/** Lee un CSV sin pasar por el código del producto: sirve como "respuesta correcta" independiente. */
export const leerCsv = (ruta) =>
  parse(readFileSync(ruta, 'utf8'), { columns: true, skip_empty_lines: true, bom: true });

export const catalogo = cargarCatalogo();
export const ejemplos = cargarPerfilesEjemplo(catalogo);
export const ejemplo = (id) => ejemplos.find((e) => e.id === id).perfil;

export function congelarProfundo(valor) {
  if (valor && typeof valor === 'object' && !Object.isFrozen(valor)) {
    Object.freeze(valor);
    Object.values(valor).forEach(congelarProfundo);
  }
  return valor;
}
