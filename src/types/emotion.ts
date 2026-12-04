export interface EmotionAxes {
  valence: number
  arousal: number
}

export interface EmotionRatings {
  /** NRC valence and arousal on a 0–1 scale. */
  nrc?: EmotionAxes
  /** Warriner valence and arousal on the original 1–9 scale. */
  warriner?: EmotionAxes
}

export interface Emotion {
  id: string
  labels: Record<'en' | 'vi', string>
  ratings: EmotionRatings
}

export type EmotionZone =
  | 'bright-active'
  | 'calm-quiet'
  | 'tense-active'
  | 'heavy-quiet'

interface PlacedEmotion {
  coordinates: EmotionAxes
  zone: EmotionZone
}

export type EmotionPlacement =
  | (PlacedEmotion & {
      method: 'two-source-mean'
      disagreement: boolean
      zoneMismatch: boolean
    })
  | (PlacedEmotion & {
      method: 'single-source'
      source: keyof EmotionRatings
    })
  | { method: 'unavailable' }

export interface EmotionDataset {
  schemaVersion: 1
  emotions: Array<Emotion & {
    placement: EmotionPlacement
    inferredFromEnglish: boolean
  }>
}
