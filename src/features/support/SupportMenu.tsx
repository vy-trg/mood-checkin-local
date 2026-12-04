import { useRef } from 'react'
import { messages } from '../../i18n/messages'
import type { Language } from '../../i18n/messages'
import { AUSTRALIAN_SUPPORT_RESOURCES } from './support-resources'

export function SupportMenu({ language }: { language: Language }) {
  const copy = messages[language]
  const menu = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)

  return (
    <details className="support" ref={menu} onKeyDown={(event) => {
      if (event.key === 'Escape' && menu.current?.open) {
        menu.current.open = false
        trigger.current?.focus()
      }
    }}>
      <summary ref={trigger}>{copy.support}</summary>
      <div className="support-panel">
        <p className="clinical-note">{copy.clinicalNote}</p>
        {AUSTRALIAN_SUPPORT_RESOURCES.map((resource) => (
          <div key={resource.id}>
            <a href={'tel:' + resource.phone.replaceAll(' ', '')}>{resource.name} <strong>{resource.phone}</strong></a>
            <p>{copy.supportDescriptions[resource.id]}</p>
          </div>
        ))}
      </div>
    </details>
  )
}
