import data from '../../data/emotions.json'
import { EmotionDatasetSchema, validateCheckIn } from '../../domain/validation'
import type { Language } from '../../i18n/messages'
import { requestPersistence } from '../../storage/persistence'
import type { ContextField } from '../../types/checkin'
import type { EmotionDataset, EmotionZone } from '../../types/emotion'
import { DemoSession } from '../demo/demo-session'

export const dataset = EmotionDatasetSchema.parse(data)
export const zones = ['tense-active', 'bright-active', 'heavy-quiet', 'calm-quiet'] as const

type Term = EmotionDataset['emotions'][number]
export type ContextDraft = Partial<Record<ContextField, string>> & { sleep?: string }

export function termsForZone(
  zone: EmotionZone,
  terms: readonly Term[] = dataset.emotions,
): { inZone: Term[]; unplaced: Term[] } {
  const isUnplaced = ({ placement }: Term) => placement.method === 'unavailable'
    || (placement.method === 'two-source-mean' && placement.zoneMismatch)
  return {
    inZone: terms.filter((term) => !isUnplaced(term)
      && term.placement.method !== 'unavailable' && term.placement.zone === zone),
    unplaced: terms.filter(isUnplaced),
  }
}

export function localDateIn(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  return ['year', 'month', 'day']
    .map((part) => parts.find(({ type }) => type === part)?.value)
    .join('-')
}

export function validateDraft(
  selection: { zone: EmotionZone; term: Term; language: Language },
  draft: ContextDraft,
  date: Date,
  timezone: string,
  id: string,
) {
  const localDate = localDateIn(date, timezone)
  const { sleep, ...optionFields } = draft
  const context = Object.fromEntries(Object.entries(optionFields).filter(([, value]) => value))
  const contextTags = Object.values(context)

  return validateCheckIn({
    id,
    createdAt: date.toISOString(),
    localDate,
    timezone,
    datasetVersion: dataset.schemaVersion,
    emotionId: selection.term.id,
    emotion: { lexemeId: selection.term.id },
    selectedZone: selection.zone,
    selectedTerm: { text: selection.term.labels[selection.language], language: selection.language },
    context: contextTags.length ? context : undefined,
    contextTags: contextTags.length ? contextTags : undefined,
    sleepHours: sleep?.trim() ? Number(sleep) : undefined,
  })
}

export class CheckInService {
  readonly session: DemoSession
  private checkedFirstPersonalSave = false

  constructor(session = new DemoSession()) {
    this.session = session
  }

  async save(record: NonNullable<ReturnType<typeof validateDraft>['data']>): Promise<void> {
    const { mode, repository } = this.session
    const firstPersonalSave = mode === 'local' && !this.checkedFirstPersonalSave
      && (await repository.getAll()).length === 0
    await repository.save(record)
    if (mode === 'local' && !this.checkedFirstPersonalSave) {
      this.checkedFirstPersonalSave = true
      if (firstPersonalSave) void requestPersistence()
    }
  }
}
