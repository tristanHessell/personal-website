import { renderToString } from 'react-dom/server'
import App from './App'
import { headHtml, pageTitle, pageUrl } from './head'
import { ROUTES } from './routes'

const NOT_FOUND = '/404'

/** Where the site was before it moved to the root of the domain. */
const OLD_BASE = 'personal-website'

function renderPage(template: string, path: string): string {
  return template
    .replace('<!--head-->', () => `<title>${pageTitle(path)}</title>\n    ${headHtml(path)}`)
    .replace('<!--app-->', () => renderToString(<App initialPath={path} />))
}

/** GitHub Pages can't send a real redirect; search engines treat an instant refresh as one. */
function redirectPage(path: string): string {
  const url = pageUrl(path)
  return `<!doctype html>
<html lang="en-AU">
  <head>
    <meta charset="UTF-8" />
    <title>${pageTitle(path)}</title>
    <meta http-equiv="refresh" content="0; url=${path}" />
    <link rel="canonical" href="${url}" />
  </head>
  <body>
    <p>This page has moved to <a href="${path}">${url}</a>.</p>
  </body>
</html>
`
}

/**
 * GitHub Pages serves about.html at /about and about/index.html at /about/.
 * With only one of them, the other address redirects or returns a 404.
 */
function pageFiles(path: string, html: string): [string, string][] {
  const name = path.slice(1)
  return name ? [[`${name}.html`, html], [`${name}/index.html`, html]] : [['index.html', html]]
}

/** Every file the build adds, as [path inside dist, contents]. Runs in Node. */
export function prerender(template: string): [string, string][] {
  const files: [string, string][] = [['404.html', renderPage(template, NOT_FOUND)]]
  for (const path of Object.keys(ROUTES)) {
    files.push(...pageFiles(path, renderPage(template, path)))
    files.push(...pageFiles(`/${OLD_BASE}${path === '/' ? '' : path}`, redirectPage(path)))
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
