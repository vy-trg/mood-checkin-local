import { z } from 'zod'
import { APP_MODES } from '../types/app-mode'
import { CONTEXT_OPTIONS } from '../types/checkin'
import type { CheckIn } from '../types/checkin'
import type { Emotion, EmotionDataset, EmotionRatings } from '../types/emotion'
import { calculateEmotionPlacement } from './emotion-placement'

const nonEmptyText = z.string().trim().min(1)
const normalizedScore = z.number().min(0).max(1)

export const emotionRatingsSchema = z.object({
  nrc: z.object({
    valence: normalizedScore,
    arousal: normalizedScore,
  }).optional(),
  warriner: z.object({
    valence: z.number(),
    arousal: z.number(),
  }).optional(),
}) satisfies z.ZodType<EmotionRatings>

export const emotionSchema = z.object({
  id: nonEmptyText,
  labels: z.object({
    en: nonEmptyText,
    vi: nonEmptyText,
  }),
  ratings: emotionRatingsSchema,
}) satisfies z.ZodType<Emotion>

const emotionZoneSchema = z.enum(['tense-active', 'bright-active', 'heavy-quiet', 'calm-quiet'])

export const checkInSchema = z.object({
  id: nonEmptyText,
  emotionId: nonEmptyText,
  createdAt: z.union([z.int(), z.iso.datetime()]),
  selectedTerm: z.object({
    text: nonEmptyText,
    language: z.enum(['vi', 'en']),
  }).optional(),
  datasetVersion: z.int().positive().optional(),
  timezone: nonEmptyText.optional(),
  context: z.object({
    location: z.enum(CONTEXT_OPTIONS.location).optional(),
    companion: z.enum(CONTEXT_OPTIONS.companion).optional(),
    activity: z.enum(CONTEXT_OPTIONS.activity).optional(),
  }).optional(),
  localDate: z.iso.date().optional(),
  selectedZone: emotionZoneSchema.optional(),
  emotion: z.object({ lexemeId: nonEmptyText }).optional(),
  zone: emotionZoneSchema.optional(),
  sleepHours: z.number().min(0).max(24).optional(),
  contextTags: z.array(nonEmptyText).optional(),
  note: z.string().optional(),
}) satisfies z.ZodType<CheckIn>

export const appModeSchema = z.enum(APP_MODES)

export const SourceReferenceSchema = z.strictObject({
  id: z.enum(['goemotions', 'vnemolex', 'wiktionary', 'nrc-vad', 'warriner']),
  name: nonEmptyText,
  url: z.url({ protocol: /^https$/ }),
  license: nonEmptyText,
  attribution: nonEmptyText,
  limitations: nonEmptyText,
})

const placedFields = {
  coordinates: z.strictObject({ valence: normalizedScore, arousal: normalizedScore }),
  zone: emotionZoneSchema,
}

const placementSchema = z.discriminatedUnion('method', [
  z.strictObject({ method: z.literal('unavailable') }),
  z.strictObject({
    method: z.literal('single-source'),
    source: z.enum(['nrc', 'warriner']),
    ...placedFields,
  }),
  z.strictObject({
    method: z.literal('two-source-mean'),
    disagreement: z.boolean(),
    zoneMismatch: z.boolean(),
    ...placedFields,
  }),
])

export const EmotionDatasetSchema = z.strictObject({
  schemaVersion: z.literal(1),
  emotions: z.array(emotionSchema.extend({
    placement: placementSchema,
    inferredFromEnglish: z.boolean(),
  })),
}).superRefine(({ emotions }, ctx) => {
  const ids = new Set<string>()
  for (const [index, emotion] of emotions.entries()) {
    if (ids.has(emotion.id)) {
      ctx.addIssue({ code: 'custom', path: ['emotions', index, 'id'], message: 'Emotion IDs must be unique.' })
    }
    ids.add(emotion.id)
    const expected = calculateEmotionPlacement(emotion.ratings)
    const actual = emotion.placement
    const matches = expected.method === actual.method
      && (expected.method === 'unavailable' || (
        actual.method !== 'unavailable'
        && expected.zone === actual.zone
        && expected.coordinates.valence === actual.coordinates.valence
        && expected.coordinates.arousal === actual.coordinates.arousal
        && (expected.method === 'single-source'
          ? actual.method === 'single-source' && expected.source === actual.source
          : actual.method === 'two-source-mean'
            && expected.disagreement === actual.disagreement
            && expected.zoneMismatch === actual.zoneMismatch)
      ))
    if (!matches) {
      ctx.addIssue({ code: 'custom', path: ['emotions', index, 'placement'], message: 'Placement must match the source ratings.' })
    }
    if (expected.method === 'unavailable' && emotion.inferredFromEnglish) {
      ctx.addIssue({ code: 'custom', path: ['emotions', index, 'inferredFromEnglish'], message: 'An inferred placement requires source ratings.' })
    }
  }
}) satisfies z.ZodType<EmotionDataset>

export function validateEmotionDataset(input: unknown) {
  return EmotionDatasetSchema.safeParse(input)
}

export function validateCheckIn(input: unknown) {
  return checkInSchema.safeParse(input)
}
