import { describe, expect, it } from 'vitest'
import { buildEmotionDataset, parseNrcVad, placeFromNrc } from '../domain/emotion-placement'
import { validateEmotionDataset } from '../domain/validation'
import type { WordListEntry } from '../types/emotion'
import sample from './fixtures/nrc-vad-sample.txt?raw'

// Invented words and scores, not NRC rows.
const lexicon = parseNrcVad(sample)

function entry(en: string): WordListEntry {
  return { id: en.replace(/ /g, '-'), en, vi: en, enSource: 'nrc-only', viSource: 'vnemolex', inferredFromEnglish: false }
}

describe('placeFromNrc', () => {
  it.each([
    ['glimmerish', 'bright-active'],
    ['brooky', 'calm-quiet'],
    ['snarlish', 'tense-active'],
    ['droopy fog', 'heavy-quiet'],
  ])('places %s by the signs of valence and arousal', (word, zone) => {
    expect(placeFromNrc(lexicon.get(word)!)).toEqual({ method: 'nrc', zone })
  })

  it('treats zero as pleasant and active', () => {
    expect(placeFromNrc({ valence: 0.05, arousal: 0.05 })).toEqual({ method: 'nrc', zone: 'bright-active' })
  })

  it('marks scores within 0.05 of neutral as borderline', () => {
    expect(placeFromNrc(lexicon.get('meh-ish')!)).toEqual({ method: 'unplaced', reason: 'borderline' })
    expect(placeFromNrc({ valence: -0.5, arousal: -0.049 })).toEqual({ method: 'unplaced', reason: 'borderline' })
  })
})

describe('buildEmotionDataset', () => {
  it('writes zone labels only, never scores, and passes the schema', () => {
    const dataset = buildEmotionDataset(['glimmerish', 'droopy fog', 'meh-ish'].map(entry), lexicon)
    expect(validateEmotionDataset(dataset).success).toBe(true)
    expect(dataset.emotions[1]).toMatchObject({ id: 'droopy-fog', labels: { en: 'Droopy fog' } })
    expect(JSON.stringify(dataset)).not.toMatch(/valence|arousal|0\.\d/)
  })

  it('throws and names every missing word', () => {
    expect(() => buildEmotionDataset(['glimmerish', 'nope', 'nada'].map(entry), lexicon))
      .toThrow('Missing from the NRC VAD lexicon: nope, nada')
  })
})
