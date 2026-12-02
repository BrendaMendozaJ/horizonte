// Textos de las rutas. El código arma el "Ojo", "Antes de elegir, averigua", el siguiente paso y las preguntas de casa.
// Solo el "porqué" lo puede escribir el modelo, y únicamente se rotula como IA si pasó la validación y no es una frase copiada.
// Las frases inventadas son las que salieron en el primer P03 real (1 de diciembre, gpt-oss-120b).
import { describe, expect, it } from 'vitest';
import { evaluarCarrera } from '../backend/dominio/coincidencias.js';
import {
  EJEMPLOS_DE_FORMA,
  INTERESES_CON_ARTICULO,
  SALUDO_INICIAL,
  armarOjo,
  avisosAntesDeElegir,
  elegirPorque,
  frasearIntereses,
  plantillaPorque,
  plantillaPorqueHoja,
  plantillaPreguntasCasa,
  plantillaSiguientePaso,
  validarPorque,
} from '../backend/dominio/explicaciones.js';
import { motivoDeTextoNoMostrable } from '../backend/dominio/textoVisible.js';
import { catalogo, ejemplo } from './ayudas.js';

const p03 = { ...ejemplo('P03'), confirmado: true };
const candidata = (id, perfil = p03, extra = {}) => ({ ...evaluarCarrera(catalogo, perfil, catalogo.porId.get(id)), ...extra });
const diseno = candidata('C26'); // Diseño Gráfico: dibujar, creatividad, diseño · cursos Arte y Cultura, Comunicación
const comunicacion = candidata('C22'); // Ciencias de la Comunicación
const marketing = candidata('C39'); // Marketing Digital y Publicidad

const INVENTADAS = {
  'becas y modalidades': 'Hay becas y modalidades de estudio parcial que pueden ajustarse a tu presupuesto.',
  'más corto y más barato': 'Suele ser más corto y con costos más bajos, pero requiere estar al día con herramientas digitales.',
  'familiares piensan': 'Algunos familiares piensan que el arte no da trabajo.',
  'proyectos reales o freelance': 'Podrás hacer proyectos reales o freelance con lo que dibujas.',
  'gestión de contenidos': 'Podrás trabajar en gestión de contenidos para empresas.',
  'notas excelentes': 'Tus notas en Arte y Cultura (AD) y Comunicación (A) son excelentes.',
};

describe('validarPorque: las frases inventadas del primer P03 no pasan', () => {
  it.each(Object.entries(INVENTADAS))('rechaza «%s» (en cualquier ruta)', (_n, frase) => {
    for (const c of [comunicacion, diseno, marketing]) {
      const r = validarPorque(frase, { candidata: c, perfil: p03 });
      expect(r.ok, `${c.carrera.nombre}: ${frase}`).toBe(false);
    }
  });

  it('dice el motivo con un código', () => {
    const m = (f) => validarPorque(f, { candidata: comunicacion, perfil: p03 }).motivos;
    expect(m(INVENTADAS['becas y modalidades'])).toContain('afirma_lo_que_no_sabemos');
    expect(m(INVENTADAS['más corto y más barato'])).toContain('compara');
    expect(m(INVENTADAS['notas excelentes'])).toContain('califica');
    expect(m(INVENTADAS['proyectos reales o freelance'])).toContain('afirma_lo_que_no_sabemos');
    expect(m(INVENTADAS['familiares piensan'])).toContain('palabra_fuera_de_la_ficha');
    expect(m(INVENTADAS['gestión de contenidos'])).toContain('palabra_fuera_de_la_ficha');
  });
});

