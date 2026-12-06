import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { AboutView, DataControls, SourceNotes, StorageDetails } from '../features/about/AboutView'
import { DemoBadge, DemoControls } from '../features/demo/DemoControls'
import { DemoSession } from '../features/demo/demo-session'
import { toggleDemo } from '../features/demo/demo-controls'
import { WeeklyReport } from '../features/insights/WeeklyInsights'
import { getWeeklyInsights } from '../features/insights/weekly-insights'
import { SupportMenu } from '../features/support/SupportMenu'
import type { CheckIn } from '../types/checkin'
import { makeCheckIn } from './fixtures/check-in'

const monday = new Date(2026, 10, 30)
const friday = new Date(2026, 11, 4, 12)
const nextMonday = new Date(2026, 11, 7)
const checkIn: CheckIn = makeCheckIn({
  id: 'one', createdAt: monday.toISOString(), zone: 'heavy-quiet',
  emotionId: 'sad', context: { location: 'home' }, sleepHours: 8,
})

afterEach(() => vi.unstubAllGlobals())

describe('weekly insights', () => {
  it('renders bilingual observations, counts, context and sleep', () => {
    const summary = getWeeklyInsights([
      checkIn,
      { ...checkIn, id: 'two', createdAt: friday.toISOString(), zone: 'tense-active', sleepHours: undefined, context: { location: 'home', activity: 'rest' } },
      { ...checkIn, id: 'before', createdAt: new Date(monday.getTime() - 1).toISOString(), emotionId: 'anxious' },
      { ...checkIn, id: 'after', createdAt: nextMonday.toISOString(), emotionId: 'anxious' },
    ], friday)

    expect(summary.patterns.checkInCount).toBe(2)
    expect(summary.patterns.zoneCounts['heavy-quiet']).toBe(1)
    expect(summary.patterns.zoneCounts['tense-active']).toBe(1)
    expect(summary.patterns.sleepSummary.missingCount).toBe(1)
    const english = renderToStaticMarkup(<WeeklyReport language="en" summary={summary} />)
    const vietnamese = renderToStaticMarkup(<WeeklyReport language="vi" summary={summary} />)
    expect(english).toContain('Emotion words you selected this week')
    expect(english).toContain('<span>Sad</span><strong>2</strong>')
    expect(english).toContain('<span>Home</span><strong>2</strong>')
    expect(english).toContain('<dt>Average hours logged</dt><dd>8</dd>')
    expect(summary.hasReminder).toBe(false)
    expect(english).not.toMatch(/diagnos|symptom|caused|because|Anxious/)
    expect(vietnamese).toContain('<span>Buồn</span><strong>2</strong>')
    expect(vietnamese).toContain('<span>Nghỉ ngơi</span><strong>1</strong>')
  })

  it('shows a gentle reminder after three unpleasant days, using check-ins from before this week', () => {
    const days = ['2026-11-29', '2026-11-30', '2026-12-01'].map((localDate, index) => (
      { ...checkIn, id: localDate, localDate, createdAt: new Date(monday.getTime() + (index - 1) * 86_400_000).toISOString() }
    ))
    const summary = getWeeklyInsights(days, new Date(2026, 11, 2, 12))
    expect(summary.hasReminder).toBe(true)
    expect(renderToStaticMarkup(<WeeklyReport language="en" summary={summary} />))
      .toContain('You’ve logged unpleasant feelings on each of the last three days.')
    expect(renderToStaticMarkup(<WeeklyReport language="vi" summary={summary} />))
      .toContain('Bạn đã ghi nhận cảm xúc khó chịu trong ba ngày liên tiếp gần đây.')
  })

  it('renders an empty state without optional observations', () => {
    const summary = getWeeklyInsights([], friday)
    const markup = renderToStaticMarkup(<WeeklyReport language="en" summary={summary} />)
    expect(markup).toContain('No check-ins yet this week.')
    expect(markup).not.toMatch(/Sleep you recorded|Context you recorded|weekly-reminder/)
  })

  it('omits optional observations and reminders without supporting entries', () => {
    const summary = getWeeklyInsights([{ ...checkIn, context: {}, sleepHours: undefined }], friday)
    const markup = renderToStaticMarkup(<WeeklyReport language="en" summary={summary} />)
    expect(markup).toContain('Zones you selected this week')
    expect(markup).not.toMatch(/Sleep you recorded|Context you recorded|weekly-reminder/)
  })
})

