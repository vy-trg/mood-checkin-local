import { demoRecords } from '../../data/demo-records'
import type { CheckIn } from '../../types/checkin'
import { getLocalWeek } from '../../domain/checkin-time'
import type { DemoSession } from './demo-session'

export function demoRecordsForWeek(now: Date): CheckIn[] {
  const { startInclusive } = getLocalWeek(now)
  const elapsed = now.getTime() - startInclusive
  return demoRecords.map((record, index) => ({
    ...record,
    createdAt: new Date(startInclusive + Math.floor(elapsed * (index + 1) / demoRecords.length)).toISOString(),
  }))
}

export async function toggleDemo(session: DemoSession, now: Date) {
  if (session.mode === 'demo') session.exitDemo()
  else await session.enterDemo(demoRecordsForWeek(now))
  return session.mode
}
