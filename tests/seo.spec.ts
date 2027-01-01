import { expect, test } from '@playwright/test'
import { ROUTES } from '../src/routes.ts'

/** What crawlers, link previews and agents see: the HTML as served, with no scripts run. */

const SITE = 'https://tristanhessell.github.io'

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  for (const [path, { title, description }] of Object.entries(ROUTES)) {
    test(`${path} is served with its own content and metadata`, async ({ page }) => {
      const response = await page.goto(`.${path}`)
      expect(response?.status()).toBe(200)
      await expect(page).toHaveTitle(path === '/' ? 'Tristan Hessell' : `${title} – Tristan Hessell`)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(page.getByRole('main').getByRole('paragraph').first()).toBeVisible()
      await expect(page.getByRole('navigation').getByRole('link')).not.toHaveCount(0)

      const head = page.locator('head')
      await expect(head.locator('meta[name="description"]')).toHaveAttribute('content', description)
      await expect(head.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE + path)
      await expect(head.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE + path)
      await expect(head.locator('meta[property="og:description"]')).toHaveAttribute('content', description)
    })
  }

  test('a trailing slash serves the same page', async ({ page }) => {
    const response = await page.goto('./projects/')
    expect(response?.status()).toBe(200)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/projects`)
  })

  test('an unknown address returns a 404 that stays out of search results', async ({ page }) => {
    const response = await page.goto('./no-such-page')
    expect(response?.status()).toBe(404)
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  })

  test('daily pages do not present the build date as today', async ({ page }) => {
    for (const path of ['./art', './puzzles/magnet-tiles']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(/^Today's/)
      await expect(page.locator('input[type="date"]')).toHaveCount(0)
    }
  })
})

test('every page has a different description', () => {
  const descriptions = Object.values(ROUTES).map((r) => r.description)
  expect(new Set(descriptions).size).toBe(descriptions.length)
})

test('the home page describes its owner as structured data', async ({ page }) => {
  await page.goto('./')
  const json = await page.locator('script[type="application/ld+json"]').textContent()
  expect(JSON.parse(json!)).toMatchObject({ '@type': 'Person', name: 'Tristan Hessell', url: `${SITE}/` })
})

test('changing page replaces the metadata', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('navigation').getByRole('link', { name: 'About' }).click()
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/about`)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', ROUTES['/about'].description)
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0)
})

test('the sitemap lists every page', async ({ request }) => {
  const response = await request.get('./sitemap.xml')
  expect(response.status()).toBe(200)
  const urls = [...(await response.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])
  expect(urls).toEqual(Object.keys(ROUTES).map((path) => SITE + path))
})

test('robots.txt allows crawling and points to the sitemap', async ({ request }) => {
  const response = await request.get('./robots.txt')
  expect(response.status()).toBe(200)
  const text = await response.text()
  expect(text).toContain(`Sitemap: ${SITE}/sitemap.xml`)
  expect(text).not.toMatch(/^Disallow: \S/m)
})

test('addresses from before the move redirect to the same page', async ({ page }) => {
  for (const [path, { title }] of Object.entries(ROUTES)) {
    for (const old of new Set([`/personal-website${path}`, `/personal-website${path.replace(/\/?$/, '/')}`])) {
      const response = await page.goto(old)
      expect(response?.status()).toBe(200)
      await page.waitForURL((url) => url.pathname === path)
      await expect(page).toHaveTitle(path === '/' ? 'Tristan Hessell' : `${title} – Tristan Hessell`)
    }
  }
})
