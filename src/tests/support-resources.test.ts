import { describe, expect, it } from 'vitest'
import { AUSTRALIAN_SUPPORT_RESOURCES, getCheckInReminder } from '../features/support/support-resources'
import type { CheckIn } from '../types/checkin'

describe('Australian support resources', () => {
  it('provides all contacts independently of any reminder', () => {
    expect(getCheckInReminder([])).toBeNull()
    expect(AUSTRALIAN_SUPPORT_RESOURCES.map(({ name, phone }) => [name, phone])).toEqual([
      ['Triple Zero', '000'], ['Lifeline', '13 11 14'], ['Beyond Blue', '1300 22 4636'], ['13YARN', '13 92 76'],
    ])
    expect(AUSTRALIAN_SUPPORT_RESOURCES.find(({ id }) => id === '13yarn')?.description)
      .toContain('Aboriginal and Torres Strait Islander')
  })
})

describe('getCheckInReminder', () => {
  it('reflects only the two latest zones and leaves the input order untouched', () => {
    const checkIns = Object.freeze([
      Object.freeze({ createdAt: 3, selectedZone: 'tense-active' }),
      Object.freeze({ createdAt: 1, selectedZone: 'bright-active' }),
      Object.freeze({ createdAt: 2, zone: 'heavy-quiet' }),
    ] as const)
    expect(getCheckInReminder(checkIns)).toBe(
      'You logged unpleasant feelings in your last two check-ins. If you’d like, take a moment to notice how you feel now or reach out to someone you trust.',
    )
    expect(checkIns.map(({ createdAt }) => createdAt)).toEqual([3, 1, 2])
  })

  it('requires two consecutive unpleasant check-ins', () => {
    const first = { createdAt: 1, selectedZone: 'tense-active' } as const
    const second = { createdAt: 2, selectedZone: 'heavy-quiet' } as const
    expect(getCheckInReminder([first])).toBeNull()
    expect(getCheckInReminder([first, { createdAt: 3 }, second])).toBeNull()
    expect(getCheckInReminder([first, { createdAt: 3, selectedZone: 'bright-active' }, second])).toBeNull()
    expect(getCheckInReminder([first, { createdAt: 2 }, { ...second, createdAt: 3 }])).toBeNull()
  })

  it('uses the selected zone over legacy data and ignores note text', () => {
    const record: CheckIn = {
      id: 'one', emotionId: 'sad', createdAt: 1, selectedZone: 'calm-quiet', zone: 'tense-active',
      note: 'I felt upset.',
    }
    expect(getCheckInReminder([record, { createdAt: 2, selectedZone: 'heavy-quiet' }])).toBeNull()
  })
})
