import { expect, test, type Page } from '@playwright/test'

/** Where the header icon's eyes are looking, relative to straight ahead. */
const gaze = (page: Page) =>
  page.locator('.site-icon .face-eyes').evaluate((el) => {
    const { e: x, f: y } = new DOMMatrix(getComputedStyle(el).transform)
    return { x, y }
  })

/** Counts blinks from now on. */
const countBlinks = (page: Page) =>
  page.addInitScript(() => {
    const animate = Element.prototype.animate
    Object.assign(window, { blinks: 0 })
    Element.prototype.animate = function (...args) {
      if (this.matches('.site-icon circle:first-child')) (window as unknown as { blinks: number }).blinks++
      return animate.apply(this, args)
    }
  })
const blinks = (page: Page) => page.evaluate(() => (window as unknown as { blinks: number }).blinks)

test('the eyes follow the pointer', async ({ page }) => {
  await page.goto('./')
  const box = (await page.locator('.site-icon').boundingBox())!
  await page.mouse.move(box.x + 600, box.y + box.height / 2)
  await expect.poll(async () => (await gaze(page)).x).toBeGreaterThan(1)
  await page.mouse.move(box.x + box.width / 2, box.y + 500)
  await expect.poll(async () => (await gaze(page)).y).toBeGreaterThan(1)
  await expect.poll(async () => Math.abs((await gaze(page)).x)).toBeLessThan(0.1)
})

test('blinks on arrival, then only while the pointer is in use', async ({ page }) => {
  await countBlinks(page)
  await page.clock.install()
  await page.goto('./')
  await page.clock.runFor(1000)
  expect(await blinks(page)).toBe(1)
  await page.clock.runFor(30_000)
  expect(await blinks(page)).toBe(1)
  await page.mouse.move(300, 300)
  await page.clock.runFor(100)
  expect(await blinks(page)).toBe(2)
})

test('keeps still when reduced motion is preferred', async ({ page }) => {
  await countBlinks(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.goto('./')
  await page.clock.runFor(1000)
  await page.mouse.move(600, 400)
  await page.clock.runFor(10_000)
  await page.mouse.move(700, 500)
  await page.clock.runFor(100)
  expect(await gaze(page)).toEqual({ x: 0, y: 0 })
  expect(await blinks(page)).toBe(0)
})
