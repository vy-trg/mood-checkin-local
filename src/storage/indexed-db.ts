import type { CheckIn, CheckInRepository } from '../types/checkin'

const DATABASE_NAME = 'mood-checkin-local'
const DATABASE_VERSION = 2
const CHECKINS = 'checkins'

/** Applies each schema step newer than oldVersion, so later upgrades never touch existing records. */
export function upgradeSchema(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 2) {
    // v1 stored a different record shape. The app never shipped, so dropping it loses no user data.
    if (db.objectStoreNames.contains(CHECKINS)) db.deleteObjectStore(CHECKINS)
    const checkIns = db.createObjectStore(CHECKINS, { keyPath: 'id' })
    for (const keyPath of ['createdAt', 'localDate', 'zone', 'emotionId']) {
      checkIns.createIndex(keyPath, keyPath, { unique: false })
    }
  }
  if (!db.objectStoreNames.contains('settings')) {
    db.createObjectStore('settings', { keyPath: 'key' })
  }
}

export class IndexedDBRepository implements CheckInRepository {
  private connection?: Promise<IDBDatabase>

  private open(): Promise<IDBDatabase> {
    if (this.connection) return this.connection

    const opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
      let abandoned = false
      let upgradeError: unknown

      request.onblocked = () => {
        abandoned = true
        reject(new Error('Opening the check-in database was blocked by another connection.'))
      }
      request.onerror = () => {
        reject(upgradeError ?? request.error ?? new Error('Could not open the check-in database.'))
      }
      request.onupgradeneeded = (event) => {
        const transaction = request.transaction
        if (!transaction) return
        if (abandoned) {
          transaction.abort()
          return
        }

        try {
          upgradeSchema(request.result, event.oldVersion)
        } catch (error) {
          upgradeError = error
          transaction.abort()
        }
      }
      request.onsuccess = () => {
        const db = request.result
        if (abandoned) {
          db.close()
          return
        }

        const invalidate = () => {
          if (this.connection === opening) this.connection = undefined
        }
        db.onversionchange = () => {
          db.close()
          invalidate()
        }
        db.onclose = invalidate
        resolve(db)
      }
    })
    this.connection = opening
    void opening.catch(() => {
      if (this.connection === opening) this.connection = undefined
    })
    return opening
  }

  private async transact<Result>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<Result>,
  ): Promise<Result> {
    const db = await this.open()
    return new Promise<Result>((resolve, reject) => {
      const transaction = db.transaction(CHECKINS, mode)
      let failure: unknown
      let result: Result

      transaction.oncomplete = () => {
        if (failure !== undefined) reject(failure)
        else resolve(result)
      }
      transaction.onerror = () => {
        failure ??= transaction.error ?? new Error('The check-in transaction failed.')
      }
      transaction.onabort = () => {
        reject(failure ?? transaction.error ?? new DOMException('The check-in transaction was aborted.', 'AbortError'))
      }

      try {
        const request = operation(transaction.objectStore(CHECKINS))
        request.onsuccess = () => { result = request.result }
        request.onerror = () => {
          failure ??= request.error ?? new Error('The check-in request failed.')
        }
      } catch (error) {
        failure = error
        transaction.abort()
      }
    })
  }

  getAll(): Promise<CheckIn[]> {
    return this.transact<CheckIn[]>('readonly', (store) => store.getAll())
  }

  async save(checkIn: CheckIn): Promise<void> {
    const snapshot = structuredClone(checkIn)
    await this.transact('readwrite', (store) => store.put(snapshot))
  }

  async remove(id: CheckIn['id']): Promise<void> {
    await this.transact('readwrite', (store) => store.delete(id))
  }

  async clear(): Promise<void> {
    await this.transact('readwrite', (store) => store.clear())
  }
}
