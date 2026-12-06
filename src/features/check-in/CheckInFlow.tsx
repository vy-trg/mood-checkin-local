import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { messages, otherLanguage } from '../../i18n/messages'
import type { Language, Messages } from '../../i18n/messages'
import { CONTEXT_OPTIONS } from '../../types/checkin'
import type { AppMode } from '../../types/app-mode'
import type { EmotionDataset, EmotionZone } from '../../types/emotion'
import { termsForZone, validateDraft, zones } from './check-in-service'
import type { CheckInService, ContextDraft } from './check-in-service'
import './check-in.css'

type Term = EmotionDataset['emotions'][number]
type Selection = { zone: EmotionZone; term: Term; language: Language }

export function ZoneGrid({ copy, choose }: { copy: Messages; choose: (zone: EmotionZone) => void }) {
  return (
    <div className="zone-map">
      <div className="energy"><span>{copy.high}</span><span>{copy.low}</span></div>
      <div className="zone-grid">
        {zones.map((zone) => (
          <button key={zone} type="button" className={'zone ' + zone} onClick={() => choose(zone)}>
            <span className="zone-mark" aria-hidden="true" />
            <strong>{copy.zones[zone].name}</strong>
            <span>{copy.zones[zone].description}</span>
          </button>
        ))}
      </div>
      <div className="valence"><span>{copy.unpleasant}</span><span>{copy.pleasant}</span></div>
    </div>
  )
}

export function ZoneChip({ copy, zone }: { copy: Messages; zone: EmotionZone }) {
  return (
    <p className={'zone-chip ' + zone}>
      <span className="zone-mark" aria-hidden="true" />
      <strong>{copy.zones[zone].name}</strong> · {copy.zones[zone].description}
    </p>
  )
}

export function TermPicker({ language, terms, choose }: {
  language: Language
  terms: readonly Term[]
  choose: (term: Term) => void
}) {
  const copy = messages[language]
  const alternate = otherLanguage(language)
  return (
    <div className="term-list">
      {terms.map((term) => (
        <button className="term" key={term.id} type="button" onClick={() => choose(term)}>
          <strong>{term.labels[language]}</strong>
          <span lang={alternate}>{term.labels[alternate]}</span>
          {term.inferredFromEnglish
            && <small>{copy.inferred.replace('{en}', term.labels.en.toLowerCase())}</small>}
        </button>
      ))}
    </div>
  )
}

