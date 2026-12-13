import { learningSessionSchema, type LearningSession } from './learning.ts'

export type SavedCourse = { key: string; documentId: string | null; updated: number; session: LearningSession }

// Older versions stored one session per source. Keep that key readable and
// give each new course its own record so a failed save cannot erase another.
export function courseKey(userId: string, documentId: string | null, language: string) {
  return `cramdesk-learning-v1:${userId}:${documentId || 'topic'}:${language}`
}

export function listCourses(storage: Storage, userId: string, language: string) {
  const courses: SavedCourse[] = []
  let failed = false
  const prefix = `cramdesk-learning-v1:${userId}:`
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (!key?.startsWith(prefix)) continue
    const [source, lang, id, ...extra] = key.slice(prefix.length).split(':')
    if (lang !== language || extra.length || (id && !/^[a-f0-9-]{36}$/i.test(id))) continue
    if (source !== 'topic' && !/^[a-f0-9-]{36}$/i.test(source)) continue
    try {
      const record = JSON.parse(storage.getItem(key) || '')
      courses.push({ key, documentId: source === 'topic' ? null : source, updated: Number.isSafeInteger(record?.updated) ? record.updated : 0, session: learningSessionSchema.parse(record) })
    } catch { failed = true }
  }
  courses.sort((a, b) => b.updated - a.updated)
  return { courses, failed }
}

export function courseHref(course: SavedCourse) {
  const params = new URLSearchParams({ resume: course.key.split(':')[4] || 'original' })
  if (course.documentId) params.set('document', course.documentId)
  return '/apprendre?' + params
}
