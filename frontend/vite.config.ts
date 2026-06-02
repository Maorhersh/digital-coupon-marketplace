import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// During local `vite dev`, proxy /api to the backend so the frontend can call
// same-origin paths (mirrors the nginx setup used in the Docker build).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
});
