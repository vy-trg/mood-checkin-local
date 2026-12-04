import en from './en.json'
import vi from './vi.json'

export const messages = { en, vi: vi satisfies typeof en }
export type Language = keyof typeof messages
export type Messages = typeof en

export function otherLanguage(language: Language): Language {
  return language === 'vi' ? 'en' : 'vi'
}
