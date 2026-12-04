import { afterEach, describe, expect, it, vi } from 'vitest'
import { requestPersistence } from '../storage/persistence'

afterEach(() => vi.unstubAllGlobals())

describe('requestPersistence', () => {
  it.each([undefined, {}, { persisted: async () => true }])(
    'returns false when persist is unsupported (%j)',
    async (storage) => {
      vi.stubGlobal('navigator', { storage })
      await expect(requestPersistence()).resolves.toBe(false)
    },
  )

  it('returns false without navigator', async () => {
    vi.stubGlobal('navigator', undefined)
    await expect(requestPersistence()).resolves.toBe(false)
  })

  it('skips the request when storage is already persistent', async () => {
    const persist = vi.fn()
    vi.stubGlobal('navigator', { storage: { persist, persisted: async () => true } })
    await expect(requestPersistence()).resolves.toBe(true)
    expect(persist).not.toHaveBeenCalled()
  })

  it.each([true, false])('returns the permission decision (%s)', async (granted) => {
    const storage = {
      persisted: async () => false,
      persist: vi.fn(async function (this: StorageManager) {
        expect(this).toBe(storage)
        return granted
      }),
    }
    vi.stubGlobal('navigator', { storage })
    await expect(requestPersistence()).resolves.toBe(granted)
    expect(storage.persist).toHaveBeenCalledOnce()
  })

  it('requests persistence when persisted is unavailable', async () => {
    vi.stubGlobal('navigator', { storage: { persist: async () => true } })
    await expect(requestPersistence()).resolves.toBe(true)
  })

  it('handles a rejected request', async () => {
    vi.stubGlobal('navigator', { storage: { persist: vi.fn().mockRejectedValue(new Error('Denied')) } })
    await expect(requestPersistence()).resolves.toBe(false)
  })

  it('handles a thrown persisted check', async () => {
    const persist = vi.fn()
    vi.stubGlobal('navigator', { storage: {
      persist,
      persisted() { throw new Error('Unavailable') },
    } })
    await expect(requestPersistence()).resolves.toBe(false)
    expect(persist).not.toHaveBeenCalled()
  })

  it('handles a throwing storage getter', async () => {
    vi.stubGlobal('navigator', {
      get storage() { throw new Error('Unavailable') },
    })
    await expect(requestPersistence()).resolves.toBe(false)
  })
})
