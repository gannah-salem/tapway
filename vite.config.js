import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The React client lives in ./client. During development /api is proxied to the
// Express server (npm run dev:api, port 3001).
export default defineConfig({
  root: 'client',
  base: './',
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3001' } },
  build: { outDir: 'dist', emptyOutDir: true }
});
