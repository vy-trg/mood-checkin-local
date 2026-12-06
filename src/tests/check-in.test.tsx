import { IDBFactory } from 'fake-indexeddb'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { validateCheckIn } from '../domain/validation'
import { CheckInService, dataset, termsForZone, validateDraft, zones } from '../features/check-in/check-in-service'
import { TermPicker, ZoneChip, ZoneGrid } from '../features/check-in/CheckInFlow'
import { DemoSession } from '../features/demo/demo-session'
import { messages } from '../i18n/messages'
import { IndexedDBRepository } from '../storage/indexed-db'

const term = dataset.emotions.find(({ id }) => id === 'anxious')!
const date = new Date('2026-12-04T15:30:00.000Z')
const timezone = 'Australia/Brisbane'
const selection = { zone: 'tense-active', term, language: 'vi' } as const

afterEach(() => vi.unstubAllGlobals())

describe('bilingual check-in presentation', () => {
  it('shows the chosen zone name and description in the chip, in vi and en', () => {
    for (const language of ['vi', 'en'] as const) {
      const { name, description } = messages[language].zones['heavy-quiet']
      const markup = renderToStaticMarkup(<ZoneChip copy={messages[language]} zone="heavy-quiet" />)
      expect(markup).toContain('zone-chip heavy-quiet')
      expect(markup).toContain('<strong>' + name + '</strong> · ' + description)
    }
  })

  it('renders the default Vietnamese UI and both language controls', () => {
    const markup = renderToStaticMarkup(<App />)
    expect(markup).toContain(messages.vi.zoneTitle)
    expect(markup).toContain('Tiếng Việt')
    expect(markup).toContain('English')
    expect(markup).toContain(messages.vi.support)
  })

  it('renders all zone and term labels in the active language with the alternate term visible', () => {
    for (const language of ['vi', 'en'] as const) {
      const zoneMarkup = renderToStaticMarkup(<ZoneGrid copy={messages[language]} choose={() => {}} />)
      for (const zone of zones) {
        expect(zoneMarkup).toContain(messages[language].zones[zone].name)
        const { inZone, unplaced } = termsForZone(zone)
        expect(inZone.length + unplaced.length).toBeLessThanOrEqual(dataset.emotions.length)
      }

      const terms = renderToStaticMarkup(<TermPicker language={language} terms={[term]} choose={() => {}} />)
      expect(terms).toContain('<strong>' + term.labels[language] + '</strong>')
      expect(terms).toContain(language === 'vi' ? 'lang="en">Anxious' : 'lang="vi">Lo lắng')
    }
  })

  it('lists only words placed in the chosen zone, with unsure words separate', () => {
    const placed = (id: string, zone: 'bright-active' | 'heavy-quiet') =>
      ({ ...term, id, placement: { method: 'nrc', zone } } as const)
    const terms = [
      placed('bright', 'bright-active'),
      placed('heavy', 'heavy-quiet'),
      { ...term, id: 'borderline', placement: { method: 'unplaced', reason: 'borderline' } } as const,
    ]
    const { inZone, unplaced } = termsForZone('heavy-quiet', terms)
    expect(inZone.map(({ id }) => id)).toEqual(['heavy'])
    expect(unplaced.map(({ id }) => id)).toEqual(['borderline'])
  })

  it('names the lowercase English word used to place an inferred term', () => {
    const letDown = dataset.emotions.find(({ id }) => id === 'let-down')!
    expect(letDown.inferredFromEnglish).toBe(true)
    expect(renderToStaticMarkup(<TermPicker language="en" terms={[letDown]} choose={() => {}} />))
      .toContain('No exact English equivalent. Placed using “let down”.')
    expect(renderToStaticMarkup(<TermPicker language="vi" terms={[letDown]} choose={() => {}} />))
      .toContain('Tiếng Anh không có từ tương đương. Vị trí dựa trên từ “let down”.')
    expect(renderToStaticMarkup(<TermPicker language="en" terms={[term]} choose={() => {}} />))
      .not.toContain('No exact English equivalent')
  })

  it('places every bundled word in exactly one group', () => {
    const total = zones.reduce((sum, zone) => sum + termsForZone(zone).inZone.length, 0)
    expect(total + termsForZone('calm-quiet').unplaced.length).toBe(dataset.emotions.length)
  })
})

describe('check-in save', () => {
  it('validates a quick check-in without context and keeps the selected term and local date', () => {
    const result = validateDraft(selection, {}, date, timezone, 'one')
    expect(result.success).toBe(true)
    expect(result.data).toMatchObject({
      createdAt: '2026-12-04T15:30:00.000Z',
      localDate: '2026-12-05',
      timezone,
      datasetVersion: 2,
      emotionId: 'anxious',
      zone: 'tense-active',
      term: { text: 'Lo lắng', language: 'vi' },
      context: {},
    })
    expect(result.data?.sleepHours).toBeUndefined()
  })

  it('rejects fields that are no longer part of a check-in', () => {
    const result = validateDraft(selection, {}, date, timezone, 'one')
    if (!result.success) throw result.error
    for (const extra of [{ note: 'text' }, { selectedZone: 'calm-quiet' }, { contextTags: ['home'] }]) {
      expect(validateCheckIn({ ...result.data, ...extra }).success).toBe(false)
    }
    expect(validateCheckIn({ ...result.data, createdAt: 1 }).success).toBe(false)
  })

  it.each(['-1', '24.1', 'not a number'])('rejects invalid sleep hours (%s)', (sleep) => {
    const result = validateDraft(selection, { sleep }, date, timezone, 'one')
    expect(result.error?.issues[0]?.path).toEqual(['sleepHours'])
  })

  it.each(['0', '7.5', '24'])('keeps valid sleep and optional structured context (%s)', (sleep) => {
    const result = validateDraft({ ...selection, language: 'en' }, {
      sleep, location: 'home', activity: 'rest', companion: 'alone',
    }, date, timezone, 'one')
    expect(result.data).toMatchObject({
      term: { text: 'Anxious', language: 'en' },
      sleepHours: Number(sleep),
      context: { location: 'home', activity: 'rest', companion: 'alone' },
    })
    expect(validateDraft(selection, { location: 'Alone' }, date, timezone, 'one').success).toBe(false)
  })

  it('routes saves to the active store and requests persistence only on the first personal save', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    const persist = vi.fn().mockResolvedValue(false)
    vi.stubGlobal('navigator', { storage: { persist } })
    const service = new CheckInService(new DemoSession(new IndexedDBRepository()))
    const personal = service.session.repository
    const result = validateDraft(selection, { sleep: '7.5' }, date, timezone, 'one')
    if (!result.success) throw result.error

    const demo = await service.session.enterDemo([])
    await service.save(result.data)
    expect(persist).not.toHaveBeenCalled()
    await expect(demo.getAll()).resolves.toEqual([result.data])
    await expect(personal.getAll()).resolves.toEqual([])
    service.session.exitDemo()

    await service.save(result.data)
    await service.save({ ...result.data, id: 'two' })
    expect(persist).toHaveBeenCalledOnce()
    await expect(personal.getAll()).resolves.toEqual([result.data, { ...result.data, id: 'two' }])
  })

  it('saves on browsers without persistence support', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory())
    vi.stubGlobal('navigator', {})
    const service = new CheckInService()
    const result = validateDraft(selection, {}, date, timezone, 'one')
    if (!result.success) throw result.error
    await service.save(result.data)
    await expect(service.session.repository.getAll()).resolves.toEqual([result.data])
  })
})
