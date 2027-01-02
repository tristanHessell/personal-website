import { expect, test, type Page } from '@playwright/test'

/** What automated scanners can't see: focus, announcements and ways to operate things. */

test('the skip link is the first stop and moves focus past the header', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
})

test('changing page updates the title and moves focus to the new content', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('navigation').getByRole('link', { name: 'About' }).press('Enter')
  await expect(page).toHaveTitle('Tristan Hessell – About')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page.getByRole('link', { name: 'About', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('the projects page links to the contact details on the about page', async ({ page }) => {
  await page.goto('./projects')
  await page.getByRole('link', { name: 'send me a message' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'About me' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Get in touch' })).toBeVisible()
})

test('projects on other sites open in a new tab and say so', async ({ page }) => {
  await page.goto('./projects')
  for (const name of ['Star Trek Aliens', 'HessellMakes']) {
    const link = page.getByRole('link', { name: `${name} (opens in a new tab)` })
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link.locator('svg')).toBeVisible()
  }
  await expect(page.getByRole('link', { name: '13', exact: true })).not.toHaveAttribute('target')
})

test('the resume link comes before Art and opens in a new tab', async ({ page }) => {
  await page.goto('./')
  const links = page.getByRole('navigation').getByRole('link')
  await expect(links).toHaveText(['Home', 'About', /^Resume/, 'Thoughts', 'Art', 'Projects', 'Puzzles'])
  const resume = links.filter({ hasText: 'Resume' })
  await expect(resume).toHaveAccessibleName('Resume (opens in a new tab)')
  await expect(resume).toHaveAttribute('href', 'https://tristanhessell.github.io/resume/')
  await expect(resume).toHaveAttribute('target', '_blank')
})

test('showing the email address moves focus to it', async ({ page }) => {
  await page.goto('./about')
  await page.getByRole('button', { name: 'Show email address' }).press('Enter')
  await expect(page.locator('a[href^="mailto:"]')).toBeFocused()
})

test('going back to today keeps keyboard focus', async ({ page }) => {
  await page.goto('./art')
  await page.getByRole('button', { name: 'Previous day' }).press('Enter')
  const back = page.getByRole('button', { name: 'Back to today' })
  await back.press('Enter')
  await expect(page.getByRole('heading', { level: 2 })).toContainText('Today')
  await expect(back).toBeFocused()
})

test('the soundtrack button says what it does without a second, conflicting state', async ({ page }) => {
  await page.goto('./art')
  await page.getByRole('button', { name: 'Play soundtrack' }).click()
  const pause = page.getByRole('button', { name: 'Pause soundtrack' })
  await expect(pause).toBeVisible()
  await expect(pause).not.toHaveAttribute('aria-pressed')
})

test('the animations start paused when reduced motion is preferred', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./art')
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play 3D animation' })).toBeVisible()
})

test('the 3D animation is the same for everyone on a day, and can be paused', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date('2026-06-15T12:00:00'))
  const canvas = page.getByRole('img', { name: /^3D animation, / })
  const look = async () => ({
    name: await canvas.getAttribute('aria-label'),
    pixels: await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL()),
  })
  await page.goto('./art')
  const first = await look()
  await page.reload()
  expect(await look()).toEqual(first)

  await page.getByRole('button', { name: 'Previous day' }).click()
  await expect.poll(async () => (await look()).pixels).not.toBe(first.pixels)

  const paused = await look()
  await page.getByRole('button', { name: 'Play 3D animation' }).click()
  await expect.poll(async () => (await look()).pixels).not.toBe(paused.pixels)
  await page.getByRole('button', { name: 'Pause 3D animation' }).click()
  const stopped = await look()
  await page.waitForTimeout(200)
  expect(await look()).toEqual(stopped)
})

test('button text grows with the browser font size setting', async ({ page }) => {
  await page.goto('./art')
  const button = page.getByRole('button', { name: 'Next day' })
  const size = () => button.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const before = await size()
  // The site sizes text in rem, so this is what a larger default font does.
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
  expect(await size()).toBeCloseTo(before * 2)
})

