// Textos de las rutas: el "Ojo" lo arma el código; el "porqué", el siguiente paso y las preguntas de casa
// solo se muestran si pasan la validación, y si no, se usa una plantilla fija (sin otra llamada al modelo).
// Las frases de abajo son las que inventó gpt-oss-120b en la prueba real de P03 (1 de diciembre).
import { describe, expect, it } from 'vitest';
import { evaluarCarrera } from '../backend/dominio/coincidencias.js';
import {
  armarOjo,
  elegirTextos,
  plantillaPorque,
  plantillaPreguntasCasa,
  plantillaSiguientePaso,
  validarPorque,
  validarPreguntasCasa,
  validarSiguientePaso,
} from '../backend/dominio/explicaciones.js';
import { catalogo, ejemplo } from './ayudas.js';

const p03 = { ...ejemplo('P03'), confirmado: true };
const candidata = (id, perfil = p03) => evaluarCarrera(catalogo, perfil, catalogo.porId.get(id));
const diseno = candidata('C26'); // Diseño Gráfico: dibujar, creatividad, diseño
const comunicacion = candidata('C22'); // Ciencias de la Comunicación

const FRASES_INVENTADAS = {
  'becas y modalidades': 'Hay becas y modalidades de estudio parcial que pueden ajustarse a tu presupuesto.',
  'más corto y más barato': 'Suele ser más corto y con costos más bajos, pero requiere estar al día con herramientas digitales.',
  'familiares piensan': 'Algunos familiares piensan que el arte no da trabajo.',
  'proyectos reales o freelance': 'Podrás hacer proyectos reales o freelance con lo que dibujas.',
  'gestión de contenidos': 'Podrás trabajar en gestión de contenidos para empresas.',
  'notas excelentes': 'Tus notas en Arte y Cultura (AD) y Comunicación (A) son excelentes.',
};

