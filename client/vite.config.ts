import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.VITE_CLIENT_URL': JSON.stringify(process.env.VITE_CLIENT_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4182' : 'https://client.nathan1demers.workers.dev')),
    'import.meta.env.VITE_AGENT_URL': JSON.stringify(process.env.VITE_AGENT_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4183' : 'https://staff.nathan1demers.workers.dev')),
  },
  server: { host: '127.0.0.1', port: 4182, strictPort: true, proxy: { '/token': process.env.HELPBOX_BACKEND_URL || 'http://127.0.0.1:8787' } },
})
