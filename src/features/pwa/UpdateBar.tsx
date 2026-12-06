import { useRegisterSW } from 'virtual:pwa-register/react'
import { messages } from '../../i18n/messages'
import type { Language } from '../../i18n/messages'

export function UpdateBar({ language }: { language: Language }) {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()
  if (!needRefresh) return null
  const copy = messages[language]
  return (
    <div className="update-bar" role="status">
      <span>{copy.updateReady}</span>
      <span aria-hidden="true">·</span>
      <button type="button" className="quiet" onClick={() => void updateServiceWorker(true)}>{copy.updateReload}</button>
    </div>
  )
}
