import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Not 'assets': that would clash with the /assets page, as nginx serves the folder instead of the app.
  build: { assetsDir: 'static' },
  server: {
    // In dev, forward API calls to the local NestJS backend (nginx does this in production).
    proxy: {
      '/api': { target: `http://127.0.0.1:${process.env.API_PORT ?? 3001}`, changeOrigin: true },
    },
  },
})
