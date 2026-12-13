// Only for analytics and navigation. Never use signup metadata to grant access.
export function signupEvent(userId: string, metadata: Record<string, unknown>) {
  if (metadata.signup_tracking !== 2) return null
  const source = metadata.signup_source === 'quizlet-guide' ? 'quizlet-guide' : 'web'
  const placement = metadata.signup_placement
  const valid = source === 'quizlet-guide' && typeof placement === 'string' && ['intro', 'demo', 'end', 'header'].includes(placement)
  return {
    id: userId, user_id: userId, event_type: 'signup',
    event_data: { source, ...(valid ? { placement } : {}), with_pdf: metadata.signup_with_pdf === true },
  }
}
