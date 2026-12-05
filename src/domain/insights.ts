import type { CheckIn } from '../types/checkin'
import type { EmotionZone } from '../types/emotion'

export interface WeeklyWindow {
  /** Week boundaries in Unix milliseconds, calculated in the reporting time zone. */
  startInclusive: number
  endExclusive: number
}

interface PatternCount {
  value: string
  count: number
}

export interface WeeklyPatterns {
  checkInCount: number
  zoneCounts: Record<EmotionZone, number>
  emotionCounts: PatternCount[]
  contextCounts: PatternCount[]
  sleepSummary: {
    averageHours: number | null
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
  window: WeeklyWindow,
): WeeklyPatterns {
  const { startInclusive: start, endExclusive: end } = window
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= end) {
    throw new RangeError('The reporting window must have ordered boundaries in Unix milliseconds.')
  }

  let checkInCount = 0
  let sleepTotal = 0
  let sleepCount = 0
  const zoneCounts: Record<EmotionZone, number> = {
    'tense-active': 0,
    'bright-active': 0,
    'heavy-quiet': 0,
    'calm-quiet': 0,
  }
  const emotionCounts = new Map<string, number>()
  const contextCounts = new Map<string, number>()

  for (const checkIn of checkIns) {
    const { context, emotionId, sleepHours, zone } = checkIn
    const createdAt = Date.parse(checkIn.createdAt)
    if (!(createdAt >= start && createdAt < end)) continue

    checkInCount += 1
    zoneCounts[zone] += 1
    emotionCounts.set(emotionId, (emotionCounts.get(emotionId) ?? 0) + 1)

    for (const value of Object.values(context)) {
      if (value) contextCounts.set(value, (contextCounts.get(value) ?? 0) + 1)
    }

    if (sleepHours !== undefined && sleepHours >= 0 && sleepHours <= 24) {
      sleepTotal += sleepHours
      sleepCount += 1
    }
  }

  return {
    checkInCount,
    zoneCounts,
    emotionCounts: rankCounts(emotionCounts),
    contextCounts: rankCounts(contextCounts),
    sleepSummary: {
      averageHours: sleepCount === 0 ? null : sleepTotal / sleepCount,
      missingCount: checkInCount - sleepCount,
    },
  }
}
