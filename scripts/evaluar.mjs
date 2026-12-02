// `npm run eval`: evalúa los 10 perfiles y los casos adversos con el MISMO backend de la app (crearApi + crearModelo).
// Ejecútalo tú en tu Terminal. Con modelo real hace llamadas FACTURABLES a Bedrock (se detiene si el costo estimado pasa el tope).
// No lee `.env` por sí solo: usa las variables del entorno (o `node --env-file=.env scripts/evaluar.mjs`). No guarda claves.
import { cargarCatalogo } from '../backend/dominio/catalogo.js';
import { cargarPerfilesEjemplo } from '../backend/dominio/perfiles.js';
import { leerConfiguracion } from '../backend/modelo/bedrock.js';
import { crearModelo } from '../backend/modelo/index.js';
import { AYUDA, leerArgumentos } from './eval/argumentos.js';
import { leerFilasPerfiles } from './eval/casos.js';
import { ejecutarEvaluacion } from './eval/ejecutar.js';
import { escribirSalidas, resumenConsola } from './eval/informe.js';

const opciones = leerArgumentos(process.argv.slice(2), process.env);
if (opciones.error) {
  console.error(`${opciones.error}\n\n${AYUDA}`);
  process.exit(1);
}
if (opciones.ayuda) {
  console.log(AYUDA);
  process.exit(0);
}

const catalogo = cargarCatalogo();
const ejemplos = cargarPerfilesEjemplo(catalogo);
const filas = leerFilasPerfiles();

if (!opciones.simulado) {
  try {
    const { region, modelId } = leerConfiguracion(process.env); // no llama a AWS; solo comprueba que estén definidas
    opciones.region = region;
    opciones.modeloId = modelId;
  } catch (e) {
    console.error(`${e.message}\nPara probar la herramienta sin IA: npm run eval -- --simulado --solo P03`);
    process.exit(1);
  }
  console.log(`MODO REAL: llamará a Amazon Bedrock (${opciones.region}, ${opciones.modeloId}). Tope de costo estimado: US$ ${opciones.tope}. Tarifa ${opciones.tarifaEntrada}/${opciones.tarifaSalida} por millón de tokens, NO confirmada para us-east-1.`);
} else {
  console.log('MODO SIMULADO (sin IA): esto NO es una prueba de IA real.');
}

const modo = opciones.simulado ? 'simulado' : 'bedrock';
const resultado = await ejecutarEvaluacion({
  catalogo,
  ejemplos,
  filas,
  fabricaModelo: (log) => crearModelo({ modo, catalogo, env: process.env, log }),
  opciones,
});

const carpeta = escribirSalidas(resultado, opciones.salida);
console.log(`\n${resumenConsola(resultado)}`);
console.log(`\nResultados guardados en ${carpeta}/ (lee lectura.md).`);

const fallan = [...resultado.perfiles.flatMap((p) => p.checks), ...(resultado.vacio?.checks ?? []), ...(resultado.soloTexto?.checks ?? []), ...resultado.adversos.flatMap((a) => a.checks), ...(resultado.genero?.checks ?? [])].some((c) => !c.ok);
process.exit(resultado.detenida ? 2 : fallan ? 1 : 0);
