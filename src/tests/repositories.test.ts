import { IDBDatabase, IDBFactory, IDBObjectStore, IDBVersionChangeEvent } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IndexedDBRepository, upgradeSchema } from '../storage/indexed-db'
import { MemoryRepository } from '../storage/memory-repository'
import type { CheckIn } from '../types/checkin'
import { makeCheckIn } from './fixtures/check-in'

const dbName = 'mood-checkin-local'
const checkIn = makeCheckIn({ id: 'calm-1', localDate: '2026-12-03', context: { location: 'home' } })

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
    const earlierKey = makeCheckIn({ id: 'A', emotionId: 'sad', zone: 'heavy-quiet' })
    await Promise.all([repository.save(checkIn), repository.save(earlierKey)])
    await expect(repository.getAll()).resolves.toEqual([earlierKey, checkIn])

    const updated = { ...checkIn, sleepHours: 7 }
    await repository.save(updated)
    await expect(repository.getAll()).resolves.toEqual([earlierKey, updated])
    await repository.remove('missing')
    await repository.remove(checkIn.id)
    await expect(repository.getAll()).resolves.toEqual([earlierKey])
  })

  it('clears all check-ins', async () => {
    const repository = new Repository()
    await repository.clear()
    await Promise.all([repository.save(checkIn), repository.save(makeCheckIn({ id: 'B' }))])
    await repository.clear()
    await expect(repository.getAll()).resolves.toEqual([])
    await repository.save(checkIn)
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })

  it('snapshots caller data and returns independent copies', async () => {
    const input = structuredClone(checkIn)
    const repository = new Repository()
    const save = repository.save(input)
    input.term.text = 'changed'
    input.context.location = 'outside'
    await save

    const firstRead = await repository.getAll()
    expect(firstRead).toEqual([checkIn])
    firstRead[0].term.text = 'changed again'
    await expect(repository.getAll()).resolves.toEqual([checkIn])
  })
})

describe('IndexedDBRepository', () => {
  it('opens lazily, reuses the connection, and creates the v2 schema', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const repository = new IndexedDBRepository()
    expect(open).not.toHaveBeenCalled()
    await Promise.all([repository.save(checkIn), repository.getAll()])
    expect(open).toHaveBeenCalledExactlyOnceWith(dbName, 2)

    const db = await resultOf(indexedDB.open(dbName))
    try {
      expect(db.version).toBe(2)
      expect(Array.from(db.objectStoreNames)).toEqual(['checkins', 'settings'])
      const transaction = db.transaction(['checkins', 'settings'])
      const checkIns = transaction.objectStore('checkins')
      expect(checkIns.keyPath).toBe('id')
      expect(transaction.objectStore('settings').keyPath).toBe('key')
      expect(Array.from(checkIns.indexNames)).toEqual(['createdAt', 'emotionId', 'localDate', 'zone'])
      for (const keyPath of checkIns.indexNames) {
        expect(checkIns.index(keyPath)).toMatchObject({ unique: false, keyPath })
      }
      await expect(resultOf(checkIns.index('emotionId').get('calm'))).resolves.toEqual(checkIn)
    } finally {
      db.close()
    }
  })

  it('drops the v1 check-in store on upgrade and keeps settings', async () => {
    const v1 = indexedDB.open(dbName, 1)
    v1.onupgradeneeded = () => {
      const db = v1.result
      db.createObjectStore('checkins', { keyPath: 'id' }).createIndex('selectedZone', 'selectedZone')
      db.createObjectStore('settings', { keyPath: 'key' }).put({ key: 'language', value: 'vi' })
      v1.transaction?.objectStore('checkins').put({ id: 'old', createdAt: 1, selectedZone: 'calm-quiet' })
    }
    ;(await resultOf(v1)).close()

    await expect(new IndexedDBRepository().getAll()).resolves.toEqual([])
    const db = await resultOf(indexedDB.open(dbName))
    try {
      const transaction = db.transaction(['checkins', 'settings'])
      expect(Array.from(transaction.objectStore('checkins').indexNames))
        .toEqual(['createdAt', 'emotionId', 'localDate', 'zone'])
      await expect(resultOf(transaction.objectStore('settings').get('language')))
        .resolves.toEqual({ key: 'language', value: 'vi' })
    } finally {
      db.close()
    }
  })

  it('keeps v2 check-ins through a later upgrade', async () => {
    const repository = new IndexedDBRepository()
    await repository.save(checkIn)

    const v3 = indexedDB.open(dbName, 3)
    const oldVersions: number[] = []
    v3.onupgradeneeded = (event) => {
      oldVersions.push(event.oldVersion)
      upgradeSchema(v3.result, event.oldVersion)
    }
    const db = await resultOf(v3)
    try {
      expect(oldVersions).toEqual([2])
      const checkIns = db.transaction('checkins').objectStore('checkins')
      expect(Array.from(checkIns.indexNames)).toEqual(['createdAt', 'emotionId', 'localDate', 'zone'])
      await expect(resultOf(checkIns.getAll())).resolves.toEqual([checkIn])
    } finally {
      db.close()
    }
  })

  it('clears check-ins but keeps settings', async () => {
    const repository = new IndexedDBRepository()
    await repository.save(checkIn)
    const db = await resultOf(indexedDB.open(dbName))
    try {
      await resultOf(db.transaction('settings', 'readwrite').objectStore('settings').put({ key: 'language', value: 'vi' }))
    } finally {
      db.close()
    }
    await repository.clear()
    await expect(repository.getAll()).resolves.toEqual([])
    const reopened = await resultOf(indexedDB.open(dbName))
    try {
      await expect(resultOf(reopened.transaction('settings').objectStore('settings').get('language')))
        .resolves.toEqual({ key: 'language', value: 'vi' })
    } finally {
      reopened.close()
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
      return this.add({ ...checkIn, sleepHours: 1 })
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
    const newerDatabase = await resultOf(indexedDB.open(dbName, 3))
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
    await second.save({ ...checkIn, sleepHours: 6 })
    await first.clear()
    await expect(first.getAll()).resolves.toEqual([])
    await expect(second.getAll()).resolves.toEqual([{ ...checkIn, sleepHours: 6 }])
    expect(storageAccess).not.toHaveBeenCalled()
  })
})