test('every audio player has a name', async ({ page }) => {
  await page.goto('./projects/13')
  const players = page.locator('audio')
  await expect(players).not.toHaveCount(0)
  for (const player of await players.all()) await expect(player).toHaveAttribute('aria-label', /\S/)
})

test.describe('magnet tiles', () => {
  const tiles = (page: Page) => page.getByRole('group', { name: 'Board' }).getByRole('button')
  const moveButtons = (page: Page) =>
    page.getByRole('group', { name: 'Move selected tiles' }).getByRole('button')

  /** Selects the first tile, in Tab order, that can move, and returns a button that moves it. */
  async function selectMovableTile(page: Page) {
    for (const tile of await tiles(page).all()) {
      await tile.press('Space')
      const move = moveButtons(page).and(page.locator(':not([aria-disabled="true"])')).first()
      if (await move.count()) return { tile, name: (await move.getAttribute('aria-label'))! }
      await tile.press('Escape')
    }
    throw new Error('No tile can move')
  }

  test.beforeEach(async ({ page }) => {
    // A fixed day, so every run plays the same board.
    await page.clock.setFixedTime(new Date('2026-06-15T12:00:00'))
    await page.goto('./puzzles/magnet-tiles')
    await expect(tiles(page)).toHaveCount(16)
  })

  test('every tile has its own name, and Tab visits them in reading order', async ({ page }) => {
    const names = await tiles(page).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')!))
    expect(new Set(names).size).toBe(16)
    const cells = names.map((name) => {
      const [, row, column] = name.match(/row (\d+), column (\d+)/)!
      return Number(row) * 100 + Number(column)
    })
    expect(cells).toEqual(cells.toSorted((a, b) => a - b))
  })

  test('tiles can be moved with single clicks, without dragging', async ({ page }) => {
    const { name } = await selectMovableTile(page)
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByText('Moves: 1', { exact: true })).toBeVisible()
  })

  test('moves and blocked moves are announced', async ({ page }) => {
    const { tile, name } = await selectMovableTile(page)
    const dir = name.replace('Move ', '')
    const news = page.getByRole('status')
    await tile.press(`Arrow${dir[0].toUpperCase()}${dir.slice(1)}`)
    await expect(news.filter({ hasText: `Moved ${dir}. Moves: 1.` })).toHaveCount(1)

    const blocked = moveButtons(page).and(page.locator('[aria-disabled="true"]')).first()
    const blockedDir = (await blocked.getAttribute('aria-label'))!.replace('Move ', '')
    await tile.press(`Arrow${blockedDir[0].toUpperCase()}${blockedDir.slice(1)}`)
    await expect(news.filter({ hasText: `Can't move ${blockedDir}` })).toHaveCount(1)
    await expect(tile).toBeFocused()
  })

  test('undoing the last move keeps keyboard focus', async ({ page }) => {
    const { name } = await selectMovableTile(page)
    await page.getByRole('button', { name, exact: true }).click()
    const undo = page.getByRole('button', { name: 'Undo' })
    await undo.press('Enter')
    await expect(page.getByText('Moves: 0', { exact: true })).toBeVisible()
    await expect(undo).toBeFocused()
    await expect(undo).toBeDisabled()
    // A button with the disabled attribute reports focus but swallows key presses.
    await expect(undo).not.toHaveAttribute('disabled')
  })

  test('letter shortcuts only work while the board has focus', async ({ page }) => {
    const { name } = await selectMovableTile(page)
    const key = { up: 'w', down: 's', left: 'a', right: 'd' }[name.replace('Move ', '')]!
    await page.getByRole('link', { name: 'Home' }).press(key)
    await expect(page.getByText('Moves: 0', { exact: true })).toBeVisible()
    // Clicking a tile is enough to give the board focus, but would deselect it here.
    await tiles(page).last().focus()
    await page.keyboard.press(key)
    await expect(page.getByText('Moves: 1', { exact: true })).toBeVisible()
  })
})
