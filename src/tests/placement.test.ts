import { describe, expect, it } from 'vitest'
import { calculateEmotionPlacement } from '../domain/emotion-placement'

describe('calculateEmotionPlacement', () => {
  it.each([
    [1, 9, 0, 1],
    [3, 7, 0.25, 0.75],
    [5, 5, 0.5, 0.5],
    [-4, 15, 0, 1],
    [15, -4, 1, 0],
  ])('normalizes and clamps Warriner scores (%s, %s)', (valence, arousal, expectedValence, expectedArousal) => {
    const placement = calculateEmotionPlacement({ warriner: { valence, arousal } })
    expect(placement).toMatchObject({
      method: 'single-source',
      source: 'warriner',
      coordinates: { valence: expectedValence, arousal: expectedArousal },
    })
    expect(placement).not.toHaveProperty('disagreement')
  })

  it.each([
    [0.499, 0.5, 'tense-active'],
    [0.5, 0.5, 'bright-active'],
    [0.499, 0.499, 'heavy-quiet'],
    [0.5, 0.499, 'calm-quiet'],
  ])('classifies (%s, %s) as %s', (valence, arousal, zone) => {
    expect(calculateEmotionPlacement({ nrc: { valence, arousal } })).toMatchObject({ zone })
  })

  it('averages normalized readings axis by axis', () => {
    expect(calculateEmotionPlacement({
      nrc: { valence: 0.625, arousal: 0.125 },
      warriner: { valence: 7, arousal: 3 },
    })).toEqual({
      method: 'two-source-mean',
      coordinates: { valence: 0.6875, arousal: 0.1875 },
      zone: 'calm-quiet',
      disagreement: false,
      zoneMismatch: false,
    })
  })

  it.each([
    [0.96, 0.75, true],
    [0.75, 0.96, true],
    [0.95, 0.75, true],
    [0.75, 0.95, true],
    [0.9499, 0.9499, false],
  ])('compares both axes independently at the inclusive 0.20 threshold (%s, %s)', (valence, arousal, disagreement) => {
    expect(calculateEmotionPlacement({
      nrc: { valence, arousal },
      warriner: { valence: 7, arousal: 7 },
    })).toMatchObject({ disagreement, zoneMismatch: false })
  })

  it('flags a zone mismatch even when both differences are below 0.20', () => {
    expect(calculateEmotionPlacement({
      nrc: { valence: 0.49, arousal: 0.5 },
      warriner: { valence: 5, arousal: 5 },
    })).toMatchObject({ disagreement: true, zoneMismatch: true })
  })

  it('uses only the valid source when the other rating cannot be used', () => {
    const nrc = { valence: 0.25, arousal: 0.75 }
    expect(calculateEmotionPlacement({ nrc, warriner: { valence: 5, arousal: Infinity } })).toEqual({
      method: 'single-source',
      source: 'nrc',
      coordinates: nrc,
      zone: 'tense-active',
    })
    expect(calculateEmotionPlacement({
      nrc: { valence: 1.1, arousal: 0.75 },
      warriner: { valence: 3, arousal: 5 },
    })).toEqual({
      method: 'single-source',
      source: 'warriner',
      coordinates: { valence: 0.25, arousal: 0.5 },
      zone: 'tense-active',
    })
  })

  it('returns no coordinates or zone when neither source is usable', () => {
    expect(calculateEmotionPlacement({})).toEqual({ method: 'unavailable' })
    expect(calculateEmotionPlacement({
      nrc: { valence: 0.3, arousal: NaN },
      warriner: { valence: Infinity, arousal: 5 },
    })).toEqual({ method: 'unavailable' })
  })
})
