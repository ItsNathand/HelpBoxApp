import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  publicDir: false,
  server: { proxy: { '/token': process.env.HELPBOX_BACKEND_URL || 'http://127.0.0.1:8787' } },
})
