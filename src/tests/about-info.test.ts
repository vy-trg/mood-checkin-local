import { afterEach, expect, it, vi } from 'vitest'
import sources from '../data/sources.json'
import { getAboutInfo, getStoragePersistenceStatus } from '../features/about/about-info'

afterEach(() => vi.unstubAllGlobals())

it('surfaces bundled attribution, licenses and limitations along with local storage copy', async () => {
  vi.stubGlobal('navigator', undefined)
  const about = await getAboutInfo()
  expect(about.sources).toEqual(sources)
  expect(about.sources.find(({ id }) => id === 'nrc-vad')).toMatchObject({
    license: expect.stringContaining('non-commercial'),
    limitations: expect.stringContaining('no NRC VAD rows or derived scores'),
  })
  expect(about.storage.personal).toContain('IndexedDB')
  expect(about.storage.personal).toContain('does not encrypt')
  expect(about.storage.persistenceStatus).toBe('unsupported')

  about.sources.splice(0)
  expect((await getAboutInfo()).sources).toEqual(sources)
})

it.each([[true, 'persistent'], [false, 'not-persistent']])(
  'reports an observed persistence value (%s) without requesting it',
  async (value, status) => {
    const persist = vi.fn()
    const persisted = vi.fn().mockResolvedValue(value)
    vi.stubGlobal('navigator', { storage: { persisted, persist } })
    const { storage } = await getAboutInfo()
    expect(storage.persistenceStatus).toBe(status)
    expect(storage.persistenceDescription).toContain(value ? 'enabled' : 'off')
    expect(persisted).toHaveBeenCalledOnce()
    expect(persist).not.toHaveBeenCalled()
  },
)

it('distinguishes unsupported and failed persistence checks', async () => {
  vi.stubGlobal('navigator', { storage: {} })
  await expect(getStoragePersistenceStatus()).resolves.toBe('unsupported')
  vi.stubGlobal('navigator', { storage: { persisted: vi.fn().mockRejectedValue(new Error('Blocked')) } })
  await expect(getStoragePersistenceStatus()).resolves.toBe('unknown')
})

it('explains demo storage without reading the browser persistence status', async () => {
  const access = vi.fn(() => { throw new Error('Storage must not be accessed') })
  vi.stubGlobal('navigator', { get storage() { return access() } })
  const { storage } = await getAboutInfo('demo')
  expect(storage.persistenceStatus).toBe('not-applicable')
  expect(storage.persistenceDescription).toContain('discarded')
  expect(access).not.toHaveBeenCalled()
})
