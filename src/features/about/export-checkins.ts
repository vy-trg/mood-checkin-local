import type { CheckIn } from '../../types/checkin'

export const EXPORT_FORMAT = 'mood-checkin-local/checkins'
export const EXPORT_FORMAT_VERSION = 1

export interface CheckInExport {
  format: typeof EXPORT_FORMAT
  formatVersion: typeof EXPORT_FORMAT_VERSION
  exportedAt: string
  checkIns: CheckIn[]
}

export function buildCheckInExport(checkIns: readonly CheckIn[], now: Date): { filename: string; json: string } {
  const exportedAt = now.toISOString()
  const file: CheckInExport = {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt,
    checkIns: structuredClone([...checkIns]),
  }
  return { filename: `mood-checkins-${exportedAt.slice(0, 10)}.json`, json: JSON.stringify(file, null, 2) }
}
