import { timestampInMilliseconds } from '../../domain/checkin-time'
import type { CheckIn } from '../../types/checkin'

export const AUSTRALIAN_SUPPORT_RESOURCES = [
  {
    id: 'emergency',
    name: 'Triple Zero',
    phone: '000',
    description: 'Call Triple Zero in Australia if someone is in immediate danger or needs urgent emergency help.',
    url: 'https://www.infrastructure.gov.au/media-communications/phone/triple-zero',
  },
  {
    id: 'lifeline',
    name: 'Lifeline',
    phone: '13 11 14',
    description: 'Crisis support for anyone in Australia who needs someone to talk to.',
    url: 'https://www.lifeline.org.au',
  },
  {
    id: 'beyond-blue',
    name: 'Beyond Blue',
    phone: '1300 22 4636',
    description: 'Mental health counselling and support in Australia.',
    url: 'https://www.beyondblue.org.au/get-support/talk-to-a-counsellor',
  },
  {
    id: '13yarn',
    name: '13YARN',
    phone: '13 92 76',
    description: 'Crisis support for Aboriginal and Torres Strait Islander people.',
    url: 'https://www.13yarn.org.au/',
  },
] as const

export const MINDFRAME_LANGUAGE_GUIDELINES_URL =
  'https://cdn.mindframe.org.au/assets/src/uploads/Our_words_matter_Guidelines_for_language_use.pdf'

type ZoneCheckIn = Pick<CheckIn, 'createdAt' | 'selectedZone' | 'zone'>

/** Reflects the two most recent selections. For equal timestamps, later entries in the input are newer. */
export function getCheckInReminder(checkIns: readonly ZoneCheckIn[]): string | null {
  if (checkIns.length < 2) return null

  const recent = [...checkIns]
    .sort((first, second) => timestampInMilliseconds(first.createdAt) - timestampInMilliseconds(second.createdAt))
    .slice(-2)
  const bothUnpleasant = recent.every((checkIn) => {
    const zone = checkIn.selectedZone ?? checkIn.zone
    return zone === 'tense-active' || zone === 'heavy-quiet'
  })

  return bothUnpleasant
    ? 'You logged unpleasant feelings in your last two check-ins. If you’d like, take a moment to notice how you feel now or reach out to someone you trust.'
    : null
}
