// `npm run dev`: abre el backend (127.0.0.1:8787) y la web (Vite) a la vez, sin librerías nuevas.
// Si uno se cae, cierra el otro. Ctrl+C cierra los dos.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const vite = join(dirname(require.resolve('vite/package.json')), 'bin', 'vite.js');

const procesos = [
  // El backend lee `.env` si existe (opción propia de Node, sin librerías). La web NO: ninguna clave llega al navegador.
  { nombre: 'api', args: ['--env-file-if-exists=' + join(raiz, '.env'), join(raiz, 'backend', 'server.js')] },
  { nombre: 'web', args: [vite] },
];

let cerrando = false;
const hijos = procesos.map(({ nombre, args }) => {
  const hijo = spawn(process.execPath, args, { cwd: raiz, stdio: ['ignore', 'pipe', 'pipe'], env: process.env });
  const prefijo = (flujo, destino) =>
    flujo.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => destino.write(`[${nombre}] ${l}\n`)));
  prefijo(hijo.stdout, process.stdout);
  prefijo(hijo.stderr, process.stderr);
  hijo.on('exit', (codigo, senal) => {
    if (!cerrando) {
      console.error(`[dev] ${nombre} terminó (${senal ?? codigo}). Cerrando todo.`);
      cerrar(codigo || 1);
    }
  });
  return hijo;
});

function cerrar(codigo = 0) {
  if (cerrando) return;
  cerrando = true;
  hijos.forEach((h) => h.kill('SIGTERM'));
  setTimeout(() => process.exit(codigo), 300).unref();
}
process.on('SIGINT', () => cerrar(0));
process.on('SIGTERM', () => cerrar(0));
