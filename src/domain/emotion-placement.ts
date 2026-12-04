import type {
  EmotionAxes,
  EmotionPlacement,
  EmotionRatings,
  EmotionZone,
} from '../types/emotion'

const ZONE_THRESHOLD = 0.5
const DISAGREEMENT_THRESHOLD = 0.20

function getZone({ valence, arousal }: EmotionAxes): EmotionZone {
  const active = arousal >= ZONE_THRESHOLD
  if (valence >= ZONE_THRESHOLD) return active ? 'bright-active' : 'calm-quiet'
  return active ? 'tense-active' : 'heavy-quiet'
}

function normalizeWarriner(score: number): number {
  return Math.min(1, Math.max(0, (score - 1) / 8))
}

function hasFiniteAxes(axes: EmotionAxes | undefined): axes is EmotionAxes {
  return axes !== undefined
    && Number.isFinite(axes.valence)
    && Number.isFinite(axes.arousal)
}

export function calculateEmotionPlacement({ nrc, warriner }: EmotionRatings): EmotionPlacement {
  const normalizedNrc = hasFiniteAxes(nrc)
    && nrc.valence >= 0 && nrc.valence <= 1
    && nrc.arousal >= 0 && nrc.arousal <= 1
    ? nrc
    : undefined
  const normalizedWarriner = hasFiniteAxes(warriner)
    ? {
        valence: normalizeWarriner(warriner.valence),
        arousal: normalizeWarriner(warriner.arousal),
      }
    : undefined

  if (normalizedNrc && normalizedWarriner) {
    const coordinates = {
      valence: (normalizedNrc.valence + normalizedWarriner.valence) / 2,
      arousal: (normalizedNrc.arousal + normalizedWarriner.arousal) / 2,
    }
    const zoneMismatch = getZone(normalizedNrc) !== getZone(normalizedWarriner)
    const largestDifference = Math.max(
      Math.abs(normalizedNrc.valence - normalizedWarriner.valence),
      Math.abs(normalizedNrc.arousal - normalizedWarriner.arousal),
    )

    return {
      method: 'two-source-mean',
      coordinates,
      zone: getZone(coordinates),
      zoneMismatch,
      // Allow for rounding when subtraction lands just below the inclusive threshold.
      disagreement: zoneMismatch || largestDifference >= DISAGREEMENT_THRESHOLD - Number.EPSILON,
    }
  }

  if (normalizedNrc) {
    return {
      method: 'single-source',
      source: 'nrc',
      coordinates: { ...normalizedNrc },
      zone: getZone(normalizedNrc),
    }
  }

  if (normalizedWarriner) {
    return {
      method: 'single-source',
      source: 'warriner',
      coordinates: normalizedWarriner,
      zone: getZone(normalizedWarriner),
    }
  }

  return { method: 'unavailable' }
}

export { calculateEmotionPlacement as placeEmotion }
