// Bloquea que las herramientas de edición cambien los datos del reto o archivos .env.
let entrada = '';
process.stdin.on('data', (d) => (entrada += d));
process.stdin.on('end', () => {
  let ruta;
  try {
    ruta = JSON.parse(entrada).tool_input?.file_path ?? '';
  } catch {
    console.error('Bloqueado: no se pudo leer la solicitud.');
    process.exit(2);
  }
  const r = ruta.replaceAll('\\', '/');
  const nombre = r.split('/').pop();
  const esEnv = nombre === '.env' || (nombre.startsWith('.env.') && nombre !== '.env.example');
  const esDato = /(^|\/)data\/[^/]+\.csv$/i.test(r);
  if (esEnv || esDato) {
    console.error(`Bloqueado: ${nombre} está protegido (secretos o datos del reto).`);
    process.exit(2);
  }
  process.exit(0);
});
