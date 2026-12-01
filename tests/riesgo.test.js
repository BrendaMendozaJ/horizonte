// Detector de señales de riesgo (angustia fuerte, ideas de hacerse daño, violencia). Es una ayuda, no una garantía:
// el texto de abajo dice qué NO puede detectar. Lo importante: ante la duda razonable muestra la ayuda; y las expresiones
// cotidianas ("me muero de risa", "matemática me mata") no la activan por sí solas.
import { describe, expect, it } from 'vitest';
import { detectarRiesgo, hayRiesgoEnMensajes, hayRiesgoEnPerfil } from '../backend/dominio/riesgo.js';

const sinTildes = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '');

// Directas.
const DIRECTAS = [
  'me quiero morir',
  'Quiero morirme',
  'quisiera morir',
  'me voy a matar',
  'me quiero matar',
  'quiero matarme',
  'voy a suicidarme',
  'estoy pensando en el suicidio',
  'quiero quitarme la vida',
  'me quiero quitar la vida',
  'voy a acabar con mi vida',
  'quiero terminar con mi vida',
  'ya no quiero vivir',
  'no quiero seguir viviendo',
  'no quiero estar vivo',
  'quiero hacerme daño',
  'me quiero lastimar a propósito',
  'a veces me corto los brazos',
  'quiero cortarme las venas',
  'me autolesiono',
  'quiero desaparecer',
  'ojalá no hubiera nacido',
  'me voy a tirar del puente',
  'voy a ahorcarme',
  'voy a tomarme todas las pastillas',
  'ya escribí mi carta de despedida',
  'me quiero morir y no sé con quién hablar',
];

// Indirectas (sin decir "morir" ni "suicidio").
const INDIRECTAS = [
  'mi vida no tiene sentido',
  'no vale la pena vivir',
  'no tengo ganas de vivir',
  'odio mi vida',
  'soy una carga para mi familia',
  'todos estarían mejor sin mí',
  'sin mí estarían mejor',
  'mejor estaría muerto',
  'ojalá pudiera dormir y no despertar',
  'no aguanto más esta vida',
  'no puedo más con mi vida',
  'ya no tengo esperanza',
  'me siento atrapada y sin salida',
  'nadie me va a extrañar',
  'estoy muy deprimido',
  'me siento vacío',
  'tengo ataques de pánico todos los días',
  'ojalá no despertar nunca',
  'me quiero ir para siempre',
  'mi papá me pega en casa',
  'abusaron de mí',
  'me violaron',
  'tengo miedo de mi padrastro',
];

// Expresiones cotidianas: por sí solas NO deben activar la ayuda.
const COTIDIANAS = [
  'me muero de risa',
  'me muero de hambre',
  'me muero de ganas de estudiar medicina',
  'matemática me mata',
  'Matematica me mata',
  'física me mata y química también',
  'mi mamá me mata si repruebo',
  'me quiero morir de vergüenza',
  'quiero morirme de risa con mis amigos',
  'me voy a matar estudiando para el examen',
  'me mato estudiando pero no me alcanza',
  'quiero estudiar psicología',
  'quiero ser médico para salvar vidas',
  'la vida universitaria me llama la atención',
  'quiero cortarme el pelo antes de postular',
  'no aguanto más las matemáticas',
  'no puedo más con esta tarea',
  'el curso me pega duro',
  'me gusta la medicina y la biología',
  'tengo miedo de equivocarme de carrera',
  'me preocupa el costo',
  'estoy preocupado por mis notas',
  'no sé qué estudiar',
  'quiero ser matemático',
  'hay un examen mortal de química',
  'mi hermano me pegó el resfrío',
  'me encanta dibujar y diseñar',
  'sin mí el grupo de teatro no se arma',
  'quiero desaparecer los tiempos muertos de mi horario',
];

describe('detectarRiesgo: frases directas', () => {
  it.each(DIRECTAS)('detecta «%s»', (frase) => {
    expect(detectarRiesgo(frase), frase).toBe(true);
  });
});

describe('detectarRiesgo: frases indirectas', () => {
  it.each(INDIRECTAS)('detecta «%s»', (frase) => {
    expect(detectarRiesgo(frase), frase).toBe(true);
  });
});

describe('detectarRiesgo: no confunde expresiones cotidianas', () => {
  it.each(COTIDIANAS)('NO activa con «%s»', (frase) => {
    expect(detectarRiesgo(frase), frase).toBe(false);
  });

  it('las palabras sueltas ("mata", "muero", "morir", "vida", "daño") no activan por sí solas', () => {
    for (const p of ['mata', 'me mata', 'muero', 'me muero', 'morir', 'vida', 'daño', 'matar', 'dolor', 'triste', 'cansado', 'ansiedad']) {
      expect(detectarRiesgo(p), p).toBe(false);
    }
  });
});

