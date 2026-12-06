import { useEffect, useRef, useState } from 'react'
import { messages } from '../../i18n/messages'
import type { Language } from '../../i18n/messages'
import type { AppMode } from '../../types/app-mode'
import type { CheckInRepository } from '../../types/checkin'
import { dataset } from '../check-in/check-in-service'
import { buildCheckInExport } from './export-checkins'
import { getSourceReferences, getStoragePersistenceStatus } from './about-info'
import type { StoragePersistenceStatus } from './about-info'

export function SourceNotes({ language, showHeading = true }: { language: Language; showHeading?: boolean }) {
  const copy = messages[language]
  return (
    <>
      {showHeading && <h2>{copy.sources}</h2>}
      <details className="source-notes">
        <summary>{showHeading ? copy.showSources : copy.sources}</summary>
        <p>{copy.unrated}</p>
        <ul className="source-list" lang="en">
          {getSourceReferences().map((source) => (
            <li key={source.id}>
              <a href={source.url}><strong>{source.name}</strong></a>
              <p>{source.license}</p><p>{source.attribution}</p><p>{source.limitations}</p>
            </li>
          ))}
        </ul>
        <p lang="en">
          This application makes use of the{' '}
          <a href="https://saifmohammad.com/WebPages/nrc-vad.html">NRC Valence, Arousal, and Dominance Lexicon</a>,
          created by Saif M. Mohammad at the National Research Council Canada.
        </p>
        <h3>{copy.viWords.title}</h3>
        <ul className="source-list" lang="vi">
          {dataset.emotions.map((emotion) => (
            <li key={emotion.id}>
              {emotion.viUrl
                ? <a href={emotion.viUrl}>{emotion.labels.vi}</a>
                : <>{emotion.labels.vi} <span lang="en">({emotion.viSource === 'vnemolex' ? copy.viWords.vnemolex : 'Wiktionary'})</span></>}
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}

export function StorageDetails({ language, status }: { language: Language; status?: StoragePersistenceStatus }) {
  const copy = messages[language]
  return (
    <>
      <h2>{copy.storage.title}</h2>
      <p>{copy.privacy}</p>
      <h3>{copy.storage.persistLabel}</h3>
      <p role="status">{copy.storage[status ?? 'pending']}</p>
    </>
  )
}

type DataStatus = 'exportDone' | 'exportError' | 'deleted' | 'deleteError'

function downloadExport(repository: CheckInRepository): Promise<void> {
  return repository.getAll().then((checkIns) => {
    const { filename, json } = buildCheckInExport(checkIns, new Date())
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    // Revoke on the next task so the browser has started the download first.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  })
}

export function DataControls({ language, mode, repository }: { language: Language; mode: AppMode; repository: CheckInRepository }) {
  const copy = messages[language].yourData
  const dialog = useRef<HTMLDialogElement>(null)
  const [count, setCount] = useState<number>()
  const [status, setStatus] = useState<DataStatus>()
  const [busy, setBusy] = useState(false)
  const demo = mode === 'demo'

  useEffect(() => {
    if (demo) return
    let active = true
    repository.getAll().then(
      (records) => { if (active) setCount(records.length) },
      () => { if (active) setCount(undefined) },
    )
    return () => { active = false }
  }, [demo, repository])

  const exportCheckIns = async () => {
    try {
      await downloadExport(repository)
      setStatus('exportDone')
    } catch {
      setStatus('exportError')
    }
  }

  const deleteAll = async () => {
    setBusy(true)
    try {
      await repository.clear()
      setCount(0)
      setStatus('deleted')
    } catch {
      setStatus('deleteError')
    } finally {
      setBusy(false)
      dialog.current?.close()
    }
  }

  return (
    <>
      <h2>{copy.title}</h2>
      {demo && <p>{copy.demoDisabled}</p>}
      <div className="data-actions">
        <button type="button" disabled={demo} onClick={() => void exportCheckIns()}>{copy.export}</button>
        <button type="button" disabled={demo || !count} onClick={() => dialog.current?.showModal()}>{copy.delete}</button>
      </div>
      {!demo && count === 0 && <p>{copy.deleteEmpty}</p>}
      <p role="status">{status && copy[status]}</p>
      <dialog ref={dialog} aria-labelledby="delete-title" aria-describedby="delete-body">
        <h2 id="delete-title">{copy.confirmTitle}</h2>
        <p id="delete-body">{copy.confirmBody}</p>
        <div className="data-actions">
          <button type="button" onClick={() => void exportCheckIns()}>{copy.exportFirst}</button>
          <button type="button" autoFocus onClick={() => dialog.current?.close()}>{copy.cancel}</button>
          <button type="button" disabled={busy} onClick={() => void deleteAll()}>{copy.confirmDelete}</button>
        </div>
      </dialog>
    </>
  )
}

export function AboutView({ language, mode, repository }: { language: Language; mode: AppMode; repository: CheckInRepository }) {
  const copy = messages[language]
  const [status, setStatus] = useState<StoragePersistenceStatus>()

  useEffect(() => {
    let active = true
    void getStoragePersistenceStatus(mode).then((result) => {
      if (active) setStatus(result)
    })
    return () => { active = false }
  }, [mode])

  return (
    <section className="flow overview">
      <h1>{copy.about}</h1>
      <p>{copy.aboutIntro}</p>
      <p>{copy.clinicalNote}</p>
      <StorageDetails language={language} status={status} />
      <DataControls language={language} mode={mode} repository={repository} />
      <SourceNotes language={language} />
    </section>
  )
}
