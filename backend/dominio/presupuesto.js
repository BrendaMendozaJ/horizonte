// Estado del presupuesto de una carrera. Informa, nunca excluye (ESPEC).

/**
 * entra            → el costo máximo cabe en el presupuesto
 * algunas opciones → el mínimo cabe pero el máximo no
 * supera           → ni el mínimo cabe
 * null             → no dijo presupuesto: no se muestra estado
 */
export function estadoPresupuesto(carrera, presupuesto) {
  if (presupuesto === null || presupuesto === undefined) return null;
  if (carrera.costoMax <= presupuesto) return 'entra';
  if (carrera.costoMin <= presupuesto) return 'algunas opciones';
  return 'supera';
}

/** Mínimo 0 = existe oferta pública sin pensión (no asegura ingreso ni que todo sea gratis). */
export function ofertaPublicaSinPension(carrera) {
  return carrera.costoMin === 0;
}
