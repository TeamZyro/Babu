import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' keeps asset links relative, so the same build works on
// GitHub Pages (/Babu/), AoiNetwork (/username/appname) and any root domain.
export default defineConfig({
  plugins: [react()],
  base: './',
  preview: {
    host: '0.0.0.0',
    port: Number(process.env.PORT) || 4173,
    allowedHosts: true,
  },
})
