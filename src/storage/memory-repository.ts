import type { CheckIn, CheckInRepository } from '../types/checkin'

export class MemoryRepository implements CheckInRepository {
  private readonly records = new Map<CheckIn['id'], CheckIn>()

  async getAll(): Promise<CheckIn[]> {
    // IndexedDB returns records in ascending primary key order.
    const records = [...this.records.values()]
    records.sort((left, right) => {
      if (left.id === right.id) return 0
      return left.id < right.id ? -1 : 1
    })
    return structuredClone(records)
  }

  async save(checkIn: CheckIn): Promise<void> {
    this.records.set(checkIn.id, structuredClone(checkIn))
  }

  async remove(id: CheckIn['id']): Promise<void> {
    this.records.delete(id)
  }

  async clear(): Promise<void> {
    this.records.clear()
  }
}
