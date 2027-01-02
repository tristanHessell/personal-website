import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import react from '@vitejs/plugin-react'
import { Marked } from 'marked'
import { build, defineConfig, type Plugin } from 'vite'

const base = '/'
const dist = resolve(import.meta.dirname, 'dist')

const marked = new Marked({
  renderer: {
    // Wide code scrolls sideways, so the keyboard has to be able to reach it.
    code({ text, escaped }) {
      const code = escaped ? text : text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
      return `<pre tabindex="0"><code>${code}\n</code></pre>\n`
    },
  },
})

/** Makes a .md import its HTML, so browsers don't have to download a Markdown parser. */
function markdown(): Plugin {
  return {
    name: 'markdown',
    async transform(source, id) {
      if (!id.endsWith('.md')) return
      const html = await marked.parse(source)
      return { code: `export default ${JSON.stringify(html)}`, map: null, moduleType: 'js' }
    },
  }
}

/** Writes each page as static HTML, so it can be read without running JavaScript. */
function prerender(): Plugin {
  return {
    name: 'prerender',
    apply: 'build',
    async closeBundle() {
      // A server build, not a dev server, so images get the same URLs as in the browser build.
      const outDir = resolve(import.meta.dirname, 'node_modules/.prerender')
      await build({
        configFile: false,
        root: import.meta.dirname,
        base,
        logLevel: 'warn',
        plugins: [react(), markdown()],
        build: { ssr: 'src/prerender.tsx', outDir, emptyOutDir: true, copyPublicDir: false },
      })
      const { prerender } = (await import(pathToFileURL(resolve(outDir, 'prerender.js')).href)) as {
        prerender: (template: string) => [string, string][]
      }
      const template = await readFile(resolve(dist, 'index.html'), 'utf8')
      for (const [name, contents] of prerender(template)) {
        const file = resolve(dist, name)
        await mkdir(dirname(file), { recursive: true })
        await writeFile(file, contents)
      }
    },
  }
}

/** Makes `vite preview` answer unknown paths as GitHub Pages does: 404.html, status 404. */
function preview404(): Plugin {
  return {
    name: 'preview-404',
    configurePreviewServer(server) {
      return () => {
        server.middlewares.use(async (req, res, next) => {
          // Vite has already rewritten the address of a page that exists to its .html file.
          if (new URL(req.url ?? '/', 'http://localhost').pathname.endsWith('.html')) return next()
          res.statusCode = 404
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(await readFile(resolve(dist, '404.html')))
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ isPreview }) => ({
  base,
  // Without this, preview would answer every missing page with the home page.
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [react(), markdown(), prerender(), preview404()],
}))
