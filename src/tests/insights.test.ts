import { afterEach, describe, expect, it, vi } from 'vitest'
import { calculateWeeklyPatterns } from '../domain/insights'
import type { CheckIn } from '../types/checkin'
import { makeCheckIn } from './fixtures/check-in'

const weekStart = Date.parse('2026-11-30T00:00:00+10:00')
const weekEnd = Date.parse('2026-12-07T00:00:00+10:00')
const week = { startInclusive: weekStart, endExclusive: weekEnd }

function checkIn(id: string, createdAt: number, fields: Partial<CheckIn> = {}): CheckIn {
  return makeCheckIn({ id, createdAt: new Date(createdAt).toISOString(), ...fields })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('calculateWeeklyPatterns', () => {
  it('includes the start, excludes the end, and excludes dates one millisecond outside', () => {
    const records = [
      checkIn('before', weekStart - 1, { emotionId: 'outside', sleepHours: 24 }),
      checkIn('start', weekStart, { emotionId: 'calm', sleepHours: 6 }),
      checkIn('last', weekEnd - 1, { emotionId: 'sad', sleepHours: 8 }),
      checkIn('end', weekEnd, { emotionId: 'outside', sleepHours: 24 }),
    ]
    const result = calculateWeeklyPatterns(records, week)
    expect(result.checkInCount).toBe(2)
    expect(result.emotionCounts).toEqual([{ value: 'calm', count: 1 }, { value: 'sad', count: 1 }])
    expect(result.sleepSummary.averageHours).toBe(7)
  })

  it('counts zones and emotions, retaining tied frequencies', () => {
    const result = calculateWeeklyPatterns([
      checkIn('1', weekStart, { zone: 'tense-active', emotionId: 'anxious' }),
      checkIn('2', weekStart, { zone: 'bright-active', emotionId: 'excited' }),
      checkIn('3', weekStart, { zone: 'heavy-quiet', emotionId: 'sad' }),
      checkIn('4', weekStart),
      checkIn('5', weekStart, { zone: 'tense-active', emotionId: 'anxious' }),
      checkIn('6', weekStart),
    ], week)
    expect(result.zoneCounts).toEqual({ 'tense-active': 2, 'bright-active': 1, 'heavy-quiet': 1, 'calm-quiet': 2 })
    expect(result.emotionCounts).toEqual([
      { value: 'anxious', count: 2 }, { value: 'calm', count: 2 },
      { value: 'excited', count: 1 }, { value: 'sad', count: 1 },
    ])
  })

  it('counts each recorded context value and accepts empty context', () => {
    const records = [
      checkIn('1', weekStart, { context: { location: 'home', companion: 'alone' } }),
      checkIn('2', weekStart, { context: { location: 'home' } }),
      checkIn('3', weekStart, { context: {} }),
    ]
    expect(calculateWeeklyPatterns(records, week).contextCounts)
      .toEqual([{ value: 'home', count: 2 }, { value: 'alone', count: 1 }])
  })

  it('averages recorded sleep and counts missing values', () => {
    const records = [8.5, 0, 24, 8.5, 0, undefined].map((sleepHours, index) =>
      checkIn(String(index), weekStart, { sleepHours }),
    )
    expect(calculateWeeklyPatterns(records, week).sleepSummary).toEqual({
      averageHours: 8.2,
      missingCount: 1,
    })
  })

  it('returns no sleep statistics when all check-ins lack sleep data', () => {
    expect(calculateWeeklyPatterns([checkIn('1', weekStart)], week).sleepSummary).toEqual({
      averageHours: null, missingCount: 1,
    })
  })

  it('returns empty counts when there are no check-ins', () => {
    expect(calculateWeeklyPatterns([], week)).toEqual({
      checkInCount: 0,
      zoneCounts: { 'tense-active': 0, 'bright-active': 0, 'heavy-quiet': 0, 'calm-quiet': 0 },
      emotionCounts: [],
      contextCounts: [],
      sleepSummary: { averageHours: null, missingCount: 0 },
    })
  })

  it('uses only its inputs and leaves the records untouched', () => {
    const records = Object.freeze([
      Object.freeze(checkIn('b', weekEnd - 1, { context: Object.freeze({ location: 'home' as const }) })),
      Object.freeze(checkIn('a', weekStart, { emotionId: 'sad' })),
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
