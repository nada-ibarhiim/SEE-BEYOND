import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base:
    process.env.VITE_BASE_PATH ||
    (process.env.GITHUB_PAGES === 'true' ? '/SEE-BEYOND/' : '/'),
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
})
