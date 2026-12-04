import type { CheckIn } from '../types/checkin'

export function timestampInMilliseconds(value: CheckIn['createdAt']): number {
  return typeof value === 'number' ? value : Date.parse(value)
}
