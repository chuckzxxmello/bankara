import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Legacy Drogon remains available only in --mode legacy (port 5150).
export default defineConfig(({ mode }) => {
  const proxy = { '/api': { target: mode === 'legacy' ? 'http://127.0.0.1:5150' : 'http://127.0.0.1:5151', changeOrigin: true } };
  return {
    plugins: [react()],
    server: { host: '127.0.0.1', port: 3000, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy },
  };
});
