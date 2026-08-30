import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GreenPM frontend build config. Dev server proxies /api to the
// Express backend so the browser never needs CORS gymnastics locally.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
});
