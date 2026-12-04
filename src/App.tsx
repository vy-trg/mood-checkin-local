import { useEffect, useState } from 'react'
import type { AppMode } from './types/app-mode'
import { messages } from './i18n/messages'
import type { Language } from './i18n/messages'
import { CheckInFlow } from './features/check-in/CheckInFlow'
import { CheckInService } from './features/check-in/check-in-service'
import { AUSTRALIAN_SUPPORT_RESOURCES } from './features/support/support-resources'
import sources from './data/sources.json'

function App() {
  const [language, setLanguage] = useState<Language>('vi')
  const [mode, setMode] = useState<AppMode>('local')
  const [service] = useState(() => new CheckInService())
  const [busy, setBusy] = useState(false)
  const [demoError, setDemoError] = useState(false)
  const copy = messages[language]

  useEffect(() => { document.documentElement.lang = language }, [language])

  async function toggleMode() {
    setDemoError(false)
    if (mode === 'demo') {
      service.session.exitDemo()
      setMode('local')
      return
    }
    setBusy(true)
    try {
      await service.session.enterDemo()
      setMode('demo')
    } catch {
      setDemoError(true)
    } finally {
      setBusy(false)
    }
  }

  const sourceNotes = (
    <details className="source-notes">
      <summary>{copy.sources}</summary>
      <p>{copy.unrated}</p>
      <ul lang="en">{sources.map((source) => (
        <li key={source.id}><strong>{source.name}</strong><p>{source.license}</p>
          <p>{source.attribution}</p><p>{source.limitations}</p><a href={source.url}>{source.name}</a>
        </li>
      ))}</ul>
    </details>
  )

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="wordmark"><span className="brand-mark" aria-hidden="true" />{copy.brand}</div>
          <div className="header-actions">
            <div className="languages" role="group" aria-label={copy.language}>
              <button type="button" lang="vi" aria-pressed={language === 'vi'} onClick={() => setLanguage('vi')}>Tiếng Việt</button>
              <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
            </div>
            <details className="support">
              <summary>{copy.support}</summary>
              <div className="support-panel">
                {AUSTRALIAN_SUPPORT_RESOURCES.map((resource) => (
                  <div key={resource.id}>
                    <a href={'tel:' + resource.phone.replaceAll(' ', '')}>{resource.name} <strong>{resource.phone}</strong></a>
                    <p>{copy.supportDescriptions[resource.id]}</p>
                  </div>
                ))}
              </div>
            </details>
          </div>
        </div>
      </header>
      <main className="workspace">
        <div className="mode-bar">
          <span>{copy[mode]}</span>
          <button type="button" className="quiet" disabled={busy} onClick={() => void toggleMode()}>
            {mode === 'local' ? copy.tryDemo : copy.exitDemo}
          </button>
        </div>
        {mode === 'demo' && <p className="mode-message" role="status">{copy.demoNote}</p>}
        {demoError && <p className="mode-message" role="alert">{copy.demoError}</p>}
        <CheckInFlow key={mode} language={language} mode={mode} service={service} onBusy={setBusy} sourceNotes={sourceNotes} />
        <footer>
          <details><summary>{copy.about}</summary><p>{copy.privacy}</p>{sourceNotes}</details>
        </footer>
      </main>
    </>
  )
}

export default App
