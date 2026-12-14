export const quizletPaths = {
  en: '/blog/best-quizlet-alternatives-2025',
  fr: '/blog/alternatives-quizlet-gratuites',
} as const
export const pdfCardsPath = '/blog/how-to-turn-pdf-into-flashcards'
export const generatorsPath = '/blog/best-ai-flashcard-tools-2025'
export const guidesUpdated = '2026-12-14'
export const quizletLanguages = { ...quizletPaths, 'x-default': quizletPaths.en }
export function guideLocale(path: string) {
  if (path === quizletPaths.fr) return 'fr'
  if (path === quizletPaths.en || path === generatorsPath || path === pdfCardsPath) return 'en'
}
