import { describe, expect, it } from 'vitest'
import { buildCheckInExport } from '../features/about/export-checkins'
import { makeCheckIn } from './fixtures/check-in'

describe('buildCheckInExport', () => {
  it('wraps check-ins with format, version and export time', () => {
    const checkIn = makeCheckIn({ id: 'one', sleepHours: 7 })
    const { filename, json } = buildCheckInExport([checkIn], new Date('2026-12-06T09:30:00Z'))
    expect(filename).toBe('mood-checkins-2026-12-06.json')
    expect(JSON.parse(json)).toEqual({
      format: 'mood-checkin-local/checkins',
      formatVersion: 1,
      exportedAt: '2026-12-06T09:30:00.000Z',
      checkIns: [checkIn],
    })
  })

  it('exports an empty list when there are no check-ins', () => {
    const { json } = buildCheckInExport([], new Date('2026-12-06T00:00:00Z'))
    expect(JSON.parse(json).checkIns).toEqual([])
  })
})
