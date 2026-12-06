import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { saveOneCheckIn } from './helpers.ts'

test('exports and deletes check-ins from the About page', async ({ page }) => {
  await saveOneCheckIn(page)
  await page.getByRole('navigation', { name: 'Main views' }).getByRole('button', { name: 'About' }).click()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export my check-ins' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.json$/)
  const file = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(file.formatVersion).toBe(1)
  expect(file.checkIns).toHaveLength(1)

  const deleteButton = page.getByRole('button', { name: 'Delete all my check-ins' })
  const dialog = page.getByRole('dialog', { name: 'Delete all check-ins?' })

  await deleteButton.click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(deleteButton).toBeEnabled()

  await deleteButton.click()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(deleteButton).toBeEnabled()

  await deleteButton.click()
  await dialog.getByRole('button', { name: 'Delete all', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('status').filter({ hasText: 'All check-ins in this browser were deleted.' })).toBeVisible()
  await expect(deleteButton).toBeDisabled()
})
