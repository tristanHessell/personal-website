import { expect, test, type Page } from '@playwright/test'

const PHONE = { width: 390, height: 844 }
const menu = (page: Page) => page.getByRole('button', { name: 'Menu' })
const links = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('link')

test('wider screens show the links without a menu button', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto('./')
  await expect(links(page)).toHaveCount(7)
  await expect(menu(page)).toBeHidden()
})

test.describe('on a phone', () => {
  test.use({ viewport: PHONE })

  test('the menu button shows and hides the links', async ({ page }) => {
    await page.goto('./')
    await expect(menu(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(links(page)).toHaveCount(0)
    await menu(page).click()
    await expect(menu(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(links(page)).toHaveCount(7)
    await menu(page).click()
    await expect(links(page)).toHaveCount(0)
  })

  test('the closed header is a single row, even on a narrow phone', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('./')
    const name = (await page.locator('.site-name').boundingBox())!
    const button = (await menu(page).boundingBox())!
    const toggle = (await page.getByRole('switch', { name: 'Dark theme' }).boundingBox())!
    for (const box of [button, toggle]) expect(box.y).toBeLessThan(name.y + name.height)
  })

  test('choosing a page closes the menu and moves focus to the page', async ({ page }) => {
    await page.goto('./')
    await menu(page).click()
    await links(page).filter({ hasText: 'About' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'About me' })).toBeVisible()
    await expect(links(page)).toHaveCount(0)
    await expect(page.getByRole('main')).toBeFocused()
  })

  test('going back closes the menu', async ({ page }) => {
    await page.goto('./')
    await menu(page).click()
    await links(page).filter({ hasText: 'About' }).click()
    await menu(page).click()
    await page.goBack()
    await expect(page.getByRole('heading', { level: 1, name: 'Tristan Hessell' })).toBeVisible()
    await expect(links(page)).toHaveCount(0)
  })

  test('Escape, or choosing the current page, closes the menu and keeps focus', async ({ page }) => {
    await page.goto('./')
    await menu(page).press('Enter')
    await page.keyboard.press('Tab')
    await expect(links(page).first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(links(page)).toHaveCount(0)
    await expect(menu(page)).toBeFocused()

    await menu(page).press('Enter')
    await links(page).filter({ hasText: 'Home' }).press('Enter')
    await expect(links(page)).toHaveCount(0)
    await expect(menu(page)).toBeFocused()
  })

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('the links are always shown', async ({ page }) => {
      await page.goto('./')
      await expect(links(page)).toHaveCount(7)
      await expect(menu(page)).toBeHidden()
    })
  })
})