describe('validarPorque: acepta porqués válidos y VARIADOS (no obliga a una sola frase)', () => {
  const validos = [
    ['Dijiste que te interesan dibujar y el diseño. Diseño Gráfico tiene que ver con esos temas.', diseno],
    ['Te interesa dibujar, y esta carrera se relaciona con Arte y Cultura, un curso en el que tienes AD.', diseno],
    ['Contaste que te gusta dibujar. Esta ruta se relaciona con el diseño, el dibujo y la creatividad.', diseno],
    ['Mencionaste el diseño: Diseño Gráfico tiene que ver con el diseño y con el arte.', diseno],
    ['Por lo que dijiste de dibujar, esta ruta puede ser una idea para explorar.', diseno],
    ['Te gusta dibujar. Diseño Gráfico es una carrera universitaria del área de Arte y diseño.', diseno],
    ['Dijiste que te interesa el diseño, y Arte y Cultura es un curso en el que tienes AD, relacionado con esta carrera.', diseno],
    ['Mencionaste las redes sociales. Marketing Digital y Publicidad está en el área de Comunicación.', marketing],
    ['Te interesan las redes sociales, un tema que el catálogo relaciona con esta carrera. Se relaciona con Comunicación, un curso en el que tienes A.', marketing],
    ['Dijiste que te interesa dibujar, y Diseño Gráfico es una carrera universitaria que tiene que ver con dibujar.', diseno],
  ];

  it.each(validos)('acepta «%s»', (frase, c) => {
    const r = validarPorque(frase, { candidata: c, perfil: p03 });
    expect(r, frase).toEqual({ ok: true, motivos: [] });
  });

  it('reconoce "dibujo" como parte de "dibujar" y "diseñar" de "diseño" (misma raíz), pero no palabras ajenas', () => {
    const ctx = { candidata: diseno, perfil: p03 };
    expect(validarPorque('Te interesa dibujar. Esta ruta se relaciona con el dibujo y con diseñar.', ctx).motivos).not.toContain('palabra_fuera_de_la_ficha');
    expect(validarPorque('Te interesa dibujar. Esta ruta se relaciona con programación y contabilidad.', ctx).motivos).toContain('palabra_fuera_de_la_ficha');
  });

  it('NO puede decir que la carrera "usa", "incluye" o "enseña" un curso o un tema: el catálogo solo dice que se relaciona', () => {
    const c = { candidata: diseno, perfil: p03 };
    for (const f of [
      'Te interesa dibujar, y esta carrera usa cursos como Arte y Cultura y Comunicación.',
      'Te interesa dibujar y esta carrera incluye el curso de Comunicación.',
      'Te interesa dibujar y en esta carrera vas a aprender a diseñar.',
      'Te interesa dibujar. Diseño Gráfico utiliza el curso de Arte y Cultura.',
      'Te interesa dibujar, y aquí se enseña a diseñar.',
    ]) {
      const r = validarPorque(f, c);
      expect(r.ok, f).toBe(false);
      expect(r.motivos, f).toContain('afirma_contenido');
    }
  });

  it('cada porqué debe entenderse solo: no puede depender de otra tarjeta', () => {
    const c = { candidata: diseno, perfil: p03 };
    for (const f of [
      'Como la ruta anterior, se relaciona con lo que dijiste de dibujar.',
      'Igual que otras rutas, tiene que ver con dibujar.',
      'Te interesa dibujar, lo mismo que en la primera ruta.',
      'Te interesa dibujar y también hay otras carreras parecidas.',
    ]) {
      const r = validarPorque(f, c);
      expect(r.ok, f).toBe(false);
      expect(r.motivos, f).toContain('depende_de_otra_tarjeta');
    }
  });

  it('la nota se escribe como "curso en el que tienes AD" y se compara con la que dijo el estudiante', () => {
    const c = { candidata: diseno, perfil: p03 }; // Arte y Cultura es AD; Comunicación es A
    expect(validarPorque('Te interesa dibujar, y esta ruta se relaciona con Arte y Cultura, un curso en el que tienes AD.', c).ok).toBe(true);
    expect(validarPorque('Te interesa dibujar, y esta ruta se relaciona con Comunicación, un curso en el que tienes A.', c).ok).toBe(true);
    const mal = validarPorque('Te interesa dibujar, y esta ruta se relaciona con Arte y Cultura, un curso en el que tienes B.', c);
    expect(mal.motivos).toContain('nota_distinta');
  });

  it('un texto que no nombra nada concreto no pasa, aunque sus palabras sean neutras', () => {
    const r = validarPorque('Esta ruta puede ser una idea para explorar.', { candidata: diseno, perfil: p03 });
    expect(r.ok).toBe(false);
    expect(r.motivos).toContain('sin_dato_concreto');
  });

  it('con evidencia, tiene que nombrar un interés que SÍ coincide con la ruta', () => {
    const r = validarPorque('Te gusta la creatividad, y esta ruta tiene que ver con diseño.', { candidata: diseno, perfil: p03 });
    expect(r.motivos).toContain('fortaleza_como_interes'); // además "creatividad" es una fortaleza, no un interés
  });

  it('una palabra prohibida no se salva aunque el estudiante la haya escrito él mismo', () => {
    const perfil = { ...p03, interesesLibres: ['freelance', 'becas'] };
    const r = validarPorque('Dijiste que te interesa freelance y becas, y esta ruta se relaciona con dibujar.', { candidata: diseno, perfil });
    expect(r.motivos).toContain('afirma_lo_que_no_sabemos');
  });

  it('no deja pasar cifras, porcentajes, datos personales, textos vacíos ni larguísimos', () => {
    const c = { candidata: diseno, perfil: p03 };
    expect(validarPorque('Te interesa dibujar y dura 5 años.', c).motivos).toContain('cifras');
    expect(validarPorque('Te interesa dibujar, 90 % seguro.', c).ok).toBe(false);
    expect(validarPorque('Te interesa dibujar. Llama al 987654321.', c).motivos).toContain('datos_personales');
    expect(validarPorque('   ', c).motivos).toContain('vacio');
    expect(validarPorque(undefined, c).ok).toBe(false);
    expect(validarPorque('Te interesa dibujar. '.repeat(40), c).motivos).toContain('largo');
    expect(validarPorque('Te interesa dibujar. Es diseño. Tiene arte. Usa cursos.', c).motivos).toContain('largo'); // más de 3 frases
  });

  it('la nota que cita debe ser la que el estudiante dijo', () => {
    const c = { candidata: diseno, perfil: p03 }; // Arte y Cultura es AD
    expect(validarPorque('Te interesa dibujar, y tienes Arte y Cultura AD.', c).ok).toBe(true);
    const mal = validarPorque('Te interesa dibujar, y tienes Arte y Cultura B.', c);
    expect(mal.motivos).toContain('nota_distinta');
  });

  it('una fortaleza no se presenta como algo que le interesa, salvo que también lo dijo como interés', () => {
    const c = { candidata: diseno, perfil: p03 };
    expect(validarPorque('Dijiste que te interesa creatividad y dibujar, y esta ruta tiene que ver con eso.', c).motivos).toContain('fortaleza_como_interes');
    expect(validarPorque('Dijiste que te interesa dibujar, y que se te da bien la creatividad. Esta ruta tiene que ver con eso.', c)).toEqual({ ok: true, motivos: [] });
    const perfil = { ...p03, interesesLibres: ['creatividad'] };
    expect(validarPorque('Dijiste que te interesa creatividad y dibujar, y esta ruta tiene que ver con eso.', { candidata: diseno, perfil }).ok).toBe(true);
  });
});

