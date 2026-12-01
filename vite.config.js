import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    // En GitHub Codespaces la vista previa llega con un dominio *.app.github.dev
    allowedHosts: process.env.CODESPACES === 'true' ? ['.app.github.dev'] : [],
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
});
