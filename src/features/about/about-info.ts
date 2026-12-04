import { z } from 'zod'
import sourceData from '../../data/sources.json'
import { SourceReferenceSchema } from '../../domain/validation'
import type { AppMode } from '../../types/app-mode'

const sources = z.array(SourceReferenceSchema).parse(sourceData)

export type StoragePersistenceStatus =
  | 'persistent'
  | 'not-persistent'
  | 'unsupported'
  | 'unknown'
  | 'not-applicable'

const persistenceDescriptions: Record<StoragePersistenceStatus, string> = {
  persistent: 'Your browser reports that persistent storage is enabled. You can still delete the data by clearing site data.',
  'not-persistent': 'Your browser reports that persistent storage is off. It may remove site data when it needs space.',
  unsupported: 'This browser does not expose a way to check whether site storage is persistent.',
  unknown: 'The app could not check the browser’s storage persistence status.',
  'not-applicable': 'Demo check-ins are held in memory and are discarded when you exit demo mode or reload.',
}

export async function getStoragePersistenceStatus(mode: AppMode = 'local'): Promise<StoragePersistenceStatus> {
  if (mode === 'demo') return 'not-applicable'

  try {
    const storage = globalThis.navigator?.storage
    if (typeof storage?.persisted !== 'function') return 'unsupported'
    return await storage.persisted() ? 'persistent' : 'not-persistent'
  } catch {
    return 'unknown'
  }
}

export function getSourceReferences() {
  return sources.map((source) => ({ ...source }))
}

export async function getAboutInfo(mode: AppMode = 'local') {
  const persistenceStatus = await getStoragePersistenceStatus(mode)

  return {
    sources: getSourceReferences(),
    dataUse: 'Emotion words help you describe your experience. Published word ratings describe groups of raters and cannot measure how you personally feel.',
    storage: {
      personal: 'Personal check-ins are stored in IndexedDB in this browser profile. The app does not encrypt or send these check-ins to a server.',
      persistenceStatus,
      persistenceDescription: persistenceDescriptions[persistenceStatus],
    },
  }
}
