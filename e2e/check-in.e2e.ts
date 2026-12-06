import { expect, test } from '@playwright/test'
import { saveOneCheckIn } from './helpers.ts'

test('saves a check-in from zone to word', async ({ page }) => {
  await saveOneCheckIn(page)
})

test('keeps the chosen zone visible below the header on the word step', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /^Nặng lòng/ }).click()
  const chip = page.locator('.zone-chip')
  await expect(chip).toHaveText('Nặng lòng · Khó chịu, ít năng lượng')
  await page.locator('.term').last().scrollIntoViewIfNeeded()
  await expect(chip).toBeInViewport()
  const headerBottom = await page.locator('.site-header').evaluate((el) => el.getBoundingClientRect().bottom)
  const chipTop = await chip.evaluate((el) => el.getBoundingClientRect().top)
  expect(chipTop).toBeGreaterThanOrEqual(headerBottom)
})