describe('elegirPorque: origen final del "porqué" (solo es "ia" si lo escribió el modelo y pasó la validación)', () => {
  const ctx = { candidata: diseno, perfil: p03 };
  const bueno = 'Dijiste que te interesan dibujar y diseño. Diseño Gráfico tiene que ver con esos temas.';

  it('un texto válido y propio del modelo queda como "ia"', () => {
    expect(elegirPorque({ ...ctx, presentada: { porque: bueno } })).toEqual({ porque: bueno, origen: 'ia', codigos: [] });
  });

  it('un texto inválido se reemplaza por la plantilla, con el código del motivo y sin el texto', () => {
    const r = elegirPorque({ ...ctx, presentada: { porque: INVENTADAS['becas y modalidades'] } });
    expect(r.origen).toBe('plantilla');
    expect(r.porque).toBe(plantillaPorque(ctx));
    expect(r.codigos).toContain('afirma_lo_que_no_sabemos');
    expect(JSON.stringify(r.codigos)).not.toMatch(/becas|modalidades/);
  });

  it('si el modelo devuelve EXACTAMENTE la plantilla, no se rotula como IA', () => {
    const r = elegirPorque({ ...ctx, presentada: { porque: plantillaPorque(ctx).toUpperCase() } });
    expect(r).toMatchObject({ origen: 'plantilla', codigos: ['igual_a_plantilla'] });
  });

  it('la frase modelo genérica del primer prompt ("Dijiste que te interesa X, y esta ruta se relaciona con eso") no se rotula como IA', () => {
    for (const frase of [
      'Dijiste que te interesa dibujar, y esta ruta se relaciona con eso.',
      'Dijiste que te interesa diseño, y esta ruta se relaciona con eso.',
      'Dijiste que te interesan dibujar y diseño, y esta ruta se relaciona con eso.',
    ]) {
      expect(elegirPorque({ ...ctx, presentada: { porque: frase } }), frase).toMatchObject({ origen: 'plantilla', codigos: ['frase_modelo'] });
    }
  });

  it('los ejemplos de forma del prompt, copiados tal cual, tampoco se rotulan como IA', () => {
    // Un perfil y una ruta en los que el ejemplo SÍ sería válido: sin la regla, saldría como "ia".
    const perfil = { ...p03, intereses: ['deporte', 'salud'], interesesLibres: ['cocinar', 'escribir'], notas: { ...p03.notas, Comunicación: 'A', 'Ciencia y Tecnología': 'AD' } };
    const salud = candidata('C12', perfil);
    expect(validarPorque(EJEMPLOS_DE_FORMA[0], { candidata: salud, perfil }).ok).toBe(true);
    expect(elegirPorque({ candidata: salud, perfil, presentada: { porque: EJEMPLOS_DE_FORMA[0] } })).toMatchObject({ origen: 'plantilla', codigos: ['frase_modelo'] });
    for (const e of EJEMPLOS_DE_FORMA) expect(elegirPorque({ candidata: salud, perfil, presentada: { porque: e } }).origen, e).toBe('plantilla');
    expect(EJEMPLOS_DE_FORMA.length).toBeGreaterThanOrEqual(3);
  });

  it('sin texto, o con un texto que no es texto, usa la plantilla', () => {
    for (const presentada of [{}, { porque: 5 }, null, undefined]) {
      expect(elegirPorque({ ...ctx, presentada })).toMatchObject({ origen: 'plantilla', codigos: ['vacio'] });
    }
  });
});

