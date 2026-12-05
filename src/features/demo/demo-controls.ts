import { demoRecords } from '../../data/demo-records'
import type { CheckIn } from '../../types/checkin'
import { getLocalWeek, localDateIn } from '../../domain/checkin-time'
import type { DemoSession } from './demo-session'

export function demoRecordsForWeek(now: Date): CheckIn[] {
  const { startInclusive } = getLocalWeek(now)
  const elapsed = now.getTime() - startInclusive
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return demoRecords.map((record, index) => {
    const createdAt = new Date(startInclusive + Math.floor(elapsed * (index + 1) / demoRecords.length))
    return { ...record, createdAt: createdAt.toISOString(), localDate: localDateIn(createdAt, timezone), timezone }
  })
}

export async function toggleDemo(session: DemoSession, now: Date) {
  if (session.mode === 'demo') session.exitDemo()
  else await session.enterDemo(demoRecordsForWeek(now))
  return session.mode
}
