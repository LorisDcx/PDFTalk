export const coursesHref = '/documents?tab=courses'
export const createCourseHref = '/apprendre?new=1'

export const workspaceLabels = {
  fr: { desk: 'Bureau', create: 'Créer un parcours', pdf: 'Mes PDF' },
  en: { desk: 'Dashboard', create: 'Create a course', pdf: 'My PDFs' },
  es: { desk: 'Inicio', create: 'Crear un curso', pdf: 'Mis PDF' },
  de: { desk: 'Übersicht', create: 'Kurs erstellen', pdf: 'Meine PDFs' },
  it: { desk: 'Scrivania', create: 'Crea un corso', pdf: 'I miei PDF' },
  pt: { desk: 'Painel', create: 'Criar um curso', pdf: 'Meus PDFs' },
  zh: { desk: '学习桌', create: '创建课程', pdf: '我的 PDF' },
  ja: { desk: 'ホーム', create: 'コースを作成', pdf: 'マイ PDF' },
  ar: { desk: 'لوحة التحكم', create: 'إنشاء دورة', pdf: 'ملفاتي PDF' },
} as const

// Preserve only the relevant course destination through sign-in.
export function workspaceReturnPath(path: string, query: URLSearchParams) {
  if (path === '/documents' && query.get('tab') === 'courses') return coursesHref
  if (path !== '/apprendre') return path
  if (query.get('library') === '1') return coursesHref

  const params = new URLSearchParams()
  const id = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i
  const resume = query.get('resume')
  const documentId = query.get('document')
  if (query.get('new') === '1') params.set('new', '1')
  else if (resume === 'original' || (resume && id.test(resume))) params.set('resume', resume)
  if (documentId && id.test(documentId)) params.set('document', documentId)
  return params.size ? `${path}?${params}` : path
}
