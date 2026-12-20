import { copyFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Client-side routes other than the home page; keep in sync with src/App.tsx. */
const ROUTES = ['about', 'art']

// https://vite.dev/config/
export default defineConfig({
  base: '/personal-website/',
  plugins: [
    react(),
    {
      // Give each route its own index.html so GitHub Pages serves it with a
      // 200 status (good for search engines and link previews), and reuse the
      // app shell as 404.html so unknown paths still show the app's 404 page.
      name: 'spa-404-fallback',
      apply: 'build',
      async closeBundle() {
        const out = resolve(import.meta.dirname, 'dist')
        const shell = resolve(out, 'index.html')
        await copyFile(shell, resolve(out, '404.html'))
        for (const route of ROUTES) {
          await mkdir(resolve(out, route), { recursive: true })
          await copyFile(shell, resolve(out, route, 'index.html'))
        }
      },
    },
  ],
})
