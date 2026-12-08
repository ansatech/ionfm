import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: '127.0.0.1',
    strictPort: true,
    // Served publicly through nginx at https://ionfm.ansatech.uk (dev mode with live reload)
    allowedHosts: ['ionfm.ansatech.uk', 'localhost', '127.0.0.1'],
    hmr: {
      host: 'ionfm.ansatech.uk',
      protocol: 'wss',
      clientPort: 443,
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
});
