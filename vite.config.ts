import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/personal-website/',
  plugins: [
    react(),
    {
      // GitHub Pages serves 404.html for unknown paths; reusing the app
      // shell lets client-side routes (e.g. /about) load on refresh.
      name: 'spa-404-fallback',
      apply: 'build',
      async closeBundle() {
        const out = resolve(import.meta.dirname, 'dist')
        await copyFile(resolve(out, 'index.html'), resolve(out, '404.html'))
      },
    },
  ],
})
