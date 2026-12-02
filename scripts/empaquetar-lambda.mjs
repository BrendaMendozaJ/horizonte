// Arma el paquete de la Lambda en .despliegue/lambda/ (no se sube al repo): backend/, los 3 CSV que lee y solo las
// dependencias de producción, instaladas desde package-lock.json. Nada de .env, claves ni carpetas de datos de fuentes.
// Uso: node scripts/empaquetar-lambda.mjs   (después, comprimir la carpeta en un .zip)
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, '.despliegue', 'lambda');

rmSync(destino, { recursive: true, force: true });
mkdirSync(join(destino, 'data'), { recursive: true });
cpSync(join(raiz, 'backend'), join(destino, 'backend'), { recursive: true });
for (const f of ['carreras.csv', 'perfiles.csv', 'universidades.csv']) cpSync(join(raiz, 'data', f), join(destino, 'data', f));

const pkg = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
delete pkg.devDependencies;
delete pkg.scripts;
writeFileSync(join(destino, 'package.json'), JSON.stringify(pkg, null, 2));
cpSync(join(raiz, 'package-lock.json'), join(destino, 'package-lock.json'));
execSync('npm ci --omit=dev --ignore-scripts --no-audit --no-fund', { cwd: destino, stdio: 'inherit' });
console.log(`Paquete listo en ${destino}`);