describe('support, about and demo UI', () => {
  it('puts the Support control and view navigation in the app shell', () => {
    const markup = renderToStaticMarkup(<App />)
    expect(markup.indexOf('Hỗ trợ')).toBeLessThan(markup.indexOf('<main'))
    expect(markup).toContain('Tuần này')
    expect(markup).toContain('Giới thiệu')
    expect(markup).toContain('aria-current="page"')
  })

  it('renders callable numbers and non-clinical support copy', () => {
    const markup = renderToStaticMarkup(<SupportMenu language="en" />)
    for (const phone of ['000', '131114', '1300224636', '139276']) {
      expect(markup).toContain('href="tel:' + phone + '"')
    }
    expect(markup).toContain('Aboriginal and Torres Strait Islander people')
    expect(markup).toContain('It is not a clinical or diagnostic tool.')
  })

  it('identifies data sources, license limitations, and persistence status', () => {
    const markup = renderToStaticMarkup(<><StorageDetails language="en" status="not-persistent" /><SourceNotes language="en" /></>)
    expect(markup).toContain('IndexedDB')
    expect(markup).toContain('does not encrypt')
    expect(markup).toContain('Persistent storage is off.')
    for (const detail of ['GoEmotions', 'Apache-2.0', 'VnEmoLex', 'CC BY 4.0', 'Wiktionary', 'CC BY-SA', 'never its scores', 'Saif M. Mohammad at the National Research Council Canada']) {
      expect(markup).toContain(detail)
    }
    expect(renderToStaticMarkup(<StorageDetails language="vi" status="not-applicable" />))
      .toContain('bộ nhớ tạm')
  })

  it('keeps the demo label and discard action available and resets a demo session without personal reads', async () => {
    const personal = {
      getAll: vi.fn().mockRejectedValue(new Error('Unexpected personal read')),
      save: vi.fn(),
      remove: vi.fn(),
      clear: vi.fn(),
    }
    const access = vi.fn(() => { throw new Error('Unexpected IndexedDB access') })
    vi.stubGlobal('indexedDB', undefined)
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, get: access })
    const session = new DemoSession(personal)
    expect(await toggleDemo(session, friday)).toBe('demo')
    const original = session.repository
    const seeded = await original.getAll()
    expect(getWeeklyInsights(seeded, friday).patterns.checkInCount).toBe(4)
    await original.save(checkIn)
    const markup = renderToStaticMarkup(<>
      <DemoBadge mode={session.mode} language="en" />
      <DemoControls mode={session.mode} language="en" busy={false} onToggle={() => {}} />
    </>)
    expect(markup).toContain('class="demo-badge">Demo')
    expect(markup).toContain('Exit demo')
    expect(markup).toContain('cleared when you exit or reload')

    expect(await toggleDemo(session, friday)).toBe('local')
    await expect(original.getAll()).rejects.toThrow('demo session has ended')
    await toggleDemo(session, friday)
    await expect(session.repository.getAll()).resolves.toEqual(seeded)
    expect(personal.getAll).not.toHaveBeenCalled()
    expect(personal.save).not.toHaveBeenCalled()
    expect(personal.remove).not.toHaveBeenCalled()
    expect(access).not.toHaveBeenCalled()
  })
})

describe('About data controls and word sources', () => {
  const repository = { getAll: vi.fn(), save: vi.fn(), remove: vi.fn(), clear: vi.fn() }

  it('disables export and delete in demo mode with a note', () => {
    const html = renderToStaticMarkup(<DataControls language="en" mode="demo" repository={repository} />)
    expect(html).toContain('Export and delete are off in demo mode')
    expect(html.match(/<button type="button" disabled=""/g)).toHaveLength(2)
    expect(html).toContain('<dialog')
    expect(html).toContain('can’t be undone')
    expect(html).toContain('Export first')
    expect(repository.getAll).not.toHaveBeenCalled()
  })

  it('gives the About page one h1 and h2 sections in order', () => {
    const repository = { getAll: vi.fn(() => new Promise<CheckIn[]>(() => {})), save: vi.fn(), remove: vi.fn(), clear: vi.fn() }
    for (const [language, title] of [['en', 'About'], ['vi', 'Giới thiệu']] as const) {
      const html = renderToStaticMarkup(<AboutView language={language} mode="local" repository={repository} />)
      expect(html.match(/<h1>/g)).toHaveLength(1)
      expect(html).toContain(`<h1>${title}</h1>`)
      const outline = [...html.matchAll(/<(h[1-3])[^>]*>([^<]*)<\/h[1-3]>/g)].map(([, tag, text]) => `${tag}:${text}`)
      const copy = language === 'en'
        ? ['h1:About', 'h2:Where your data is', 'h3:Browser storage persistence', 'h2:Your data', 'h2:Delete all check-ins?', 'h2:Sources and limitations', 'h3:Vietnamese words']
        : ['h1:Giới thiệu', 'h2:Dữ liệu của bạn được lưu ở đâu?', 'h3:Lưu trữ lâu dài trong trình duyệt', 'h2:Dữ liệu của bạn', 'h2:Xóa tất cả các lần ghi nhận?', 'h2:Nguồn dữ liệu và giới hạn', 'h3:Từ tiếng Việt']
      expect(outline).toEqual(copy)
      expect(html).toContain(`<summary>${language === 'en' ? 'Show sources' : 'Xem nguồn'}</summary>`)
      expect(html).not.toMatch(/<summary>[^]*?<h[1-6][^]*?<\/summary>/)
    }
  })

  it('shows a sources h2 by default and a self-describing summary without it', () => {
    for (const [language, sources, show] of [['en', 'Sources and limitations', 'Show sources'], ['vi', 'Nguồn dữ liệu và giới hạn', 'Xem nguồn']] as const) {
      const withHeading = renderToStaticMarkup(<SourceNotes language={language} />)
      expect(withHeading).toContain(`<h2>${sources}</h2>`)
      expect(withHeading).toContain(`<summary>${show}</summary>`)

      const withoutHeading = renderToStaticMarkup(<SourceNotes language={language} showHeading={false} />)
      expect(withoutHeading).not.toContain('<h2')
      expect(withoutHeading).toContain(`<summary>${sources}</summary>`)
    }
  })

  it('links Wiktionary words and names VnEmoLex for the rest', () => {
    const html = renderToStaticMarkup(<SourceNotes language="vi" />)
    expect(html).toContain('Từ tiếng Việt')
    expect(html).toContain('href="https://en.wiktionary.org/wiki/vui_mừng">Vui mừng</a>')
    expect(html).toContain('Hào hứng <span lang="en">(VnEmoLex)</span>')
  })
})
