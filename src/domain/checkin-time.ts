import type { CheckIn } from '../types/checkin'

export function timestampInMilliseconds(value: CheckIn['createdAt']): number {
  return typeof value === 'number' ? value : Date.parse(value)
}

export function localDateIn(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  return ['year', 'month', 'day']
    .map((part) => parts.find(({ type }) => type === part)?.value)
    .join('-')
}

/** A Monday-based week in the browser's local time, including daylight-saving transitions. */
export function getLocalWeek(now: Date) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  start.setDate(start.getDate() - (start.getDay() + 6) % 7)
  const end = new Date(start)
  end.setDate(end.getDate() + 7)
  return { startInclusive: start.getTime(), endExclusive: end.getTime() }
}
