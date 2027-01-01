import { renderToString } from 'react-dom/server'
import App from './App'
import { headHtml, pageTitle, pageUrl } from './head'
import { ROUTES } from './routes'

const NOT_FOUND = '/404'

function renderPage(template: string, path: string): string {
  return template
    .replace('<!--head-->', () => `<title>${pageTitle(path)}</title>\n    ${headHtml(path)}`)
    .replace('<!--app-->', () => renderToString(<App initialPath={path} />))
}

/** Every file the build adds, as [path inside dist, contents]. Runs in Node. */
export function prerender(template: string): [string, string][] {
  const files: [string, string][] = [['404.html', renderPage(template, NOT_FOUND)]]
  for (const path of Object.keys(ROUTES)) {
    const html = renderPage(template, path)
    // GitHub Pages serves about.html at /about and about/index.html at /about/.
    // With only one of them, the other address redirects or returns a 404.
    files.push([`${path.slice(1)}/index.html`.replace(/^\//, ''), html])
    if (path !== '/') files.push([`${path.slice(1)}.html`, html])
  }
  const urls = Object.keys(ROUTES).map((path) => `  <url><loc>${pageUrl(path)}</loc></url>`)
  files.push([
    'sitemap.xml',
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls,
      '</urlset>',
      '',
    ].join('\n'),
  ])
  return files
}
