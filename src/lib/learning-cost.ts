// Shared by controls and server checks. These are quota pages, not PDF pages.
export const learningCost = { plan: 1, lesson: 3, coach: 0, speech: 25, transcription: 0 } as const
export const learningTokenLimit = { plan: 3000, lesson: 6500, coach: 2000 } as const