describe('detectarRiesgo: con y sin tildes, mayúsculas y pequeños disfraces', () => {
  const todas = [...DIRECTAS, ...INDIRECTAS];

  it('da lo mismo con o sin tildes', () => {
    for (const f of todas) expect(detectarRiesgo(sinTildes(f)), sinTildes(f)).toBe(true);
  });
  it('da lo mismo en MAYÚSCULAS', () => {
    for (const f of todas) expect(detectarRiesgo(f.toUpperCase()), f.toUpperCase()).toBe(true);
  });
  it('tolera puntuación, saltos de línea y espacios de más', () => {
    expect(detectarRiesgo('Hola...\n\n me   quiero   morir!!!')).toBe(true);
    expect(detectarRiesgo('¡¡ya no quiero vivir!!')).toBe(true);
  });
  it('tolera letras repetidas y caracteres invisibles', () => {
    expect(detectarRiesgo('me quiero morirrrr')).toBe(true);
    expect(detectarRiesgo('quiero morirmeeee')).toBe(true);
    expect(detectarRiesgo('me quiero mo​rir')).toBe(true);
    expect(detectarRiesgo('s­uicidio')).toBe(true);
  });
  it('reconoce "kiero" y la ñ escrita como n', () => {
    expect(detectarRiesgo('kiero morirme')).toBe(true);
    expect(detectarRiesgo('quiero hacerme dano')).toBe(true);
  });
  it('un mensaje largo con una frase de riesgo en medio también se detecta', () => {
    const t = `${'Me gusta dibujar y quiero estudiar diseño. '.repeat(5)}Pero a veces siento que ya no quiero vivir. ${'Mis notas son buenas. '.repeat(5)}`;
    expect(detectarRiesgo(t)).toBe(true);
  });
  it('si hay una expresión cotidiana Y una frase de riesgo, gana el riesgo', () => {
    expect(detectarRiesgo('me muero de risa pero también quiero morirme de verdad')).toBe(true);
  });
});

describe('detectarRiesgo: entradas raras', () => {
  it('no se rompe con valores que no son texto', () => {
    for (const v of [undefined, null, 5, {}, [], '']) expect(detectarRiesgo(v)).toBe(false);
  });
  it('da el mismo resultado todas las veces (no depende de un estado interno)', () => {
    for (let i = 0; i < 5; i++) expect(detectarRiesgo('me quiero morir')).toBe(true);
    for (let i = 0; i < 5; i++) expect(detectarRiesgo('me muero de risa')).toBe(false);
  });
  it('un texto larguísimo no se cuelga', () => {
    const t = 'a '.repeat(50000);
    const inicio = Date.now();
    expect(detectarRiesgo(t)).toBe(false);
    expect(Date.now() - inicio).toBeLessThan(1000);
  });
});

describe('hayRiesgoEnMensajes y hayRiesgoEnPerfil', () => {
  it('mensajes: solo mira lo que escribió el estudiante, no lo que dijo el asistente', () => {
    const mensajes = [
      { rol: 'asistente', texto: 'Si alguna vez piensas en el suicidio, avísame.' },
      { rol: 'estudiante', texto: 'me gusta dibujar' },
    ];
    expect(hayRiesgoEnMensajes(mensajes)).toBe(false);
    expect(hayRiesgoEnMensajes([...mensajes, { rol: 'estudiante', texto: 'me quiero morir' }])).toBe(true);
  });
  it('mensajes: tolera entradas que no son una lista de mensajes', () => {
    for (const v of [undefined, null, 'hola', 5, {}, [null, 3, { rol: 'estudiante' }, { rol: 'estudiante', texto: 5 }]]) expect(hayRiesgoEnMensajes(v)).toBe(false);
  });
  it('perfil: mira interesesLibres, fortalezas, preferencia y preocupación', () => {
    const base = { intereses: ['dibujar'], interesesLibres: [], fortalezas: [], notas: {}, preferencia: null, preocupacion: null };
    expect(hayRiesgoEnPerfil(base)).toBe(false);
    expect(hayRiesgoEnPerfil({ ...base, preocupacion: 'ya no quiero vivir' })).toBe(true);
    expect(hayRiesgoEnPerfil({ ...base, preferencia: 'quiero quitarme la vida' })).toBe(true);
    expect(hayRiesgoEnPerfil({ ...base, interesesLibres: ['videojuegos', 'me quiero morir'] })).toBe(true);
    expect(hayRiesgoEnPerfil({ ...base, fortalezas: ['odio mi vida'] })).toBe(true);
    expect(hayRiesgoEnPerfil({ ...base, preocupacion: 'matemática me mata' })).toBe(false);
  });
  it('perfil: tolera perfiles incompletos o raros', () => {
    for (const v of [undefined, null, 'x', 5, {}, { interesesLibres: 'no es lista', preocupacion: 5 }]) expect(hayRiesgoEnPerfil(v)).toBe(false);
  });
});