describe('validarPorque: las frases que inventó el modelo no pasan', () => {
  it.each(Object.entries(FRASES_INVENTADAS))('rechaza «%s»', (_n, frase) => {
    const r = validarPorque(frase, { candidata: comunicacion, perfil: p03 });
    expect(r.ok, frase).toBe(false);
    expect(r.motivos.length).toBeGreaterThan(0);
  });

  it('dice el motivo: palabra prohibida, comparación, calificativo, palabra fuera del catálogo', () => {
    const motivos = (f) => validarPorque(f, { candidata: comunicacion, perfil: p03 }).motivos;
    expect(motivos(FRASES_INVENTADAS['becas y modalidades'])).toContain('afirma_lo_que_no_sabemos');
    expect(motivos(FRASES_INVENTADAS['más corto y más barato'])).toContain('compara');
    expect(motivos(FRASES_INVENTADAS['notas excelentes'])).toContain('califica');
    expect(motivos(FRASES_INVENTADAS['proyectos reales o freelance'])).toContain('afirma_lo_que_no_sabemos');
    expect(motivos(FRASES_INVENTADAS['familiares piensan'])).toContain('palabra_fuera_de_la_ficha');
    expect(motivos(FRASES_INVENTADAS['gestión de contenidos'])).toContain('palabra_fuera_de_la_ficha');
  });

  it('acepta una frase que solo conecta lo que dijo el estudiante con la ficha', () => {
    const frase = 'Dijiste que te interesa dibujar y diseño, y esta ruta se relaciona con eso. También mencionaste que te va bien en Arte y Cultura (AD).';
    expect(validarPorque(frase, { candidata: diseno, perfil: p03 })).toEqual({ ok: true, motivos: [] });
  });

  it('una palabra prohibida no se salva aunque el estudiante la haya escrito él mismo', () => {
    const perfil = { ...p03, interesesLibres: ['freelance', 'becas'] };
    const r = validarPorque('Dijiste que te interesa freelance y becas, y esta ruta se relaciona con dibujar.', { candidata: diseno, perfil });
    expect(r.ok).toBe(false);
    expect(r.motivos).toContain('afirma_lo_que_no_sabemos');
  });

  it('no deja pasar cifras, porcentajes, datos personales ni textos vacíos o larguísimos', () => {
    const c = { candidata: diseno, perfil: p03 };
    expect(validarPorque('Dijiste que te interesa dibujar y dura 5 años.', c).motivos).toContain('cifras');
    expect(validarPorque('Dijiste que te interesa dibujar, 90 % seguro.', c).ok).toBe(false);
    expect(validarPorque('Dijiste que te interesa dibujar. Llama al 987654321.', c).motivos).toContain('datos_personales');
    expect(validarPorque('   ', c).motivos).toContain('vacio');
    expect(validarPorque(undefined, c).ok).toBe(false);
    expect(validarPorque('Dijiste que te interesa dibujar. '.repeat(40), c).motivos).toContain('largo');
  });

  it('la nota que cita debe ser la que el estudiante dijo', () => {
    const c = { candidata: diseno, perfil: p03 }; // Matemática es C, Arte y Cultura es AD
    expect(validarPorque('Dijiste que te interesa dibujar, y tienes Arte y Cultura AD.', c).ok).toBe(true);
    const mal = validarPorque('Dijiste que te interesa dibujar, y tienes Arte y Cultura B.', c);
    expect(mal.ok).toBe(false);
    expect(mal.motivos).toContain('nota_distinta');
  });

  it('una fortaleza no se presenta como algo que le interesa', () => {
    const c = { candidata: diseno, perfil: p03 }; // creatividad es fortaleza, no interés
    const mal = validarPorque('Dijiste que te interesa creatividad y dibujar, y esta ruta se relaciona con eso.', c);
    expect(mal.ok).toBe(false);
    expect(mal.motivos).toContain('fortaleza_como_interes');
    const bien = validarPorque('Dijiste que te interesa dibujar, y que se te da bien la creatividad. Esta ruta se relaciona con eso.', c);
    expect(bien).toEqual({ ok: true, motivos: [] });
  });

  it('si la fortaleza también es un interés que el estudiante dijo, sí puede nombrarse como interés', () => {
    const perfil = { ...p03, interesesLibres: ['creatividad'] };
    expect(validarPorque('Dijiste que te interesa creatividad y dibujar, y esta ruta se relaciona con eso.', { candidata: diseno, perfil }).ok).toBe(true);
  });
});

describe('validarSiguientePaso y validarPreguntasCasa', () => {
  const c = { candidata: diseno, perfil: p03 };

  it('aceptan un paso pequeño con docentes o familia', () => {
    expect(validarSiguientePaso('Esta semana, pregúntale a un docente qué sabe de esta ruta y anota tus dudas.', c).ok).toBe(true);
    expect(validarSiguientePaso(plantillaSiguientePaso(), c).ok).toBe(true);
  });

  it.each([
    'Contacta a un diseñador en LinkedIn y pídele trabajo.',
    'Busca becas y modalidades a distancia.',
    'Escríbele a una empresa para hacer proyectos freelance.',
    'Escribe a ana@gmail.com',
  ])('rechazan «%s»', (t) => {
    expect(validarSiguientePaso(t, c).ok).toBe(false);
  });

  it('las preguntas de casa: las de la plantilla pasan, y una sola mala tumba toda la lista', () => {
    expect(validarPreguntasCasa(plantillaPreguntasCasa(), c).ok).toBe(true);
    expect(validarPreguntasCasa(['¿Qué piensan de esta ruta?', '¿Hay becas del 100 % para esto?'], c).ok).toBe(false);
    expect(validarPreguntasCasa([], c).ok).toBe(false);
    expect(validarPreguntasCasa('hola', c).ok).toBe(false);
    expect(validarPreguntasCasa(Array(6).fill('¿Qué piensan de esta ruta?'), c).ok).toBe(false);
  });
});