export function CheckInFlow({ language, mode, service, onBusy, sourceNotes }: {
  language: Language
  mode: AppMode
  service: CheckInService
  onBusy: (busy: boolean) => void
  sourceNotes: ReactNode
}) {
  const copy = messages[language]
  const [zone, setZone] = useState<EmotionZone>()
  const [selection, setSelection] = useState<Selection>()
  const [draft, setDraft] = useState<ContextDraft>({})
  const [error, setError] = useState<'sleepInvalid' | 'saveError'>()
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const contextPanel = useRef<HTMLDetailsElement>(null)
  const groups = zone ? termsForZone(zone) : undefined
  const sleepInput = useRef<HTMLInputElement>(null)
  const saveLock = useRef(false)
  const step = saved ? 3 : selection ? 2 : zone ? 1 : 0

  useEffect(() => {
    if (step > 0) heading.current?.focus()
  }, [step])

  useEffect(() => {
    if (error === 'sleepInvalid' && !saving) sleepInput.current?.focus()
  }, [error, saving])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selection || saveLock.current) return

    saveLock.current = true
    setError(undefined)
    setSaving(true)
    onBusy(true)
    try {
      const result = validateDraft(selection, draft, new Date(),
        Intl.DateTimeFormat().resolvedOptions().timeZone, crypto.randomUUID())
      if (!result.success) {
        const invalidSleep = result.error.issues.some(({ path }) => path[0] === 'sleepHours')
        setError(invalidSleep ? 'sleepInvalid' : 'saveError')
        if (invalidSleep && contextPanel.current) contextPanel.current.open = true
        return
      }
      await service.save(result.data)
      setSaved(true)
    } catch {
      setError('saveError')
    } finally {
      saveLock.current = false
      setSaving(false)
      onBusy(false)
    }
  }

  return (
    <section className="flow" aria-labelledby="flow-title">
      <ol className="steps" aria-label={copy.progress}>
        {copy.steps.map((label, index) => (
          <li key={index} aria-current={index === step ? 'step' : undefined} data-complete={index < step}>
            <span>{label}</span>
          </li>
        ))}
      </ol>
      {saved ? (
        <div className="stage saved-stage">
          <div className="saved-mark" aria-hidden="true">✓</div>
          <h1 id="flow-title" tabIndex={-1} ref={heading}>{copy.savedTitle}</h1>
          <p>{mode === 'demo' ? copy.savedDemo : copy.savedLocal}</p>
          <button className="primary" type="button" onClick={() => {
            setSaved(false)
            setZone(undefined)
            setSelection(undefined)
            setDraft({})
          }}>{copy.again}</button>
        </div>
      ) : (
        <div className="stage" key={step}>
          <h1 id="flow-title" tabIndex={-1} ref={heading}>
            {[copy.zoneTitle, copy.termTitle, copy.contextTitle][step]}
          </h1>
          <p>{[copy.zoneIntro, copy.termIntro, copy.contextIntro][step]}</p>
          {!zone && <ZoneGrid copy={copy} choose={setZone} />}
          {zone && !selection && groups && (
            <>
              <ZoneChip copy={copy} zone={zone} />
              <TermPicker language={language} terms={groups.inZone} choose={(term) => setSelection({ zone, term, language })} />
              {groups.unplaced.length > 0 && (
                <>
                  <h2>{copy.unplacedHeading}</h2>
                  <TermPicker language={language} terms={groups.unplaced} choose={(term) => setSelection({ zone, term, language })} />
                </>
              )}
              {sourceNotes}
              <button className="quiet" type="button" onClick={() => setZone(undefined)}>{copy.back}</button>
            </>
          )}
          {selection && (
            <form onSubmit={save} noValidate>
              <div className={'selection ' + selection.zone}>
                <span>{copy.zones[selection.zone].name}</span>
                <strong>{selection.term.labels[language]}</strong>
              </div>
              <details className="context" ref={contextPanel}>
                <summary>{copy.openContext}</summary>
                <fieldset disabled={saving}>
                  {Object.entries(CONTEXT_OPTIONS).map(([key, options]) => {
                    const field = key as keyof typeof CONTEXT_OPTIONS
                    return (
                      <label key={field}>{copy.fields[field]}
                        <select value={draft[field] ?? ''} onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}>
                          <option value="">{copy.none}</option>
                          {options.map((option) => <option key={option} value={option}>{copy.options[option]}</option>)}
                        </select>
                      </label>
                    )
                  })}
                  <label>{copy.fields.sleep}
                    <input ref={sleepInput} type="number" inputMode="decimal" min="0" max="24" step="any"
                      value={draft.sleep ?? ''} aria-invalid={error === 'sleepInvalid' || undefined}
                      aria-describedby={error === 'sleepInvalid' ? 'sleep-error' : undefined}
                      onChange={(event) => {
                        setDraft({ ...draft, sleep: event.target.validity.badInput ? 'NaN' : event.target.value })
                        if (error === 'sleepInvalid') setError(undefined)
                      }} />
                  </label>
                  {error === 'sleepInvalid' && <p id="sleep-error" role="alert">{copy.sleepInvalid}</p>}
                </fieldset>
              </details>
              {error === 'saveError' && <p role="alert">{copy.saveError}</p>}
              <div className="form-actions">
                <button className="quiet" disabled={saving} type="button" onClick={() => {
                  setSelection(undefined)
                  setError(undefined)
                }}>{copy.back}</button>
                <button className="primary" disabled={saving} type="submit">{saving ? copy.saving : copy.save}</button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  )
}
