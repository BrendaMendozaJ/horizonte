// Glosario: "Palabras que quizá nadie te explicó". BORRADOR.
// Reglas (ESPEC): lo escribe y lo REVISA una persona del equipo; el modelo no genera definiciones;
// un término sin revisar NO se publica. Para publicar uno: leerlo, corregirlo y poner
// `revisado: true` y `revisadoPor: "nombre de quien lo revisó"`. Mientras tanto la app dice que se están revisando.
//
// Las definiciones de abajo son un punto de partida escrito por Claude el 2 de diciembre de 2026,
// NO revisado por ninguna persona. Evitan afirmar datos que Horizonte no tiene.

export const TERMINOS_REQUERIDOS = ['carrera universitaria', 'programa técnico', 'pensión', 'examen de admisión', 'evaluación', 'beca', 'malla curricular'];

const borrador = (termino, definicion) => ({ termino, definicion, revisado: false, revisadoPor: null });

export const GLOSARIO = [
  borrador('carrera universitaria', 'Estudios que se hacen en una universidad. En el catálogo de Horizonte, cada carrera dice cuántos años dura.'),
  borrador('programa técnico', 'Estudios más prácticos y más cortos que una carrera universitaria. En el catálogo de Horizonte, cada programa dice cuántos años dura.'),
  borrador('pensión', 'Lo que se paga cada mes por estudiar. Los costos del catálogo son referenciales: no son una tarifa oficial.'),
  borrador('examen de admisión', 'Prueba que muchas instituciones piden para entrar. Cada una decide cómo y cuándo es: hay que averiguarlo.'),
  borrador('evaluación', 'Prueba o paso que algunas instituciones piden para entrar. Cada una decide cómo es: hay que averiguarlo.'),
  borrador('beca', 'Ayuda económica para estudiar. Horizonte no sabe qué becas existen ni si podrías recibirlas: revisa fuentes oficiales.'),
  borrador('malla curricular', 'La lista de cursos que se llevan durante la carrera, ordenados por años o ciclos.'),
];

const revisadoPorAlguien = (g) => g.revisado === true && typeof g.revisadoPor === 'string' && g.revisadoPor.trim() !== '' && typeof g.definicion === 'string' && g.definicion.trim() !== '';

/** Solo lo revisado por una persona, y solo término y definición (nada más sale al navegador). */
export function terminosPublicables(glosario = GLOSARIO) {
  return glosario.filter(revisadoPorAlguien).map(({ termino, definicion }) => ({ termino, definicion }));
}
