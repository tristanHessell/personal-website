import { expect, test, type Page } from '@playwright/test'

/** Uses the theme switch and returns the page background on each frame after it. */
function switchAndSample(page: Page) {
  return page.evaluate(async () => {
    document.querySelector<HTMLElement>('.theme-toggle')!.click()
    const seen = new Set<string>()
    const start = performance.now()
    while (performance.now() - start < 1000) {
      await new Promise(requestAnimationFrame)
      seen.add(getComputedStyle(document.body).backgroundColor)
    }
    return [...seen]
  })
}

const LIGHT = 'rgb(246, 248, 252)'
const DARK = 'rgb(14, 21, 38)'

test('the theme switch fades between the themes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  const seen = await switchAndSample(page)
  expect(seen.at(-1)).toBe(DARK)
  expect(seen.filter((c) => c !== LIGHT && c !== DARK).length).toBeGreaterThan(0)
})

test('the colours wait briefly before fading, but the switch moves at once', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  const delays = await page.evaluate(async () => {
    document.querySelector<HTMLElement>('.theme-toggle')!.click()
    while (document.documentElement.dataset.theme !== 'dark') {
      await new Promise(requestAnimationFrame)
    }
    const delayOf = (property: string) =>
      document
        .getAnimations()
        .find((a) => a instanceof CSSTransition && a.transitionProperty === property)
        ?.effect?.getTiming().delay
    return { colours: delayOf('--bg'), thumb: delayOf('transform') }
  })
  expect(delays).toEqual({ colours: 150, thumb: 0 })
})

test('the theme switch does not fade with reduced motion', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('./')
  const seen = await switchAndSample(page)
  expect(seen.at(-1)).toBe(DARK)
  expect(seen.filter((c) => c !== LIGHT && c !== DARK)).toEqual([])
})

for (const path of ['./', './art']) {
  test(`the theme switch on ${path} can be used again mid-fade`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto(path)
    const html = page.locator('html')
    const box = (await page.getByRole('switch', { name: 'Dark theme' }).boundingBox())!
    const click = () => page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)

    await click()
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
    await click()
    await expect(html).toHaveAttribute('data-theme', 'light')
    expect(errors).toEqual([])
  })
}

test('the theme switch works from the keyboard and reports its state', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  const toggle = page.getByRole('switch', { name: 'Dark theme' })
  await expect(toggle).not.toBeChecked()
  await toggle.focus()
  await page.keyboard.press('Space')
  await expect(toggle).toBeChecked()
  await expect(toggle).toBeFocused()
})
