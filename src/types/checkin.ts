export interface CheckIn {
  id: string
  emotionId: string
  /** Unix timestamp in milliseconds. */
  createdAt: number
  contextTags?: readonly string[]
  note?: string
}
