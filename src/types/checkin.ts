import type { EmotionZone } from './emotion'

export const CONTEXT_OPTIONS = {
  location: ['home', 'work-school', 'outside', 'elsewhere'],
  companion: ['alone', 'friends', 'family', 'coworkers', 'others'],
  activity: ['rest', 'working', 'moving', 'socializing', 'other-activity'],
} as const

export type ContextField = keyof typeof CONTEXT_OPTIONS

export interface CheckInContext {
  location?: (typeof CONTEXT_OPTIONS.location)[number]
  companion?: (typeof CONTEXT_OPTIONS.companion)[number]
  activity?: (typeof CONTEXT_OPTIONS.activity)[number]
}

export interface CheckIn {
  id: string
  /** ISO 8601 UTC timestamp. */
  createdAt: string
  /** YYYY-MM-DD in the time zone the check-in was made in. */
  localDate: string
  timezone: string
  emotionId: string
  zone: EmotionZone
  term: { text: string; language: 'vi' | 'en' }
  context: CheckInContext
  sleepHours?: number
  datasetVersion: number
}

export interface CheckInRepository {
  getAll(): Promise<CheckIn[]>
  save(checkIn: CheckIn): Promise<void>
  remove(id: CheckIn['id']): Promise<void>
  clear(): Promise<void>
}
