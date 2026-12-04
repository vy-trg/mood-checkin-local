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
  emotionId: string
  /** ISO UTC for new entries, with Unix milliseconds supported for existing data. */
  createdAt: string | number
  selectedTerm?: { text: string; language: 'vi' | 'en' }
  datasetVersion?: number
  timezone?: string
  context?: CheckInContext
  localDate?: string
  selectedZone?: EmotionZone
  emotion?: { lexemeId: string }
  zone?: EmotionZone
  sleepHours?: number
  contextTags?: readonly string[]
  note?: string
}

export interface CheckInRepository {
  getAll(): Promise<CheckIn[]>
  save(checkIn: CheckIn): Promise<void>
  remove(id: CheckIn['id']): Promise<void>
}
