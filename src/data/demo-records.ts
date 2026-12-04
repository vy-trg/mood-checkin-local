import type { CheckIn } from '../types/checkin'

// Demo zones are fixture values chosen to exercise all four check-in categories.
export const demoRecords: CheckIn[] = [
  {
    id: 'demo-1',
    emotionId: 'anxious',
    zone: 'tense-active',
    createdAt: Date.parse('2026-11-30T08:15:00+10:00'),
    contextTags: ['work'],
    sleepHours: 5.5,
  },
  {
    id: 'demo-2',
    emotionId: 'excited',
    zone: 'bright-active',
    createdAt: Date.parse('2026-12-01T17:30:00+10:00'),
    contextTags: ['friends', 'hobbies'],
    note: 'I shared a first draft with friends.',
  },
  {
    id: 'demo-3',
    emotionId: 'sad',
    zone: 'heavy-quiet',
    createdAt: Date.parse('2026-12-02T19:00:00+10:00'),
  },
  {
    id: 'demo-4',
    emotionId: 'calm',
    zone: 'calm-quiet',
    createdAt: Date.parse('2026-12-03T08:00:00+10:00'),
    contextTags: ['home'],
    sleepHours: 8,
  },
]
