import { afterEach, expect, it, vi } from 'vitest'
import { observeHeaderHeight } from '../features/layout/header-height'

afterEach(() => vi.unstubAllGlobals())

it('sets --header-h from the header height and updates it on resize', () => {
  let height = 68
  let onResize = () => {}
  const disconnect = vi.fn()
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { onResize = callback }
    observe() {}
    disconnect = disconnect
  })
  const header = { getBoundingClientRect: () => ({ height }) } as HTMLElement
  const values: Record<string, string> = {}
  const root = { style: { setProperty: (name: string, value: string) => { values[name] = value } } } as unknown as HTMLElement

  const stop = observeHeaderHeight(header, root)
  expect(values['--header-h']).toBe('68px')
  height = 112
  onResize()
  expect(values['--header-h']).toBe('112px')
  stop()
  expect(disconnect).toHaveBeenCalled()
})
