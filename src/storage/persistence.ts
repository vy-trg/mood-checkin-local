export async function requestPersistence(): Promise<boolean> {
  try {
    const storage = globalThis.navigator?.storage
    if (typeof storage?.persist !== 'function') return false
    if (await storage.persisted?.()) return true
    return await storage.persist()
  } catch {
    return false
  }
}
