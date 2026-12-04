import { useEffect, useState } from 'react'
import { messages } from '../../i18n/messages'
import type { Language } from '../../i18n/messages'
import type { CheckInRepository } from '../../types/checkin'
import { dataset, zones } from '../check-in/check-in-service'
import { getWeeklyInsights } from './weekly-insights'

type WeeklySummary = ReturnType<typeof getWeeklyInsights>
type Counts = Array<{ value: string; label: string; count: number }>

function CountList({ items, number }: { items: Counts; number: Intl.NumberFormat }) {
  return (
    <ul className="count-list">
      {items.map(({ value, label, count }) => <li key={value}><span>{label}</span><strong>{number.format(count)}</strong></li>)}
    </ul>
  )
}

export function WeeklyReport({ language, summary }: { language: Language; summary: WeeklySummary }) {
  const copy = messages[language]
  const text = copy.weekly
  const { patterns, window, hasReminder } = summary
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium' })
  const contextNames: Readonly<Record<string, string>> = { ...copy.options, ...text.legacyContext }
  const range = date.formatRange(window.startInclusive, window.endExclusive - 1)

  return (
    <section className="flow overview">
      <h1>{text.title}</h1>
      <p>{range}</p>
      {patterns.checkInCount === 0 ? <p>{text.empty}</p> : (
        <>
          <p className="weekly-total"><strong>{number.format(patterns.checkInCount)}</strong> {text.count}</p>
          <h2>{text.zones}</h2>
          <ul className="weekly-zones">
            {zones.map((zone) => (
              <li className={zone} key={zone}>
                <span>{copy.zones[zone].name}</span><strong>{number.format(patterns.zoneCounts[zone])}</strong>
              </li>
            ))}
          </ul>
          <h2>{text.emotions}</h2>
          <CountList number={number} items={patterns.emotionCounts.map(({ value, count }) => ({
            value, label: dataset.emotions.find(({ id }) => id === value)?.labels[language] ?? value,
            count,
          }))} />
          {patterns.contextTagCounts.length > 0 && (
            <>
              <h2>{text.context}</h2>
              <CountList number={number} items={patterns.contextTagCounts.map(({ value, count }) => ({
                value, label: Object.hasOwn(contextNames, value) ? contextNames[value] : value, count,
              }))} />
            </>
          )}
          {patterns.sleepSummary.averageHours !== null && (
            <>
              <h2>{text.sleep}</h2>
              <dl className="sleep-summary">
                <dt>{text.average}</dt><dd>{number.format(patterns.sleepSummary.averageHours)}</dd>
                <dt>{text.common}</dt><dd>{new Intl.ListFormat(language).format(patterns.sleepSummary.mostCommonHours.map((hours) => number.format(hours)))}</dd>
                <dt>{text.missing}</dt><dd>{number.format(patterns.sleepSummary.missingCount)}</dd>
              </dl>
            </>
          )}
          {hasReminder && <aside className="weekly-reminder">{text.reminder}</aside>}
        </>
      )}
    </section>
  )
}

export function WeeklyInsights({ language, repository }: { language: Language; repository: CheckInRepository }) {
  const copy = messages[language]
  const [state, setState] = useState<WeeklySummary | 'error' | 'loading'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    void repository.getAll().then(
      (records) => { if (active) setState(getWeeklyInsights(records, new Date())) },
      () => { if (active) setState('error') },
    )
    return () => { active = false }
  }, [repository, attempt])

  if (typeof state !== 'string') return <WeeklyReport language={language} summary={state} />
  return (
    <section className="flow overview">
      <h1>{copy.weekly.title}</h1>
      {state === 'loading' ? <p role="status">{copy.loading}</p> : (
        <>
          <p role="alert">{copy.weekly.loadError}</p>
          <button type="button" className="quiet" onClick={() => {
            setState('loading')
            setAttempt((value) => value + 1)
          }}>{copy.retry}</button>
        </>
      )}
    </section>
  )
}
