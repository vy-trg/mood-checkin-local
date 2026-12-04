export const APP_MODES = ['local', 'demo'] as const

export type AppMode = (typeof APP_MODES)[number]
