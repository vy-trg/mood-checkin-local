import { useEffect, useRef, useState } from 'react'
import type { AppMode } from './types/app-mode'
import { messages } from './i18n/messages'
import type { Language } from './i18n/messages'
import { AboutView, SourceNotes } from './features/about/AboutView'
import { CheckInFlow } from './features/check-in/CheckInFlow'
import { CheckInService } from './features/check-in/check-in-service'
import { DemoBadge, DemoControls } from './features/demo/DemoControls'
import { toggleDemo } from './features/demo/demo-controls'
import { WeeklyInsights } from './features/insights/WeeklyInsights'
import { useHeaderHeight } from './features/layout/header-height'
import { UpdateBar } from './features/pwa/UpdateBar'
import { SupportMenu } from './features/support/SupportMenu'
import './App.css'

const views = ['checkIn', 'insights', 'about'] as const

function App() {
  const [language, setLanguage] = useState<Language>('vi')
  const [view, setView] = useState<(typeof views)[number]>('checkIn')
  const [mode, setMode] = useState<AppMode>('local')
  const [service] = useState(() => new CheckInService())
  const [busy, setBusy] = useState(false)
  const [demoError, setDemoError] = useState(false)
  const copy = messages[language]
  const header = useRef<HTMLElement>(null)
  useHeaderHeight(header)

  useEffect(() => { document.documentElement.lang = language }, [language])

  async function changeMode() {
    setDemoError(false)
    setBusy(true)
    try {
      const nextMode = await toggleDemo(service.session, new Date())
      setMode(nextMode)
      if (nextMode === 'local') setView('checkIn')
    } catch {
      setDemoError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <UpdateBar language={language} />
      <header className="site-header" ref={header}>
        <div className="header-inner">
          <div className="wordmark"><span className="brand-mark" aria-hidden="true" />{copy.brand}</div>
          <div className="header-actions">
            <DemoBadge mode={mode} language={language} />
            <div className="languages" role="group" aria-label={copy.language}>
              <button type="button" lang="vi" aria-pressed={language === 'vi'} onClick={() => setLanguage('vi')}>Tiếng Việt</button>
              <button type="button" lang="en" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
            </div>
            <SupportMenu language={language} />
          </div>
        </div>
      </header>
      <main className="workspace">
        <nav className="view-nav" aria-label={copy.nav}>
          {views.map((target) => (
            <button className="quiet" type="button" key={target} disabled={busy}
              aria-current={target === view ? 'page' : undefined} onClick={() => setView(target)}>
              {copy[target]}
            </button>
          ))}
        </nav>
        <DemoControls mode={mode} language={language} busy={busy} onToggle={() => void changeMode()} />
        {demoError && <p className="mode-message" role="alert">{copy.demoError}</p>}
        <div hidden={view !== 'checkIn'}>
          <CheckInFlow key={mode} language={language} mode={mode} service={service} onBusy={setBusy}
            sourceNotes={<SourceNotes language={language} showHeading={false} />} />
        </div>
        {view === 'insights' && <WeeklyInsights key={mode} language={language} repository={service.session.repository} />}
        {view === 'about' && <AboutView key={mode} language={language} mode={mode} repository={service.session.repository} />}
      </main>
    </>
  )
}

export default App
