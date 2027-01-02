import { expect, test } from '@playwright/test'
import { parseThoughts } from '../plugins/thoughts.ts'
import { AREAS } from '../src/thoughts.ts'

test('the thoughts page links to every area', async ({ page }) => {
  await page.goto('./thoughts')
  const links = page.getByRole('main').getByRole('heading', { level: 2 }).getByRole('link')
  await expect(links).toHaveText(AREAS.map((a) => a.title))
  await links.first().click()
  await expect(page.getByRole('heading', { level: 1, name: AREAS[0].title })).toBeVisible()
})

test('an area file is split into current and outdated thoughts, in order', () => {
  const thoughts = parseThoughts(`
## 2027-01-31: New \`idea\`

Because.

### More

Detail.

## ~~2026-02-01: Old idea~~

I changed my mind.
`)
  expect(thoughts).toEqual([
    {
      date: '2027-01-31',
      titleHtml: 'New <code>idea</code>',
      outdated: false,
      html: '<p>Because.</p>\n<h3>More</h3>\n<p>Detail.</p>',
    },
    { date: '2026-02-01', titleHtml: 'Old idea', outdated: true, html: '<p>I changed my mind.</p>' },
  ])
  expect(parseThoughts('')).toEqual([])
})

test('mistakes in an area file stop the build', () => {
  expect(() => parseThoughts('## No date\n\nText')).toThrow('YYYY-MM-DD')
  expect(() => parseThoughts('## 2027-02-31: No such day\n\nText')).toThrow('YYYY-MM-DD')
  expect(() => parseThoughts('## ~~2027-01-31: Half struck\n\nText')).toThrow('YYYY-MM-DD')
  expect(() => parseThoughts('## 2027-01-31: No description')).toThrow('no description')
  expect(() => parseThoughts('Stray text')).toThrow('before the first thought')
})
