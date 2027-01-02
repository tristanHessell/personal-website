import { expect, test } from '@playwright/test'
import { THOUGHTS } from '../src/thoughts.ts'

test('the thoughts page lists every thought, newest first', async ({ page }) => {
  await page.goto('./thoughts')
  await expect(page.getByRole('heading', { level: 1, name: 'Thoughts' })).toBeVisible()
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 2 }).getByRole('link')).toHaveCount(THOUGHTS.length)
  const dates = await main.locator('time').evaluateAll((els) => els.map((el) => el.getAttribute('datetime')))
  expect(dates).toEqual(THOUGHTS.map((t) => t.date).toSorted().toReversed())
  await expect(main.getByText('Nothing here yet.')).toHaveCount(THOUGHTS.length ? 0 : 1)
})
