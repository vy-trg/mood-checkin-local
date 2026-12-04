import { z } from 'zod'
import { APP_MODES } from '../types/app-mode'
import type { CheckIn } from '../types/checkin'
import type { Emotion, EmotionRatings } from '../types/emotion'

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

export const checkInSchema = z.object({
  id: nonEmptyText,
  emotionId: nonEmptyText,
  createdAt: z.int(),
  contextTags: z.array(nonEmptyText).optional(),
  note: z.string().optional(),
}) satisfies z.ZodType<CheckIn>

export const appModeSchema = z.enum(APP_MODES)
