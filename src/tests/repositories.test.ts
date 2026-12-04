import { IDBDatabase, IDBFactory, IDBObjectStore, IDBVersionChangeEvent } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IndexedDBRepository } from '../storage/indexed-db'
import { MemoryRepository } from '../storage/memory-repository'
import type { CheckIn } from '../types/checkin'

const dbName = 'mood-checkin-local'
const checkIn = {
  id: 'calm-1',
  emotionId: 'calm',
  createdAt: 1796256000000,
  localDate: '2026-12-03',
  selectedZone: 'calm-quiet',
  emotion: { lexemeId: 'calm' },
  contextTags: ['home'],
} satisfies CheckIn

function resultOf<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe.each([IndexedDBRepository, MemoryRepository])('%s contract', (Repository) => {
  it('reads empty storage, upserts records, orders by ID, and removes records', async () => {
    const repository = new Repository()
    await expect(repository.getAll()).resolves.toEqual([])
    const earlierKey = { id: 'A', emotionId: 'sad', createdAt: checkIn.createdAt + 1 }
    await Promise.all([repository.save(checkIn), repository.save(earlierKey)])
    await expect(repository.getAll()).resolves.toEqual([earlierKey, checkIn])

    const updated = { ...checkIn, note: 'Updated' }
    await repository.save(updated)
    await expect(repository.getAll()).resolves.toEqual([earlierKey, updated])
    await repository.remove('missing')
    await repository.remove(checkIn.id)
    await expect(repository.getAll()).resolves.toEqual([earlierKey])
  })

  it('snapshots caller data and returns independent copies', async () => {
    const input = structuredClone(checkIn)
    const repository = new Repository()
    const save = repository.save(input)
    input.emotion.lexemeId = 'changed'
    input.contextTags.push('changed')
    await save

    const firstRead = await repository.getAll()
    expect(firstRead).toEqual([checkIn])
    firstRead[0].note = 'changed again'
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })
})

describe('IndexedDBRepository', () => {
  it('opens lazily, reuses the connection, and creates the v1 schema', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const repository = new IndexedDBRepository()
    expect(open).not.toHaveBeenCalled()
    await Promise.all([repository.save(checkIn), repository.getAll()])
    expect(open).toHaveBeenCalledExactlyOnceWith(dbName, 1)

    const db = await resultOf(indexedDB.open(dbName))
    try {
      expect(db.version).toBe(1)
      expect(Array.from(db.objectStoreNames)).toEqual(['checkins', 'settings'])
      const transaction = db.transaction(['checkins', 'settings'])
      const checkIns = transaction.objectStore('checkins')
      expect(checkIns.keyPath).toBe('id')
      expect(transaction.objectStore('settings').keyPath).toBe('key')
      expect(Array.from(checkIns.indexNames)).toEqual(['createdAt', 'emotion.lexemeId', 'localDate', 'selectedZone'])
      for (const keyPath of checkIns.indexNames) {
        expect(checkIns.index(keyPath)).toMatchObject({ unique: false, keyPath })
      }
      await expect(resultOf(checkIns.index('emotion.lexemeId').get('calm'))).resolves.toEqual(checkIn)
    } finally {
      db.close()
    }
  })

  it('reads existing records through a new repository instance', async () => {
    await new IndexedDBRepository().save(checkIn)
    await expect(new IndexedDBRepository().getAll()).resolves.toEqual([checkIn])
  })

  it('rejects request errors and rolls back the failed write', async () => {
    const repository = new IndexedDBRepository()
    await repository.save(checkIn)
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (this: IDBObjectStore) {
      return this.add({ ...checkIn, note: 'Duplicate' })
    })
    await expect(repository.save(checkIn)).rejects.toMatchObject({ name: 'ConstraintError' })
    put.mockRestore()
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })

  it('rejects a write aborted after its request succeeds', async () => {
    const repository = new IndexedDBRepository()
    const originalPut = IDBObjectStore.prototype.put
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (
      this: IDBObjectStore,
      value: CheckIn,
    ) {
      const request = originalPut.call(this, value)
      request.addEventListener('success', () => this.transaction.abort())
      return request
    })

    await expect(repository.save(checkIn)).rejects.toMatchObject({ name: 'AbortError' })
    await expect(repository.getAll()).resolves.toEqual([])
    await expect(new IndexedDBRepository().getAll()).resolves.toEqual([])
    await repository.save(checkIn)
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })

  it('surfaces transaction creation failures without falling back', async () => {
    const repository = new IndexedDBRepository()
    await repository.save(checkIn)
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(() => {
      throw new DOMException('Transaction unavailable', 'InvalidStateError')
    })
    await expect(repository.remove(checkIn.id)).rejects.toMatchObject({ name: 'InvalidStateError' })
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })

  it('retries after an open failure', async () => {
    const repository = new IndexedDBRepository()
    vi.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
      throw new DOMException('Database unavailable', 'SecurityError')
    })
    await expect(repository.save(checkIn)).rejects.toMatchObject({ name: 'SecurityError' })
    await expect(repository.getAll()).resolves.toEqual([])
  })

  it('surfaces an asynchronous open error and retries after it is resolved', async () => {
    const newerDatabase = await resultOf(indexedDB.open(dbName, 2))
    newerDatabase.close()
    const repository = new IndexedDBRepository()
    await expect(repository.getAll()).rejects.toMatchObject({ name: 'VersionError' })
    await resultOf(indexedDB.deleteDatabase(dbName))
    await expect(repository.getAll()).resolves.toEqual([])
  })

  it('rejects a blocked open and permits another attempt', async () => {
    const repository = new IndexedDBRepository()
    const originalOpen = indexedDB.open.bind(indexedDB)
    vi.spyOn(indexedDB, 'open').mockImplementationOnce((name, version) => {
      const request = originalOpen(name, version)
      queueMicrotask(() => request.onblocked?.(new IDBVersionChangeEvent('blocked')))
      return request
    })
    await expect(repository.getAll()).rejects.toThrow('blocked')
    await repository.save(checkIn)
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })

  it('releases its connection on version change and reconnects', async () => {
    const repository = new IndexedDBRepository()
    await repository.save(checkIn)
    await resultOf(indexedDB.deleteDatabase(dbName))
    await expect(repository.getAll()).resolves.toEqual([])
    await repository.save(checkIn)
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })
})

describe('MemoryRepository', () => {
  it('isolates instances and discards demo records without accessing browser storage', async () => {
    const storageAccess = vi.fn(() => { throw new Error('Browser storage must stay untouched') })
    for (const name of ['indexedDB', 'localStorage', 'sessionStorage', 'navigator'] as const) {
      vi.stubGlobal(name, undefined)
      Object.defineProperty(globalThis, name, { configurable: true, get: storageAccess })
    }

    const first = new MemoryRepository()
    const second = new MemoryRepository()
    await first.save(checkIn)
    await expect(second.getAll()).resolves.toEqual([])
    await second.save({ ...checkIn, note: 'Other demo' })
    first.clear()
    await expect(first.getAll()).resolves.toEqual([])
    await expect(second.getAll()).resolves.toEqual([{ ...checkIn, note: 'Other demo' }])
    expect(storageAccess).not.toHaveBeenCalled()
  })
})
