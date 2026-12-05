import { describe, expect, it } from 'vitest'
import { localDateIn } from '../domain/checkin-time'

describe('localDateIn', () => {
  it('formats the calendar date in the given time zone', () => {
    const instant = new Date('2026-11-30T14:30:00Z')
    expect(localDateIn(instant, 'Australia/Sydney')).toBe('2026-12-01')
    expect(localDateIn(instant, 'America/Los_Angeles')).toBe('2026-11-30')
  })
})
