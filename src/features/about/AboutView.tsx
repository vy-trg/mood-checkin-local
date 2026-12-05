import { useEffect, useState } from 'react'
import { messages } from '../../i18n/messages'
import type { Language } from '../../i18n/messages'
import type { AppMode } from '../../types/app-mode'
import { getSourceReferences, getStoragePersistenceStatus } from './about-info'
import type { StoragePersistenceStatus } from './about-info'

export function SourceNotes({ language }: { language: Language }) {
  const copy = messages[language]
  return (
    <details className="source-notes">
      <summary>{copy.sources}</summary>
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
    </details>
  )
}

export function StorageDetails({ language, status }: { language: Language; status?: StoragePersistenceStatus }) {
  const copy = messages[language]
  return (
    <>
      <h1>{copy.storage.title}</h1>
      <p>{copy.privacy}</p>
      <h2>{copy.storage.persistLabel}</h2>
      <p role="status">{copy.storage[status ?? 'pending']}</p>
    </>
  )
}

export function AboutView({ language, mode }: { language: Language; mode: AppMode }) {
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
      <StorageDetails language={language} status={status} />
      <SourceNotes language={language} />
    </section>
  )
}