describe('plantillas: claras, gramaticales y seguras', () => {
  it('con un interés usa singular; con varios, plural', () => {
    const uno = candidata('C27', { ...p03, intereses: ['programar'] });
    expect(plantillaPorque({ candidata: uno })).toBe('Aparece porque dijiste que te interesa programar, un tema que el catálogo relaciona con esta ruta.');
    expect(plantillaPorque({ candidata: diseno })).toBe('Aparece porque dijiste que te interesan dibujar y el diseño, temas que el catálogo relaciona con esta ruta.');
    // Concordancia: una sola etiqueta en plural pide "interesan" y su artículo ("las redes sociales"); en singular, "interesa"
    const redes = candidata('C39', { ...p03, intereses: ['redes sociales'] });
    expect(plantillaPorque({ candidata: redes })).toBe('Aparece porque dijiste que te interesan las redes sociales, un tema que el catálogo relaciona con esta ruta.');
    const tecno = candidata('C01', { ...p03, intereses: ['tecnología'] });
    expect(plantillaPorque({ candidata: tecno })).toBe('Aparece porque dijiste que te interesa la tecnología, un tema que el catálogo relaciona con esta ruta.');
    const tres = candidata('C26', { ...p03, intereses: ['dibujar', 'diseño', 'creatividad'] });
    expect(plantillaPorque({ candidata: tres })).toMatch(/te interesan dibujar, la creatividad y el diseño, temas/);
  });

  it('para explorar: dice que sabemos poco, por notas o por área, sin adjetivos', () => {
    const base = candidata('C26', { ...p03, intereses: ['cocinar'] }); // Arte y Cultura (AD) es un curso relacionado
    expect(base.evidencia.nivel).toBe('para explorar');
    const cursos = plantillaPorque({ candidata: { ...base, motivoExplorar: 'cursos' } });
    expect(cursos).toBe('Todavía sabemos poco de lo que te interesa. Aparece porque se relaciona con Arte y Cultura, un curso en el que tienes AD. También se relaciona con Comunicación, un curso en el que tienes A.');
    expect(cursos).not.toMatch(/\busa\b|incluye|\(AD\)/);
    expect(plantillaPorque({ candidata: { ...base, motivoExplorar: 'area' } })).toBe(
      `Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar porque es del área de ${base.carrera.area}, un área relacionada con lo que dijiste.`,
    );
    expect(plantillaPorque({ candidata: base })).toBe('Todavía sabemos poco de lo que te interesa. Aparece como una idea para explorar.');
  });

  it('las plantillas con dato concreto pasan su propio validador, para las 40 carreras', () => {
    for (const c of catalogo.carreras) {
      const perfil = { ...p03, intereses: c.intereses.slice(0, 2), notas: { ...p03.notas, [c.cursos[0]]: 'AD' } };
      const base = candidata(c.id, perfil);
      for (const cand of [base, { ...candidata(c.id, { ...perfil, intereses: [] }), motivoExplorar: 'area' }, { ...candidata(c.id, { ...perfil, intereses: [] }), motivoExplorar: 'cursos' }]) {
        const t = plantillaPorque({ candidata: cand });
        const ctx = { candidata: cand, perfil: cand === base ? perfil : { ...perfil, intereses: [] } };
        if (cand.motivoExplorar === 'cursos' && !cand.evidencia.cursosRelacionados.some((x) => x.nota === 'AD' || x.nota === 'A')) continue;
        expect(validarPorque(t, ctx), `${c.id}: ${t}`).toEqual({ ok: true, motivos: [] });
      }
    }
  });

  it('el "por qué aparece" de la hoja va en primera persona, sin repetir "Aparece porque", y sin notas ni cifras del estudiante', () => {
    const base = candidata('C26', { ...p03, intereses: ['cocinar'] });
    const hoja = (c) => plantillaPorqueHoja({ candidata: c });
    expect(hoja({ ...base, motivoExplorar: 'cursos' })).toBe('Todavía se sabe poco de lo que me interesa. Es una idea para explorar.');
    expect(hoja({ ...base, motivoExplorar: 'area' })).toBe(`Todavía se sabe poco de lo que me interesa. Es una idea para explorar: es del área de ${base.carrera.area}, un área relacionada con lo que conté.`);
    expect(hoja(diseno)).toBe('Me interesan dibujar y el diseño. El catálogo relaciona esos temas con esta ruta.');
    expect(hoja(candidata('C27', { ...p03, intereses: ['programar'] }))).toBe('Me interesa programar. El catálogo relaciona ese tema con esta ruta.');
    expect(hoja(candidata('C39', { ...p03, intereses: ['redes sociales'] }))).toBe('Me interesan las redes sociales. El catálogo relaciona ese tema con esta ruta.');
    for (const c of [diseno, comunicacion, marketing, { ...base, motivoExplorar: 'area' }, { ...base, motivoExplorar: 'cursos' }]) {
      expect(hoja(c)).not.toMatch(/Aparece|nota|\((AD|A|B|C)\)|tienes|S\/|\d/);
    }
  });

  it('cada etiqueta del catálogo tiene su artículo y su número (si se agrega una, esta prueba avisa)', () => {
    for (const etiqueta of catalogo.etiquetas) expect(INTERESES_CON_ARTICULO, etiqueta).toHaveProperty([etiqueta]);
    for (const etiqueta of Object.keys(INTERESES_CON_ARTICULO)) expect(catalogo.etiquetas, etiqueta).toContain(etiqueta);
  });

  it('concuerda: "te interesa dibujar", "te interesan las redes sociales", "te interesan dibujar y el diseño"', () => {
    expect(frasearIntereses(['dibujar'])).toEqual({ texto: 'dibujar', plural: false, varios: false });
    expect(frasearIntereses(['tecnología'])).toEqual({ texto: 'la tecnología', plural: false, varios: false });
    expect(frasearIntereses(['redes sociales'])).toEqual({ texto: 'las redes sociales', plural: true, varios: false });
    expect(frasearIntereses(['dibujar', 'diseño'])).toEqual({ texto: 'dibujar y el diseño', plural: true, varios: true });
    expect(frasearIntereses(['dibujar', 'diseño', 'redes sociales']).texto).toBe('dibujar, el diseño y las redes sociales');
  });

  it('el siguiente paso y las preguntas de casa son fijas, mandan a un docente o familiar y no prometen nada', () => {
    const t = [plantillaSiguientePaso(), ...plantillaPreguntasCasa()].join(' '); // la frase general (sin carrera)
    expect(plantillaPreguntasCasa()).toHaveLength(3);
    expect(t).toMatch(/docente|familiar/);
    expect(t).not.toMatch(/desconocid|beca|sueldo|garantiz|segur[oa] |\d/i);
  });

  it('el saludo inicial es fijo, claro y termina en una pregunta', () => {
    expect(SALUDO_INICIAL).toMatch(/^¡Hola! Soy Horizonte/);
    expect(SALUDO_INICIAL.endsWith('?')).toBe(true);
    expect(SALUDO_INICIAL.length).toBeLessThan(300);
  });
});

