import type { EmotionZone } from './emotion'

export interface CheckIn {
  id: string
  emotionId: string
  /** Unix timestamp in milliseconds. */
  createdAt: number
  zone?: EmotionZone
  sleepHours?: number
  contextTags?: readonly string[]
  note?: string
}
