import { messages } from '../../i18n/messages'
import type { Language } from '../../i18n/messages'
import type { AppMode } from '../../types/app-mode'

export function DemoBadge({ mode, language }: { mode: AppMode; language: Language }) {
  return mode === 'demo' ? <span className="demo-badge">{messages[language].demo}</span> : null
}

export function DemoControls({ mode, language, busy, onToggle }: {
  mode: AppMode
  language: Language
  busy: boolean
  onToggle: () => void
}) {
  const copy = messages[language]
  return (
    <div className="mode-bar">
      <span>{mode === 'demo' ? copy.demoNote : copy.local}</span>
      <button type="button" className="quiet" disabled={busy} onClick={onToggle}>
        {mode === 'demo' ? copy.exitDemo : copy.tryDemo}
      </button>
    </div>
  )
}
