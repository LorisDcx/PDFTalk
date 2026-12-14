// Keep attribution coarse. Do not retain file names, search queries or referrers.
const placements = {
  'quizlet-guide': ['intro', 'demo', 'end', 'header'],
  'ai-flashcards': ['article', 'header'],
  'pdf-flashcards': ['article', 'header'],
  'study-pdf': ['article', 'header'],
  'check-summary': ['article', 'header'],
  home: ['hero', 'demo', 'pricing', 'topic', 'header'],
} as const

export type SignupSource = keyof typeof placements

export function signupAttribution(from: unknown, placement: unknown) {
  if (typeof from !== 'string' || !Object.hasOwn(placements, from)) return { source: 'web', placement: undefined }
  const allowed: readonly string[] = placements[from as SignupSource]
  return { source: from, placement: typeof placement === 'string' && allowed.includes(placement) ? placement : undefined }
}

export function signupLink(locale: string, source: SignupSource, placement: string, withPdf = false) {
  const params = new URLSearchParams({ lang: locale, from: source, placement })
  if (withPdf) params.set('demo', 'true')
  return '/signup?' + params
}

// Only for analytics and navigation. Never use signup metadata to grant access.
export function signupEvent(userId: string, metadata: Record<string, unknown>) {
  if (metadata.signup_tracking !== 2) return null
  const { source, placement } = signupAttribution(metadata.signup_source, metadata.signup_placement)
  return {
    id: userId, user_id: userId, event_type: 'signup',
    event_data: { source, ...(placement ? { placement } : {}), with_pdf: metadata.signup_with_pdf === true },
  }
}
