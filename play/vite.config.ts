import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  publicDir: 'pwa',
  server: {
    host: '127.0.0.1',
    port: 5173,
    allowedHosts: true,
    proxy: { '/api': 'http://127.0.0.1:8787' },
    headers: {
      'Content-Security-Policy': "frame-ancestors 'self' https://web.telegram.org https://telegram.org https://*.telegram.org",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    allowedHosts: true,
    proxy: { '/api': 'http://127.0.0.1:8787' },
    headers: {
      'Content-Security-Policy': "frame-ancestors 'self' https://web.telegram.org https://telegram.org https://*.telegram.org",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    },
  },
})