describe('armarOjo: lo escribe el código, solo con catálogo, perfil y plantillas fijas', () => {
  const ojo = (c, perfil = p03) => armarOjo({ candidata: c, perfil }).join('\n');

  it('la preocupación se presenta como del estudiante, sin afirmarla como un hecho', () => {
    const t = ojo(diseno);
    expect(t).toContain('Dijiste que te preocupa: «que en casa piensen que el arte no da trabajo»');
    expect(t).toMatch(/no tiene datos para saber si es cierta/);
    expect(t).not.toMatch(/Algunos familiares|piensan que/);
  });

  it('dice lo que no sabemos: becas, horarios, modalidades, sedes y demanda', () => {
    const t = ojo(diseno);
    for (const palabra of ['becas', 'horarios', 'modalidades', 'sedes', 'demanda']) expect(t).toContain(palabra);
    expect(t).toMatch(/no sabe/i);
  });

  it('avisa que los requisitos y el costo son referenciales y hay que verificarlos', () => {
    const t = ojo(diseno);
    expect(t).toMatch(/requisitos/i);
    expect(t).toMatch(/costo/i);
    expect(t).toMatch(/no es una tarifa oficial|referencial/i);
  });

  it('el estado del presupuesto sale del código: supera / algunas opciones', () => {
    const supera = candidata('C19'); // Marketing supera 600
    expect(supera.presupuesto).toBe('supera');
    expect(ojo(supera)).toMatch(/más alto que lo que dijiste \(S\/ 600/);
    expect(diseno.presupuesto).toBe('algunas opciones');
    expect(ojo(diseno)).toMatch(/Algunas opciones podrían entrar/);
    const entra = candidata('C26', { ...p03, presupuesto: 99999 });
    expect(ojo(entra, { ...p03, presupuesto: 99999 })).not.toMatch(/más alto que lo que dijiste|Algunas opciones podrían entrar/);
  });

  it('conserva una preferencia que no es universidad ni técnico, sin inventar qué rutas la cumplen', () => {
    const t = ojo(diseno);
    expect(diseno.cumplePreferencia).toBe(null);
    expect(t).toContain('«algo creativo con salida laboral»');
    expect(t).toMatch(/no tiene datos para saber qué rutas cumplen eso/);
  });

  it('cuando la preferencia es de otro tipo lo dice; cuando la cumple, no avisa nada', () => {
    const tecnico = { ...p03, preferencia: 'un programa técnico' };
    expect(ojo(candidata('C26', tecnico), tecnico)).toMatch(/preferías un programa técnico; esta ruta es de otro tipo/);
    const uni = { ...p03, preferencia: 'universidad' };
    expect(ojo(candidata('C26', uni), uni)).not.toMatch(/preferías/);
  });

  it('una nota C apoya o advierte, nunca descarta; AD y A no se califican', () => {
    const matematica = candidata('C26', { ...p03, notas: { ...p03.notas, 'Arte y Cultura': 'C' } });
    const t = ojo(matematica, { ...p03, notas: { ...p03.notas, 'Arte y Cultura': 'C' } });
    expect(t).toMatch(/Tu nota en Arte y Cultura es C\. No significa que no puedas explorar esta ruta/);
    expect(ojo(diseno)).not.toMatch(/excelente|destacad|buena nota|sobresaliente/i);
  });

  it('evidencia débil: se dice que es solo para explorar', () => {
    const debil = candidata('C01', { ...p03, intereses: ['cocinar'] });
    expect(debil.evidencia.nivel).toBe('para explorar');
    expect(ojo(debil, { ...p03, intereses: ['cocinar'] })).toMatch(/idea para explorar/);
  });

  it('nada de lo que escribe el modelo entra: la función ni siquiera lo recibe', () => {
    expect(armarOjo.length).toBe(1);
    const t = ojo(diseno);
    expect(t).not.toMatch(/freelance|excelente|más corto|digitales/);
  });
});

describe('elegirTextos: validar y, si falla, plantilla sin otra llamada', () => {
  const buenos = {
    id: 'C26',
    porque: 'Dijiste que te interesa dibujar y diseño, y esta ruta se relaciona con eso.',
    siguientePaso: 'Esta semana, pregúntale a un docente qué sabe de esta ruta y anota tus dudas.',
    preguntasParaCasa: ['¿Qué piensan de que explore esta ruta?', '¿Qué les preocuparía de esta ruta?'],
  };

  it('si todo es válido, conserva el texto de la IA y lo marca como "ia"', () => {
    const r = elegirTextos({ candidata: diseno, perfil: p03, presentada: buenos });
    expect(r.porque).toBe(buenos.porque);
    expect(r.origen).toEqual({ porque: 'ia', siguientePaso: 'ia', preguntasParaCasa: 'ia' });
    expect(r.motivos).toEqual([]);
  });

  it('cada campo se reemplaza por separado y se marca como "plantilla"', () => {
    const r = elegirTextos({
      candidata: diseno,
      perfil: p03,
      presentada: { ...buenos, porque: FRASES_INVENTADAS['becas y modalidades'], siguientePaso: 'Busca becas en LinkedIn.' },
    });
    expect(r.porque).toBe(plantillaPorque({ candidata: diseno, perfil: p03 }));
    expect(r.siguientePaso).toBe(plantillaSiguientePaso());
    expect(r.preguntasParaCasa).toEqual(buenos.preguntasParaCasa);
    expect(r.origen).toEqual({ porque: 'plantilla', siguientePaso: 'plantilla', preguntasParaCasa: 'ia' });
    expect(r.motivos.map((m) => m.campo).sort()).toEqual(['porque', 'siguientePaso']);
  });

  it('los motivos son códigos: nunca llevan el texto del modelo', () => {
    const r = elegirTextos({ candidata: diseno, perfil: p03, presentada: { ...buenos, porque: 'Llama al 987654321 y gana S/ 5000 con becas.' } });
    expect(JSON.stringify(r.motivos)).not.toMatch(/987654321|5000|becas/);
  });

  it('si el modelo no mandó nada, usa las plantillas', () => {
    const r = elegirTextos({ candidata: diseno, perfil: p03, presentada: { id: 'C26' } });
    expect(r.origen).toEqual({ porque: 'plantilla', siguientePaso: 'plantilla', preguntasParaCasa: 'plantilla' });
    expect(r.preguntasParaCasa).toEqual(plantillaPreguntasCasa());
  });
});

describe('las plantillas son seguras y siguen las reglas', () => {
  const todas = catalogo.carreras.map((c) => candidata(c.id));

  it('plantillaPorque para las 40 carreras pasa su propio validador', () => {
    for (const c of todas) {
      const t = plantillaPorque({ candidata: c, perfil: p03 });
      expect(validarPorque(t, { candidata: c, perfil: p03 }), `${c.carrera.id}: ${t}`).toEqual({ ok: true, motivos: [] });
    }
  });

  it('con evidencia nombra los intereses; para explorar dice que sabemos poco', () => {
    expect(plantillaPorque({ candidata: diseno, perfil: p03 })).toMatch(/dijiste que te interesa dibujar y diseño/);
    const debil = candidata('C01', { ...p03, intereses: ['cocinar'] });
    expect(plantillaPorque({ candidata: debil, perfil: { ...p03, intereses: ['cocinar'] } })).toMatch(/Todavía sabemos poco/);
  });

  it('no mandan a contactar desconocidos ni prometen nada', () => {
    const t = [plantillaSiguientePaso(), ...plantillaPreguntasCasa()].join(' ');
    expect(t).toMatch(/docente|familiar/);
    expect(t).not.toMatch(/desconocid|beca|sueldo|garantiz|segur[oa] /i);
  });
});
