import { demoRecords } from '../../data/demo-records'
import { IndexedDBRepository } from '../../storage/indexed-db'
import { MemoryRepository } from '../../storage/memory-repository'
import type { AppMode } from '../../types/app-mode'
import type { CheckIn, CheckInRepository } from '../../types/checkin'

export class DemoSession {
  private demo?: {
    records: MemoryRepository
    repository: CheckInRepository
  }

  private readonly personalRepository: CheckInRepository

  constructor(personalRepository: CheckInRepository = new IndexedDBRepository()) {
    this.personalRepository = personalRepository
  }

  get mode(): AppMode {
    return this.demo ? 'demo' : 'local'
  }

  get repository(): CheckInRepository {
    return this.demo?.repository ?? this.personalRepository
  }

  async enterDemo(seed: readonly CheckIn[] = demoRecords): Promise<CheckInRepository> {
    if (this.demo) return this.demo.repository

    const records = new MemoryRepository()
    const activeRecords = (): MemoryRepository => {
      if (this.demo?.records !== records) throw new Error('This demo session has ended.')
      return records
    }
    const repository: CheckInRepository = {
      getAll: async () => {
        const checkIns = await activeRecords().getAll()
        activeRecords()
        return checkIns
      },
      save: async (record) => activeRecords().save(record),
      remove: async (id) => activeRecords().remove(id),
      clear: async () => activeRecords().clear(),
    }

    this.demo = { records, repository }
    try {
      await Promise.all(seed.map((record) => records.save(record)))
      activeRecords()
      return repository
    } catch (error) {
      if (this.demo?.records === records) this.exitDemo()
      throw error
    }
  }

  exitDemo(): void {
    void this.demo?.records.clear()
    this.demo = undefined
  }
}
