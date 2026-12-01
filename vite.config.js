import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const puertoApi = Number(process.env.PUERTO) || 8787;

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    // En GitHub Codespaces la vista previa llega con un dominio *.app.github.dev
    allowedHosts: process.env.CODESPACES === 'true' ? ['.app.github.dev'] : [],
    // changeOrigin: el backend solo acepta Host local (protección contra DNS rebinding)
    proxy: { '/api': { target: `http://127.0.0.1:${puertoApi}`, changeOrigin: true } },
  },
});
