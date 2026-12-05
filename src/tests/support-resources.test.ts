import { describe, expect, it } from 'vitest'
import { AUSTRALIAN_SUPPORT_RESOURCES, shouldShowGentleReminder } from '../features/support/support-resources'
import type { CheckIn } from '../types/checkin'

describe('Australian support resources', () => {
  it('provides all contacts independently of any reminder', () => {
    expect(shouldShowGentleReminder([], '2026-12-05')).toBe(false)
    expect(AUSTRALIAN_SUPPORT_RESOURCES.map(({ name, phone }) => [name, phone])).toEqual([
      ['Triple Zero', '000'], ['Lifeline', '13 11 14'], ['Beyond Blue', '1300 22 4636'], ['13YARN', '13 92 76'],
    ])
    expect(AUSTRALIAN_SUPPORT_RESOURCES.find(({ id }) => id === '13yarn')?.description)
      .toContain('Aboriginal and Torres Strait Islander')
  })
})

describe('shouldShowGentleReminder', () => {
  const day = (localDate: string, selectedZone: CheckIn['selectedZone'] = 'heavy-quiet') =>
    ({ localDate, selectedZone, createdAt: localDate }) as const

  it('is false for two unpleasant check-ins on the same day', () => {
    expect(shouldShowGentleReminder([day('2026-12-05'), day('2026-12-05', 'tense-active')], '2026-12-05')).toBe(false)
  })

  it('is true for three unpleasant days in a row ending today or yesterday', () => {
    const run = [day('2026-12-03'), day('2026-12-04', 'tense-active'), day('2026-12-05')]
    expect(shouldShowGentleReminder(run, '2026-12-05')).toBe(true)
    expect(shouldShowGentleReminder(run, '2026-12-06')).toBe(true)
    expect(shouldShowGentleReminder(run, '2026-12-07')).toBe(false)
  })

  it('is false when there is a gap day', () => {
    expect(shouldShowGentleReminder([day('2026-12-02'), day('2026-12-04'), day('2026-12-05')], '2026-12-05')).toBe(false)
  })

  it('treats a pleasant-only day as breaking the run', () => {
    const checkIns = [day('2026-12-03'), day('2026-12-04', 'bright-active'), day('2026-12-05')]
    expect(shouldShowGentleReminder(checkIns, '2026-12-05')).toBe(false)
  })

  it('counts consecutive days across a month boundary', () => {
    expect(shouldShowGentleReminder([day('2026-11-30'), day('2026-12-01'), day('2026-12-02')], '2026-12-02')).toBe(true)
  })
})
