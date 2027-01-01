import { GITHUB_URL, LINKEDIN_URL } from './contact'
import { isPath, ROUTES } from './routes'

const NAME = 'Tristan Hessell'
const JOB_TITLE = 'Software developer'
const SITE_URL = `https://tristanhessell.github.io${import.meta.env.BASE_URL.replace(/\/$/, '')}`

export const pageUrl = (path: string) => SITE_URL + path

export function pageTitle(path: string): string {
  if (path === '/') return `${NAME} – ${JOB_TITLE}`
  return `${isPath(path) ? ROUTES[path].title : 'Page not found'} – ${NAME}`
}

const PERSON = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: NAME,
  url: pageUrl('/'),
  jobTitle: JOB_TITLE,
  sameAs: [GITHUB_URL, LINKEDIN_URL],
}

const escape = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/** The tags, other than the title, that describe a page to search engines and link previews. */
export function headHtml(path: string): string {
  if (!isPath(path)) return '<meta data-page name="robots" content="noindex" />'
  const title = escape(pageTitle(path))
  const description = escape(ROUTES[path].description)
  const url = pageUrl(path)
  const tags = [
    `<meta data-page name="description" content="${description}" />`,
    `<link data-page rel="canonical" href="${url}" />`,
    `<meta data-page property="og:type" content="website" />`,
    `<meta data-page property="og:site_name" content="${NAME}" />`,
    `<meta data-page property="og:locale" content="en_AU" />`,
    `<meta data-page property="og:title" content="${title}" />`,
    `<meta data-page property="og:description" content="${description}" />`,
    `<meta data-page property="og:url" content="${url}" />`,
    `<meta data-page property="og:image" content="${pageUrl('/preview.png')}" />`,
    `<meta data-page property="og:image:width" content="1200" />`,
    `<meta data-page property="og:image:height" content="630" />`,
    `<meta data-page property="og:image:alt" content="${NAME}, ${JOB_TITLE.toLowerCase()}" />`,
    `<meta data-page name="twitter:card" content="summary_large_image" />`,
  ]
  if (path === '/') {
    const json = JSON.stringify(PERSON).replaceAll('<', '\\u003c')
    tags.push(`<script data-page type="application/ld+json">${json}</script>`)
  }
  return tags.join('\n    ')
}

/** Keeps the head in step with client-side navigation; browsers share the canonical URL. */
export function updateHead(path: string) {
  document.title = pageTitle(path)
  document.head.querySelectorAll('[data-page]').forEach((el) => el.remove())
  document.head.insertAdjacentHTML('beforeend', headHtml(path))
}
