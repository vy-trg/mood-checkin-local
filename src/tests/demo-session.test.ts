import { IDBFactory } from 'fake-indexeddb'
import { afterEach, expect, it, vi } from 'vitest'
import { demoRecords } from '../data/demo-records'
import { DemoSession } from '../features/demo/demo-session'
import type { CheckIn } from '../types/checkin'

const checkIn: CheckIn = { id: 'same-id', emotionId: 'calm', createdAt: 1 }

afterEach(() => vi.unstubAllGlobals())

it('uses separate repositories and leaves personal records intact after discard', async () => {
  const factory = new IDBFactory()
  vi.stubGlobal('indexedDB', factory)
  const session = new DemoSession()
  expect(session.mode).toBe('local')
  const personal = session.repository
  await personal.save(checkIn)

  const demo = await session.enterDemo([])
  expect(session.mode).toBe('demo')
  expect(session.repository).toBe(demo)
  await expect(demo.getAll()).resolves.toEqual([])
  await demo.save({ ...checkIn, emotionId: 'sad' })
  await expect(personal.getAll()).resolves.toEqual([checkIn])

  const pendingRead = demo.getAll()
  session.exitDemo()
  await expect(pendingRead).rejects.toThrow('demo session has ended')
  expect(session.mode).toBe('local')
  expect(session.repository).toBe(personal)
  await expect(session.repository.getAll()).resolves.toEqual([checkIn])
  await expect(demo.getAll()).rejects.toThrow('demo session has ended')
  await expect(demo.save(checkIn)).rejects.toThrow('demo session has ended')
  await expect(demo.remove(checkIn.id)).rejects.toThrow('demo session has ended')
  await expect((await session.enterDemo([])).getAll()).resolves.toEqual([])
})

it('starts fresh after a reload or exit and never accesses browser storage in demo mode', async () => {
  const access = vi.fn(() => { throw new Error('Browser storage is unavailable') })
  for (const name of ['indexedDB', 'localStorage', 'sessionStorage', 'navigator'] as const) {
    vi.stubGlobal(name, undefined)
    Object.defineProperty(globalThis, name, { configurable: true, get: access })
  }

  const session = new DemoSession()
  const demo = await session.enterDemo()
  const expected = [...demoRecords].sort((first, second) => first.id.localeCompare(second.id))
  await expect(demo.getAll()).resolves.toEqual(expected)
  await demo.save(checkIn)
  expect(await session.enterDemo()).toBe(demo)

  const reloaded = new DemoSession()
  expect(reloaded.mode).toBe('local')
  await expect((await reloaded.enterDemo()).getAll()).resolves.toEqual(expected)
  session.exitDemo()
  session.exitDemo()
  await expect((await session.enterDemo()).getAll()).resolves.toEqual(expected)
  expect(access).not.toHaveBeenCalled()
})

it('rejects a demo handle if the session exits while opening', async () => {
  const session = new DemoSession()
  const opening = session.enterDemo()
  session.exitDemo()
  await expect(opening).rejects.toThrow('demo session has ended')
  expect(session.mode).toBe('local')
})
