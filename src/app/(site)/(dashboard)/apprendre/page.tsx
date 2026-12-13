'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ImportDocumentButton } from '@/components/document-import'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { LearningLibrary } from '@/components/learning-library'
import { LearningWorkspace } from '@/components/learning-workspace'
import { useLanguage } from '@/lib/i18n'
import { courseKey } from '@/lib/learning-history'
import { learningCopy } from '@/lib/learning-copy'
import { createClient } from '@/lib/supabase/client'

function LearnContent() {
  const { user, isLoading } = useAuth()
  const { language } = useLanguage()
  const copy = learningCopy[language === 'fr' ? 'fr' : 'en']
  const router = useRouter()
  const query = useSearchParams()
  const requestedDocument = query.get('document')
  const [documents, setDocuments] = useState<{ id: string; file_name: string }[]>([])
  const [loadingDocuments, setLoadingDocuments] = useState(true)
  const [documentsError, setDocumentsError] = useState(false)
  const [sourceMode, setSourceMode] = useState<'topic' | 'pdf'>(requestedDocument ? 'pdf' : 'topic')
  const [selectedDocument, setSelectedDocument] = useState(requestedDocument || '')
  const [startingNew, setStartingNew] = useState(false)
  const [showLibrary, setShowLibrary] = useState(query.get('library') === '1')
  const [resumeKey, setResumeKey] = useState(query.get('resume') || undefined)
  const [course, setCourse] = useState<{ revision: number; key: string; documentId: string | null } | null>(null)
  const [supabase] = useState(() => createClient())

  const loadDocuments = useCallback(async (signal?: AbortSignal) => {
    if (!user) return
    setLoadingDocuments(true)
    setDocumentsError(false)
    let request = supabase.from('documents').select('id, file_name').eq('user_id', user.id).eq('status', 'completed').order('created_at', { ascending: false })
    if (signal) request = request.abortSignal(signal)
    try {
      const { data, error } = await request
      if (signal?.aborted) return
      if (error) setDocumentsError(true)
      else setDocuments(data || [])
    } catch { if (!signal?.aborted) setDocumentsError(true) }
    finally { if (!signal?.aborted) setLoadingDocuments(false) }
  }, [supabase, user])
  useEffect(() => {
    if (!isLoading && !user) router.replace('/login?redirect=/apprendre')
  }, [isLoading, router, user])
  useEffect(() => {
    const controller = new AbortController()
    queueMicrotask(() => { if (!controller.signal.aborted) void loadDocuments(controller.signal) })
    return () => controller.abort()
  }, [loadDocuments])

  if (isLoading || !user) return <div role="status" className="flex min-h-[60vh] items-center justify-center gap-2"><Loader2 className="size-6 animate-spin" /><span suppressHydrationWarning>{copy.loading}</span></div>
  const baseKey = courseKey(user.id, requestedDocument, language)
  const resume = resumeKey === 'original' ? baseKey : resumeKey && /^[a-f0-9-]{36}$/i.test(resumeKey) ? baseKey + ':' + resumeKey : undefined
  const document = documents.find(item => item.id === selectedDocument)
  const library = <LearningLibrary userId={user.id} initiallyOpen={showLibrary} onDismiss={() => setShowLibrary(false)} onSelect={item => {
          setShowLibrary(false)
          setStartingNew(false)
          setCourse({ revision: (course?.revision || 0) + 1, key: item.key, documentId: item.documentId })
          setSourceMode(item.documentId ? 'pdf' : 'topic')
          setSelectedDocument(item.documentId || '')
          window.scrollTo({ top: 0 })
        }} />
  const setup = <div className="space-y-5">
      <header className="cd-learn-heading flex flex-wrap items-center justify-between gap-3">
        <h1 className="cd-title">{language === 'fr' ? 'Apprendre' : 'Learn'}</h1>
        {library}
        <p className="w-full leading-6 text-[var(--cd-muted)]">{sourceMode === 'pdf'
          ? (language === 'fr' ? 'Choisis un PDF pour créer ton parcours.' : 'Choose a PDF to build your course.')
          : (language === 'fr' ? 'Choisis un sujet et un objectif pour construire ton programme de leçons.' : 'Choose a topic and a goal to build your lesson plan.')}</p>
      </header>
      <section className="cd-learn-source space-y-4" aria-label={copy.source}>
        <fieldset className="flex w-fit max-w-full gap-1 rounded-2xl bg-[#eee6df] p-1">
          <legend className="sr-only">{copy.source}</legend>
          {(['topic', 'pdf'] as const).map(mode => <label key={mode} className={`relative flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-4 py-2 text-center text-sm font-semibold focus-within:ring-2 focus-within:ring-[var(--cd-brand)] ${sourceMode === mode ? 'bg-white shadow-sm' : 'text-[var(--cd-muted)]'}`}>
            <input type="radio" name="learning-source" checked={sourceMode === mode} onChange={() => { setCourse(null); setResumeKey(undefined); setSourceMode(mode) }} className="sr-only" />
            {mode === 'topic' ? copy.subject : copy.pdf}
          </label>)}
        </fieldset>
        {sourceMode === 'pdf' && <>
          {loadingDocuments ? <p role="status" className="flex items-center gap-2 text-base"><Loader2 className="size-5 animate-spin" />{copy.loading}</p> : documentsError ? <div role="alert"><p className="text-base text-red-900">{copy.documentsError}</p><button type="button" onClick={() => void loadDocuments()} className="mt-2 min-h-11 font-semibold text-[var(--cd-brand)] underline">{copy.retry}</button></div> : documents.length ? <label className="block max-w-2xl text-base font-semibold">{copy.choose}<select value={selectedDocument} onChange={event => { setCourse(null); setResumeKey(undefined); setSelectedDocument(event.target.value) }} className="mt-2 block min-h-11 w-full rounded-xl border border-[var(--cd-line)] bg-white px-3 py-3 text-base"><option value="">{copy.choose}</option>{documents.map(item => <option key={item.id} value={item.id}>{item.file_name}</option>)}</select></label> : <p className="text-base text-[var(--cd-muted)]">{copy.noDocuments}</p>}
          {!loadingDocuments && !documentsError && requestedDocument && selectedDocument === requestedDocument && !document && <p role="alert" className="text-base text-red-900">{copy.unavailable}</p>}
          <ImportDocumentButton variant="outline" className="cd-outline">{copy.upload}</ImportDocumentButton>
        </>}
      </section>
    </div>
  return <div className="cd-page cd-learn">
    {sourceMode === 'topic' || course?.documentId || (document && !documentsError && !loadingDocuments)
      ? <LearningWorkspace key={`${user.id}:${sourceMode === 'pdf' ? selectedDocument : 'topic'}:${language}:${course?.revision || 0}`} selectedKey={course?.key || resume} setup={setup} library={library} startNew={startingNew} onNew={() => { setStartingNew(true); window.history.replaceState(null, '', selectedDocument ? `/apprendre?document=${selectedDocument}` : '/apprendre') }} onResume={() => setStartingNew(false)} userId={user.id} documentId={sourceMode === 'pdf' ? selectedDocument : null} documentName={sourceMode === 'pdf' ? document?.file_name : undefined} />
      : setup}
  </div>
}

export default function LearnPage() {
  return <Suspense><LearnContent /></Suspense>
}
