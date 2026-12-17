import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Polling keeps file watching reliable on WSL and network drives
    watch: { usePolling: true },
  },
  css: { devSourcemap: true },
})
