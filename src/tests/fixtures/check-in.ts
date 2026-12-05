import type { CheckIn } from '../../types/checkin'

export function makeCheckIn(fields: Partial<CheckIn> = {}): CheckIn {
  return {
    id: 'check-in',
    createdAt: '2026-11-30T00:00:00.000Z',
    localDate: '2026-11-30',
    timezone: 'Australia/Sydney',
    emotionId: 'calm',
    zone: 'calm-quiet',
    term: { text: 'Calm', language: 'en' },
    context: {},
    datasetVersion: 1,
    ...fields,
  }
}
