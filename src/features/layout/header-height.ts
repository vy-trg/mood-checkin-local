import { useEffect } from 'react'
import type { RefObject } from 'react'

// Publishes the sticky header's height as --header-h so other sticky elements can sit below it.
export function observeHeaderHeight(header: HTMLElement, root: HTMLElement) {
  const update = () => root.style.setProperty('--header-h', header.getBoundingClientRect().height + 'px')
  update()
  const observer = new ResizeObserver(update)
  observer.observe(header)
  return () => observer.disconnect()
}

export function useHeaderHeight(header: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!header.current) return
    return observeHeaderHeight(header.current, document.documentElement)
  }, [header])
}