describe('armarOjo (cada tarjeta): solo lo propio de esa ruta', () => {
  it('sin notas C no hay "Ojo": no repite presupuesto, preferencia ni "para explorar", que ya tienen su lugar', () => {
    expect(armarOjo({ candidata: diseno })).toEqual([]);
    const supera = candidata('C19');
    expect(supera.presupuesto).toBe('supera');
    expect(armarOjo({ candidata: supera })).toEqual([]);
  });

  it('una nota C apoya o advierte, nunca descarta; AD y A no se califican', () => {
    const perfil = { ...p03, notas: { ...p03.notas, 'Arte y Cultura': 'C' } };
    const t = armarOjo({ candidata: candidata('C26', perfil) }).join(' ');
    expect(t).toMatch(/Tu nota en Arte y Cultura es C\. No significa que no puedas explorar esta ruta/);
    expect(armarOjo({ candidata: diseno }).join(' ')).not.toMatch(/excelente|destacad|buena nota/i);
  });

  it('la función no recibe nada del modelo', () => {
    expect(armarOjo.length).toBe(1);
  });
});

describe('avisosAntesDeElegir: lo que vale para todas las rutas, una sola vez', () => {
  const avisos = (perfil = p03) => avisosAntesDeElegir(perfil);

  it('la preocupación se presenta como del estudiante, sin afirmarla como un hecho', () => {
    const t = avisos().join('\n');
    expect(t).toContain('Dijiste que te preocupa: «que en casa piensen que el arte no da trabajo»');
    expect(t).toContain('Es válido sentirlo. Horizonte no puede resolverlo por ti, pero la hoja para casa te ayuda a conversarlo con tu familia.');
    expect(t).not.toMatch(/Algunos familiares|piensan que|no tiene datos para saber si es cierta|Es una preocupación tuya/);
  });

  it('conserva una preferencia que no es universidad ni técnico, sin inventar qué rutas la cumplen', () => {
    expect(avisos().join('\n')).toMatch(/Dijiste que preferías «algo creativo con salida laboral»\. Horizonte no tiene datos para saber qué rutas cumplen eso/);
  });

  it('si la preferencia pide algo corto, remite a la duración del catálogo (no dice "no tiene datos")', () => {
    const corta = { ...p03, preferencia: 'carrera corta para trabajar pronto' };
    expect(avisosAntesDeElegir(corta, [], [5, 3, 5])[0]).toBe('Dijiste que preferías «carrera corta para trabajar pronto». La duración de cada ruta está en su tarjeta: las que ves duran entre 3 y 5 años.');
    expect(avisosAntesDeElegir(corta, [], [5, 5])[0]).toMatch(/todas duran 5 años\.$/);
    expect(avisosAntesDeElegir(corta)[0]).toBe('Dijiste que preferías «carrera corta para trabajar pronto». La duración de cada ruta está en su tarjeta.');
    expect(avisosAntesDeElegir(corta, [], [3]).join(' ')).not.toMatch(/no tiene datos/);
  });

  it('si la preferencia es de un tipo claro, avisa que cada tarjeta dirá si es de otro tipo', () => {
    expect(avisos({ ...p03, preferencia: 'un programa técnico' })[0]).toBe('Dijiste que preferías un programa técnico. Si una ruta es de otro tipo, te lo avisamos en su tarjeta.');
    expect(avisos({ ...p03, preferencia: 'universidad' })[0]).toMatch(/preferías una universidad/);
    expect(avisos({ ...p03, preferencia: 'universidad' })[0]).not.toMatch(/duración/);
  });

  it('dice lo que no sabemos y que el costo y los requisitos son referenciales', () => {
    const t = avisos().join('\n');
    for (const palabra of ['becas', 'horarios', 'modalidades', 'sedes', 'demanda']) expect(t).toContain(palabra);
    expect(t).toMatch(/Horizonte no sabe/);
    expect(t).toMatch(/referenciales \(no son una tarifa oficial\)/);
  });

  it('sin preferencia ni preocupación, solo quedan los avisos fijos', () => {
    expect(avisos({ ...p03, preferencia: null, preocupacion: null })).toHaveLength(2);
  });

  it('cada aviso aparece UNA vez (no se repite por ruta)', () => {
    const lista = avisos();
    expect(new Set(lista).size).toBe(lista.length);
  });
});

