import { afterEach, describe, expect, it, vi } from 'vitest'
import { calculateWeeklyPatterns } from '../domain/insights'
import type { CheckIn } from '../types/checkin'

const weekStart = Date.parse('2026-11-30T00:00:00+10:00')
const weekEnd = Date.parse('2026-12-06T23:59:59.999+10:00')
const week = { weekStart, weekEnd }

function checkIn(id: string, createdAt: number, fields: Partial<CheckIn> = {}): CheckIn {
  return { id, createdAt, emotionId: 'calm', ...fields }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('calculateWeeklyPatterns', () => {
  it('includes both week boundaries and excludes dates one millisecond outside', () => {
    const records = [
      checkIn('before', weekStart - 1, { emotionId: 'outside', sleepHours: 24 }),
      checkIn('start', weekStart, { emotionId: 'calm', sleepHours: 6 }),
      checkIn('end', weekEnd, { emotionId: 'sad', sleepHours: 8 }),
      checkIn('after', weekEnd + 1, { emotionId: 'outside', sleepHours: 24 }),
    ]
    const result = calculateWeeklyPatterns(records, week)
    expect(result.checkInCount).toBe(2)
    expect(result.emotionCounts).toEqual([{ value: 'calm', count: 1 }, { value: 'sad', count: 1 }])
    expect(result.sleepSummary.averageHours).toBe(7)
  })

  it('preserves half-open windows for existing callers', () => {
    const records = [checkIn('start', weekStart), checkIn('end', weekEnd)]
    expect(calculateWeeklyPatterns(records, { startInclusive: weekStart, endExclusive: weekEnd }).checkInCount).toBe(1)
  })

  it('counts explicit zones and selected emotions, retaining tied frequencies', () => {
    const result = calculateWeeklyPatterns([
      checkIn('1', weekStart, { selectedZone: 'tense-active', zone: 'calm-quiet', emotion: { lexemeId: 'anxious' } }),
      checkIn('2', weekStart, { selectedZone: 'bright-active', emotionId: 'excited' }),
      checkIn('3', weekStart, { selectedZone: 'heavy-quiet', emotionId: 'sad' }),
      checkIn('4', weekStart, { zone: 'calm-quiet' }),
      checkIn('5', weekStart, { selectedZone: 'tense-active', emotionId: 'anxious' }),
      checkIn('6', weekStart),
    ], week)
    expect(result.zoneCounts).toEqual({ 'tense-active': 2, 'bright-active': 1, 'heavy-quiet': 1, 'calm-quiet': 1 })
    expect(result.emotionCounts).toEqual([
      { value: 'anxious', count: 2 }, { value: 'calm', count: 2 },
      { value: 'excited', count: 1 }, { value: 'sad', count: 1 },
    ])
  })

  it('counts each context tag once per check-in and accepts absent or empty context', () => {
    const records = [
      checkIn('1', weekStart, { contextTags: ['work', 'work', 'home'] }),
      checkIn('2', weekStart, { contextTags: ['work'] }),
      checkIn('3', weekStart, { contextTags: [] }),
      checkIn('4', weekStart, { note: 'work' }),
    ]
    expect(calculateWeeklyPatterns(records, week).contextTagCounts)
      .toEqual([{ value: 'work', count: 2 }, { value: 'home', count: 1 }])
  })

  it('averages recorded sleep, retains tied modes, and counts missing values', () => {
    const records = [8.5, 0, 24, 8.5, 0, undefined].map((sleepHours, index) =>
      checkIn(String(index), weekStart, { sleepHours }),
    )
    expect(calculateWeeklyPatterns(records, week).sleepSummary).toEqual({
      averageHours: 8.2,
      mostCommonHours: [0, 8.5],
      missingCount: 1,
    })
  })

  it('returns no sleep statistics when all check-ins lack sleep data', () => {
    expect(calculateWeeklyPatterns([checkIn('1', weekStart)], week).sleepSummary).toEqual({
      averageHours: null, mostCommonHours: [], missingCount: 1,
    })
  })

  it('returns empty counts when there are no check-ins', () => {
    expect(calculateWeeklyPatterns([], week)).toEqual({
      checkInCount: 0,
      zoneCounts: { 'tense-active': 0, 'bright-active': 0, 'heavy-quiet': 0, 'calm-quiet': 0 },
      emotionCounts: [],
      contextTagCounts: [],
      sleepSummary: { averageHours: null, mostCommonHours: [], missingCount: 0 },
    })
  })

  it('uses only its inputs and leaves the records untouched', () => {
    const records = Object.freeze([
      Object.freeze(checkIn('b', weekEnd, { contextTags: Object.freeze(['work', 'home']) })),
      Object.freeze(checkIn('a', weekStart, { emotion: Object.freeze({ lexemeId: 'sad' }) })),
    ])
    const original = structuredClone(records)
    const unavailable = vi.fn(() => { throw new Error('External state is unavailable') })
    vi.spyOn(Date, 'now').mockImplementation(unavailable)
    for (const name of ['indexedDB', 'localStorage', 'sessionStorage', 'navigator'] as const) {
      vi.stubGlobal(name, undefined)
      Object.defineProperty(globalThis, name, { configurable: true, get: unavailable })
    }

    const firstResult = calculateWeeklyPatterns(records, week)
    const secondResult = calculateWeeklyPatterns(records, week)

    expect(unavailable).not.toHaveBeenCalled()
    expect(firstResult).toEqual(secondResult)
    expect(records).toEqual(original)
  })
})
