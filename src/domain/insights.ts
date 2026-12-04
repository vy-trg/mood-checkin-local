import type { CheckIn } from '../types/checkin'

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
  emotionCounts: PatternCount[]
  contextTagCounts: PatternCount[]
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
  { startInclusive, endExclusive }: WeeklyWindow,
): WeeklyPatterns {
  if (!Number.isSafeInteger(startInclusive) || !Number.isSafeInteger(endExclusive)
    || startInclusive >= endExclusive) {
    throw new RangeError('The reporting window must have ordered boundaries in Unix milliseconds.')
  }

  let checkInCount = 0
  const emotionCounts = new Map<string, number>()
  const contextTagCounts = new Map<string, number>()

  for (const { createdAt, emotionId, contextTags } of checkIns) {
    if (createdAt >= startInclusive && createdAt < endExclusive) {
      checkInCount += 1
      emotionCounts.set(emotionId, (emotionCounts.get(emotionId) ?? 0) + 1)

      for (const tag of new Set(contextTags)) {
        contextTagCounts.set(tag, (contextTagCounts.get(tag) ?? 0) + 1)
      }
    }
  }

  return {
    checkInCount,
    emotionCounts: rankCounts(emotionCounts),
    contextTagCounts: rankCounts(contextTagCounts),
  }
}
