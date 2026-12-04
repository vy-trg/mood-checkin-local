import type { CheckIn } from '../types/checkin'
import type { EmotionZone } from '../types/emotion'
import { timestampInMilliseconds } from './checkin-time'

export interface WeeklyWindow {
  /** Week boundaries in Unix milliseconds, calculated in the reporting time zone. */
  startInclusive: number
  endExclusive: number
}

export interface InclusiveWeeklyWindow {
  /** Both boundaries are included. Supply Unix milliseconds for the reporting time zone. */
  weekStart: number
  weekEnd: number
}

interface PatternCount {
  value: string
  count: number
}

export interface WeeklyPatterns {
  checkInCount: number
  zoneCounts: Record<EmotionZone, number>
  emotionCounts: PatternCount[]
  contextTagCounts: PatternCount[]
  sleepSummary: {
    averageHours: number | null
    mostCommonHours: number[]
    missingCount: number
  }
}

function rankCounts(counts: ReadonlyMap<string, number>): PatternCount[] {
  return Array.from(counts, ([value, count]) => ({ value, count }))
    .sort((left, right) => {
      if (left.count !== right.count) return right.count - left.count
      if (left.value === right.value) return 0
      return left.value < right.value ? -1 : 1
    })
}

export function calculateWeeklyPatterns(
  checkIns: readonly CheckIn[],
  window: WeeklyWindow | InclusiveWeeklyWindow,
): WeeklyPatterns {
  const inclusive = 'weekStart' in window
  const start = inclusive ? window.weekStart : window.startInclusive
  const end = inclusive ? window.weekEnd : window.endExclusive
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)
    || start > end || (!inclusive && start === end)) {
    throw new RangeError('The reporting window must have ordered boundaries in Unix milliseconds.')
  }

  let checkInCount = 0
  let sleepTotal = 0
  let sleepCount = 0
  let highestSleepFrequency = 0
  const zoneCounts: Record<EmotionZone, number> = {
    'tense-active': 0,
    'bright-active': 0,
    'heavy-quiet': 0,
    'calm-quiet': 0,
  }
  const emotionCounts = new Map<string, number>()
  const contextTagCounts = new Map<string, number>()
  const sleepFrequencies = new Map<number, number>()

  for (const checkIn of checkIns) {
    const { contextTags, sleepHours } = checkIn
    const createdAt = timestampInMilliseconds(checkIn.createdAt)
    if (!(createdAt >= start && (inclusive ? createdAt <= end : createdAt < end))) continue

    checkInCount += 1
    const zone = checkIn.selectedZone ?? checkIn.zone
    if (zone !== undefined) zoneCounts[zone] += 1

    const emotionId = checkIn.emotion?.lexemeId ?? checkIn.emotionId
    emotionCounts.set(emotionId, (emotionCounts.get(emotionId) ?? 0) + 1)

    for (const tag of new Set(contextTags)) {
      contextTagCounts.set(tag, (contextTagCounts.get(tag) ?? 0) + 1)
    }

    if (sleepHours !== undefined && sleepHours >= 0 && sleepHours <= 24) {
      sleepTotal += sleepHours
      sleepCount += 1
      const frequency = (sleepFrequencies.get(sleepHours) ?? 0) + 1
      sleepFrequencies.set(sleepHours, frequency)
      highestSleepFrequency = Math.max(highestSleepFrequency, frequency)
    }
  }

  const mostCommonHours = [...sleepFrequencies]
    .filter(([, frequency]) => frequency === highestSleepFrequency)
    .map(([hours]) => hours)
    .sort((left, right) => left - right)

  return {
    checkInCount,
    zoneCounts,
    emotionCounts: rankCounts(emotionCounts),
    contextTagCounts: rankCounts(contextTagCounts),
    sleepSummary: {
      averageHours: sleepCount === 0 ? null : sleepTotal / sleepCount,
      mostCommonHours,
      missingCount: checkInCount - sleepCount,
    },
  }
}