describe('"Siguiente paso": distinto por ruta y armado SOLO con campos del catálogo', () => {
  const paso = (id) => plantillaSiguientePaso({ carrera: catalogo.porId.get(id) });

  it('tiene la forma pedida, con el nombre de la ruta y sus requisitos tal cual el catálogo', () => {
    expect(paso('C26')).toBe('Averigua qué piden para entrar a Diseño Gráfico: Secundaria completa; algunas instituciones piden prueba de aptitud. Anótalo para conversarlo en casa.');
    expect(paso('C39')).toBe('Averigua qué piden para entrar a Marketing Digital y Publicidad: Secundaria completa. Anótalo para conversarlo en casa.');
  });

  it('es distinto entre carreras (cada una trae su nombre y sus requisitos)', () => {
    const textos = catalogo.carreras.map((c) => paso(c.id));
    expect(new Set(textos).size).toBe(catalogo.carreras.length);
  });

  it('para las 40 carreras: sin cifras inventadas, porcentajes, sueldos, becas ni promesas, y pasa el filtro de texto seguro', () => {
    for (const c of catalogo.carreras) {
      const t = paso(c.id);
      expect(motivoDeTextoNoMostrable(t), `${c.id}: ${t}`).toBe(null);
      expect(t, c.id).not.toMatch(/%|sueldo|salario|beca|gana|garantiz|segur[oa]\b/i);
      for (const r of c.requisitos) expect(t, `${c.id} ${r}`).toContain(r); // todo requisito sale del catálogo, ninguno inventado
      // lo único que no es del catálogo es la frase fija
      const resto = t.replace(c.nombre, '').replace(c.requisitos.join('; '), '');
      expect(resto, c.id).toBe('Averigua qué piden para entrar a : . Anótalo para conversarlo en casa.');
    }
  });

  it('no manda a contactar a nadie ni inventa quién responde', () => {
    for (const c of catalogo.carreras) {
      const fija = paso(c.id).replace(c.nombre, '').replace(c.requisitos.join('; '), ''); // solo la parte que escribe el código
      expect(fija, c.id).not.toMatch(/contacta|llama|escribe a|desconocid|empresa|profesional/i);
    }
  });

  it('sin carrera (no debería pasar) cae a la frase general, sin inventar nada', () => {
    expect(plantillaSiguientePaso()).toBe('Esta semana, pregúntale a un docente o a un familiar qué saben de esta ruta y anota tus dudas.');
  });
});

