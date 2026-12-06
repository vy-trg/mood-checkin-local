import { test } from '@playwright/test'
import { saveOneCheckIn } from './helpers.ts'

test('saves a check-in from zone to word', async ({ page }) => {
  await saveOneCheckIn(page)
})
