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

/** Pensión mínima referencial de S/ 0 en el catálogo. El CSV NO dice que sea oferta pública ni gratuita. */
export function pensionMinimaCero(carrera) {
  return carrera.costoMin === 0;
}