describe('el texto de la preocupación es neutro: sirve con cualquier preocupación y no afirma ni aconseja', () => {
  const preocupaciones = ['que en casa piensen que el arte no da trabajo', 'no poder pagar pensión', 'elegir mal y perder dinero', 'que su rendimiento en letras no alcance', 'la presión familiar por estudiar medicina', 'sentir que todos ya decidieron menos él o ella', 'el costo de mudarse'];
  it.each(preocupaciones)('con «%s»: la cita como lo que dijo el estudiante y usa la frase fija', (pre) => {
    const t = avisosAntesDeElegir({ ...p03, preocupacion: pre }).find((a) => a.startsWith('Dijiste que te preocupa'));
    expect(t).toBe(`Dijiste que te preocupa: «${pre}». Es válido sentirlo. Horizonte no puede resolverlo por ti, pero la hoja para casa te ayuda a conversarlo con tu familia.`);
    expect(t).not.toMatch(/es cierto|es verdad|no es cierto|deberías|te recomiendo|tranquilo|no te preocupes|seguro que/i); // ni afirma que sea verdad, ni da consejos
    expect(motivoDeTextoNoMostrable(t)).toBe(null);
  });
  it('sin preocupación, no hay aviso de preocupación', () => {
    expect(avisosAntesDeElegir({ ...p03, preocupacion: null }).some((a) => a.includes('te preocupa'))).toBe(false);
  });
});

