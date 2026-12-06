import { expect, test } from '@playwright/test'

// README screenshots. Run on demand only: SCREENSHOTS=1 npx playwright test screenshots
test.skip(!process.env.SCREENSHOTS, 'Set SCREENSHOTS=1 to update docs/screenshots')
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })

const dir = 'docs/screenshots'

test('README screenshots (Demo Mode only)', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'English' }).click()
  // Demo Mode keeps sample check-ins in memory, so no personal data appears.
  await page.getByRole('button', { name: 'Try demo' }).click()
  await expect(page.getByRole('button', { name: 'Exit demo' })).toBeVisible()

  await expect(page.getByRole('heading', { level: 1, name: 'How are you feeling?' })).toBeVisible()
  await page.screenshot({ animations: 'disabled', path: `${dir}/zone-grid.png` })

  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'This week' }).click()
  await expect(page.getByRole('heading', { name: 'Your week in check-ins' })).toBeVisible()
  await page.screenshot({ animations: 'disabled', path: `${dir}/weekly.png` })

  await nav.getByRole('button', { name: 'Check-in' }).click()
  await page.getByRole('button', { name: 'Tiếng Việt' }).click()
  await page.getByRole('button', { name: /^Nặng lòng/ }).click()
  const word = page.getByRole('button', { name: /^Tủi thân/ })
  await expect(word).toBeVisible()
  // Taller viewport for this shot only, so the zone heading and the word fit together.
  await page.setViewportSize({ width: 390, height: 1400 })
  await page.evaluate('window.scrollTo(0, 0)')
  await page.mouse.move(0, 0)
  await page.screenshot({ animations: 'disabled', path: `${dir}/word-picker.png` })
})
