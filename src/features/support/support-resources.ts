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

type ZoneCheckIn = Pick<CheckIn, 'localDate' | 'selectedZone' | 'zone'>

const DAY_MS = 24 * 60 * 60 * 1000

// Parse as UTC so day arithmetic is unaffected by the device's DST or time zone.
function dayNumber(localDate: string): number {
  const [year, month, day] = localDate.split('-').map(Number)
  return Date.UTC(year, month - 1, day) / DAY_MS
}

/** True when each of the 3 consecutive local dates ending today or yesterday has an unpleasant check-in. */
export function shouldShowGentleReminder(checkIns: readonly ZoneCheckIn[], today: string): boolean {
  const unpleasantDays = new Set(checkIns
    .filter((checkIn) => {
      const zone = checkIn.selectedZone ?? checkIn.zone
      return checkIn.localDate && (zone === 'tense-active' || zone === 'heavy-quiet')
    })
    .map(({ localDate }) => dayNumber(localDate as string)))
  const todayNumber = dayNumber(today)
  return [todayNumber, todayNumber - 1].some((end) =>
    [end, end - 1, end - 2].every((date) => unpleasantDays.has(date)))
}
