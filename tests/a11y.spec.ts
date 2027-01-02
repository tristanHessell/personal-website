import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { ROUTES } from '../src/routes.ts'

/** Every rule axe has for WCAG 2.2 A, AA and AAA, plus its best practices. */
const TAGS = [
  'wcag2a', 'wcag2aa', 'wcag2aaa',
  'wcag21a', 'wcag21aa',
  'wcag22aa',
  'best-practice',
]

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  // Trimmed, so a failure names the rule and the elements rather than axe's full output.
  const summary = violations.map((v) => ({
    rule: v.id,
    help: v.helpUrl,
    elements: v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary}`),
  }))
  expect(summary).toEqual([])
}

const PAGES = [...Object.keys(ROUTES), '/no-such-page']

for (const path of PAGES) {
  test.describe(path, () => {
    for (const colorScheme of ['light', 'dark'] as const) {
      test(`has no axe violations in the ${colorScheme} theme`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await page.goto(`.${path}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expectNoViolations(page)
      })
    }

    // WCAG 1.4.10: 320 CSS px is a 1280px window zoomed to 400%.
    test('fits a 320px wide screen without sideways scrolling', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 })
      await page.goto(`.${path}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBe(0)
      await expectNoViolations(page)
    })
  })
}

test('has no axe violations with the phone menu open', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Menu' }).click()
  await expectNoViolations(page)
})

test('has no axe violations once content is revealed or changed', async ({ page }) => {
  await page.goto('./about')
  await page.getByRole('button', { name: 'Show email address' }).click()
  await expectNoViolations(page)

  await page.goto('./art')
  await page.getByRole('button', { name: 'Previous day' }).click()
  await page.getByRole('button', { name: 'Play soundtrack' }).click()
  await expect(page.getByRole('button', { name: 'Pause soundtrack' })).toBeVisible()
  await expectNoViolations(page)

  await page.goto('./puzzles/magnet-tiles')
  await page.getByRole('button', { name: /tile/ }).first().click()
  await expectNoViolations(page)
})
