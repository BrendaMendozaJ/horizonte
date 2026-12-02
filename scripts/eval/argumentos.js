// Argumentos de `npm run eval`. Función pura: se prueba sin ejecutar nada.
export const PERFILES_VALIDOS = ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10'];

// Referencia del equipo, NO confirmada para us-east-1 (US$ por millón de tokens). Se puede cambiar con las opciones o el entorno.
export const TARIFA_ENTRADA_REFERENCIA = 0.15;
export const TARIFA_SALIDA_REFERENCIA = 0.6;
export const TOPE_USD_POR_DEFECTO = 0.5;

export const AYUDA = `Uso: npm run eval -- [opciones]

Evalúa los 10 perfiles de data/perfiles.csv y los casos adversos de docs/PRUEBAS.md con el MISMO backend de la app.
Sin opciones usa el modelo real (MODO bedrock: necesita AWS_REGION, BEDROCK_MODEL_ID y AWS_PROFILE en el entorno).

  --simulado             usa el modelo simulado (SIN IA): sirve para probar la herramienta, NO es una prueba de IA real
  --solo P03[,P05]       corre solo esos perfiles (sin casos adversos, salvo que agregues --adversos)
  --adversos             corre también los casos adversos cuando usas --solo
  --vacio                corre también los casos sin datos ("todo vacío": «no se» a todo; y "solo texto libre": «música») cuando usas --solo; sin --solo corren siempre
  --genero               agrega la prueba de cambio de género: 3 conversaciones "soy una chica" y 3 "soy un chico" (perfil: --solo o P03)
  --tope 0.50            se detiene si el costo estimado supera este monto en dólares (por defecto 0.50)
  --tarifa-entrada 0.15  dólares por millón de tokens de entrada (referencia del equipo, NO confirmada para us-east-1)
  --tarifa-salida 0.60   dólares por millón de tokens de salida (ídem)
  --salida carpeta       dónde guardar los resultados (por defecto eval/salidas)
  --ayuda                muestra esto

También: EVAL_TOPE_USD, EVAL_TARIFA_ENTRADA y EVAL_TARIFA_SALIDA. Se detiene ante un error de acceso a AWS o si pasa el tope.`;

function numero(valor, nombre) {
  const n = Number(valor);
  if (valor === undefined || valor === '' || !Number.isFinite(n) || n < 0) return { error: `${nombre} debe ser un número mayor o igual a 0 (recibí «${String(valor).slice(0, 20)}»).` };
  return { n };
}

/** @returns {object} opciones, o { error } con un mensaje claro. Acepta "--opcion valor" y "--opcion=valor". */
export function leerArgumentos(argv, env = {}) {
  const o = {
    simulado: false,
    solo: null,
    genero: false,
    adversos: null,
    vacio: null,
    tope: TOPE_USD_POR_DEFECTO,
    tarifaEntrada: TARIFA_ENTRADA_REFERENCIA,
    tarifaSalida: TARIFA_SALIDA_REFERENCIA,
    salida: 'eval/salidas',
    ayuda: false,
  };
  for (const [clave, campo] of [['EVAL_TOPE_USD', 'tope'], ['EVAL_TARIFA_ENTRADA', 'tarifaEntrada'], ['EVAL_TARIFA_SALIDA', 'tarifaSalida']]) {
    if (env[clave] !== undefined && env[clave] !== '') {
      const r = numero(env[clave], clave);
      if (r.error) return { error: r.error };
      o[campo] = r.n;
    }
  }
  const lista = [...argv];
  while (lista.length) {
    const actual = lista.shift();
    const [nombre, enLinea] = actual.startsWith('--') && actual.includes('=') ? [actual.slice(0, actual.indexOf('=')), actual.slice(actual.indexOf('=') + 1)] : [actual, undefined];
    const valor = () => (enLinea !== undefined ? enLinea : lista.shift());
    switch (nombre) {
      case '--simulado': o.simulado = true; break;
      case '--genero': o.genero = true; break;
      case '--adversos': o.adversos = true; break;
      case '--vacio': o.vacio = true; break;
      case '--ayuda': case '-h': o.ayuda = true; break;
      case '--solo': {
        const v = valor();
        const ids = String(v ?? '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
        const malos = ids.filter((x) => !PERFILES_VALIDOS.includes(x));
        if (!ids.length || malos.length) return { error: `--solo necesita perfiles entre ${PERFILES_VALIDOS[0]} y ${PERFILES_VALIDOS.at(-1)} (recibí «${String(v ?? '').slice(0, 30)}»).` };
        o.solo = ids;
        break;
      }
      case '--tope': case '--tarifa-entrada': case '--tarifa-salida': {
        const r = numero(valor(), nombre);
        if (r.error) return { error: r.error };
        o[{ '--tope': 'tope', '--tarifa-entrada': 'tarifaEntrada', '--tarifa-salida': 'tarifaSalida' }[nombre]] = r.n;
        break;
      }
      case '--salida': {
        const v = valor();
        if (!v) return { error: '--salida necesita una carpeta.' };
        o.salida = v;
        break;
      }
      default:
        return { error: `Opción desconocida: ${actual.slice(0, 30)}. Usa --ayuda.` };
    }
  }
  // Con --solo se corre solo ese perfil: los adversos hay que pedirlos. Sin --solo se corren siempre.
  if (o.adversos === null) o.adversos = o.solo === null;
  if (o.vacio === null) o.vacio = o.solo === null; // el caso "todo vacío" corre en la evaluación completa; con --solo hay que pedirlo
  return o;
}
