import { z } from 'zod'
import { APP_MODES } from '../types/app-mode'
import { CONTEXT_OPTIONS } from '../types/checkin'
import type { CheckIn } from '../types/checkin'
import type { EmotionDataset } from '../types/emotion'

const nonEmptyText = z.string().trim().min(1)

const emotionZoneSchema = z.enum(['tense-active', 'bright-active', 'heavy-quiet', 'calm-quiet'])

export const checkInSchema = z.strictObject({
  id: nonEmptyText,
  createdAt: z.iso.datetime(),
  localDate: z.iso.date(),
  timezone: nonEmptyText,
  emotionId: nonEmptyText,
  zone: emotionZoneSchema,
  term: z.strictObject({
    text: nonEmptyText,
    language: z.enum(['vi', 'en']),
  }),
  context: z.strictObject({
    location: z.enum(CONTEXT_OPTIONS.location).optional(),
    companion: z.enum(CONTEXT_OPTIONS.companion).optional(),
    activity: z.enum(CONTEXT_OPTIONS.activity).optional(),
  }),
  sleepHours: z.number().min(0).max(24).optional(),
  datasetVersion: z.int().positive(),
}) satisfies z.ZodType<CheckIn>

export const appModeSchema = z.enum(APP_MODES)

export const SourceReferenceSchema = z.strictObject({
  id: z.enum(['goemotions', 'vnemolex', 'wiktionary', 'nrc-vad']),
  name: nonEmptyText,
  url: z.url({ protocol: /^https$/ }),
  license: nonEmptyText,
  attribution: nonEmptyText,
  limitations: nonEmptyText,
})

const placementSchema = z.discriminatedUnion('method', [
  z.strictObject({ method: z.literal('nrc'), zone: emotionZoneSchema }),
  z.strictObject({ method: z.literal('unplaced'), reason: z.literal('borderline') }),
])

export const EmotionDatasetSchema = z.strictObject({
  schemaVersion: z.literal(2),
  emotions: z.array(z.strictObject({
    id: nonEmptyText,
    labels: z.strictObject({ en: nonEmptyText, vi: nonEmptyText }),
    enSource: z.enum(['goemotions', 'nrc-only']),
    viSource: z.enum(['vnemolex', 'wiktionary']),
    viUrl: z.url({ protocol: /^https$/ }).optional(),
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
  }
}) satisfies z.ZodType<EmotionDataset>

export function validateEmotionDataset(input: unknown) {
  return EmotionDatasetSchema.safeParse(input)
}

export function validateCheckIn(input: unknown) {
  return checkInSchema.safeParse(input)
}
