import { expect, type Page } from '@playwright/test'

export async function saveOneCheckIn(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'How are you feeling?' })).toBeVisible()
  await page.getByRole('button', { name: /^Calm/ }).click()
  const words = page.locator('.term')
  await expect(words.first()).toBeVisible()
  await words.first().click()
  await page.getByRole('button', { name: 'Save check-in' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check-in saved' })).toBeVisible()
}
