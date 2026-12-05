export type EmotionZone =
  | 'bright-active'
  | 'calm-quiet'
  | 'tense-active'
  | 'heavy-quiet'

export type EmotionPlacement =
  | { method: 'nrc'; zone: EmotionZone }
  | { method: 'unplaced'; reason: 'borderline' }

export interface WordListEntry {
  id: string
  en: string
  vi: string
  enSource: 'goemotions' | 'nrc-only'
  viSource: 'vnemolex' | 'wiktionary'
  viUrl?: string
  inferredFromEnglish: boolean
}

export interface Emotion {
  id: string
  labels: Record<'en' | 'vi', string>
  enSource: WordListEntry['enSource']
  viSource: WordListEntry['viSource']
  viUrl?: string
  placement: EmotionPlacement
  inferredFromEnglish: boolean
}

export interface EmotionDataset {
  schemaVersion: 2
  emotions: Emotion[]
}
