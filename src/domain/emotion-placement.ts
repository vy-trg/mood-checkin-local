import type { EmotionDataset, EmotionPlacement, WordListEntry } from '../types/emotion'

/** Scores this close to 0 are too near the midpoint to assign a side. */
const BORDERLINE = 0.05

interface Scores {
  valence: number
  arousal: number
}

/** Parses the tab-separated NRC VAD file (header: term, valence, arousal, dominance; scale -1..1). */
export function parseNrcVad(text: string): Map<string, Scores> {
  const lexicon = new Map<string, Scores>()
  for (const line of text.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue
    const [term, valence, arousal] = line.split('\t')
    lexicon.set(term, { valence: Number(valence), arousal: Number(arousal) })
  }
  return lexicon
}

export function placeFromNrc({ valence, arousal }: Scores): EmotionPlacement {
  if (Math.abs(valence) < BORDERLINE || Math.abs(arousal) < BORDERLINE) {
    return { method: 'unplaced', reason: 'borderline' }
  }
  const active = arousal >= 0
  if (valence >= 0) return { method: 'nrc', zone: active ? 'bright-active' : 'calm-quiet' }
  return { method: 'nrc', zone: active ? 'tense-active' : 'heavy-quiet' }
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}

/** Builds the bundled dataset. Only zone labels are kept; NRC scores are never written out. */
export function buildEmotionDataset(
  entries: readonly WordListEntry[],
  lexicon: ReadonlyMap<string, Scores>,
): EmotionDataset {
  const missing = entries.filter(({ en }) => !lexicon.has(en)).map(({ en }) => en)
  if (missing.length) throw new Error(`Missing from the NRC VAD lexicon: ${missing.join(', ')}`)

  return {
    schemaVersion: 2,
    emotions: entries.map(({ id, en, vi, enSource, viSource, viUrl, inferredFromEnglish }) => ({
      id,
      labels: { en: capitalize(en), vi: capitalize(vi) },
      enSource,
      viSource,
      ...(viUrl ? { viUrl } : {}),
      placement: placeFromNrc(lexicon.get(en) as Scores),
      inferredFromEnglish,
    })),
  }
}