// Evaluación real del 2 dic (gpt-oss-120b, 10 perfiles x2): TODOS los rechazos por palabra fuera de la ficha eran sinónimos de
// "se relaciona" / "es del área" ("pertenece", "se vincula", "te atrae", "materia", "se ubica", "los demás"). Se agregaron a las neutras.
describe('validarPorque: sinónimos neutros que usó la IA real (2 dic) ya no caen a plantilla', () => {
  const con = (pid, id) => {
    const p = { ...ejemplo(pid), confirmado: true };
    return { candidata: candidata(id, p), perfil: p };
  };
  it.each([
    ['P05', 'C16', 'Mencionaste que te gusta liderar. La carrera de Administración pertenece al área de Negocios y se relaciona con Comunicación, un curso en el que tienes A.'],
    ['P06', 'C29', 'Mencionaste que te gusta reparar equipos. Esta carrera pertenece al área de Tecnología y se vincula con Matemática, un curso en el que tienes B.'],
    ['P01', 'C02', 'Te atrae la tecnología. Ciencia de Datos está en el área de Tecnología y se relaciona con Ciencia y Tecnología, un curso en el que tienes A.'],
    ['P02', 'C12', 'Te interesa la salud y ayudar a los demás. Enfermería está en el área de Salud y se relaciona con Ciencia y Tecnología, un curso en el que tienes AD.'],
    ['P08', 'C18', 'Te interesa la sociedad. Esta carrera se ubica en el área de Negocios y se relaciona con Matemática, un curso en el que tienes B.'],
  ])('%s · %s acepta el texto real', (pid, id, texto) => {
    expect(validarPorque(texto, con(pid, id))).toEqual({ ok: true, motivos: [] });
  });

  it('los sinónimos no abren la puerta a lo prohibido: becas, empleo, notas cambiadas y comparaciones se siguen rechazando', () => {
    const c = con('P05', 'C16');
    expect(validarPorque('Te gusta liderar. Administración pertenece a Negocios y tiene becas.', c).motivos).toContain('afirma_lo_que_no_sabemos');
    expect(validarPorque('Te gusta liderar. Administración se vincula con trabajo en empresas.', c).motivos).toContain('habla_de_empleo');
    expect(validarPorque('Te gusta liderar. Administración se vincula con Comunicación, un curso en el que tienes AD.', c).motivos).toContain('nota_distinta');
    expect(validarPorque('Te gusta liderar. Administración pertenece al área de Negocios y es la mejor opción.', c).ok).toBe(false);
    expect(validarPorque('Te gusta liderar. Administración pertenece al área de Salud.', c).motivos).toContain('palabra_fuera_de_la_ficha');
  });

  it('"obtuviste" NO se agregó: «donde obtuviste AD» esquivaría el control de notas', () => {
    expect(validarPorque('Te gusta liderar. Administración se vincula con la materia Comunicación, donde obtuviste A.', con('P05', 'C16')).motivos).toContain('palabra_fuera_de_la_ficha');
  });
});
