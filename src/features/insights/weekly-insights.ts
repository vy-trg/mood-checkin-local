import { getLocalWeek, timestampInMilliseconds } from '../../domain/checkin-time'
import { calculateWeeklyPatterns } from '../../domain/insights'
import type { CheckIn } from '../../types/checkin'
import { getCheckInReminder } from '../support/support-resources'

export function getWeeklyInsights(checkIns: readonly CheckIn[], now: Date) {
  const window = getLocalWeek(now)
  const current = checkIns.filter(({ createdAt }) => {
    const time = timestampInMilliseconds(createdAt)
    return time >= window.startInclusive && time < window.endExclusive
  })

  return {
    window,
    patterns: calculateWeeklyPatterns(current, window),
    hasReminder: getCheckInReminder(current) !== null,
  }
}
