import type { EmotionZone } from './emotion'

export interface CheckIn {
  id: string
  emotionId: string
  /** Unix timestamp in milliseconds. */
  createdAt: number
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
