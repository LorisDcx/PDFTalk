'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ImportDocumentButton } from '@/components/document-import'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { LearningWorkspace } from '@/components/learning-workspace'
import { useLanguage } from '@/lib/i18n'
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
  const document = documents.find(item => item.id === selectedDocument)
  return <div className="cd-page">
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="max-w-3xl">
        <h1 className="cd-title">{language === 'fr' ? 'Apprendre' : 'Learn'}</h1>
        <p className="mt-3 leading-6 text-[var(--cd-muted)]">{language === 'fr' ? 'Choisis un sujet et un objectif pour construire ton programme de leçons.' : 'Choose a topic and a goal to build your lesson plan.'}</p>
      </header>
      <section className="space-y-4" aria-label={copy.source}>
        <fieldset className="flex w-fit max-w-full gap-1 rounded-2xl bg-[#eee6df] p-1">
          <legend className="sr-only">{copy.source}</legend>
          {(['topic', 'pdf'] as const).map(mode => <label key={mode} className={`relative flex min-h-11 cursor-pointer items-center justify-center rounded-xl px-4 py-2 text-center text-sm font-semibold focus-within:ring-2 focus-within:ring-[var(--cd-brand)] ${sourceMode === mode ? 'bg-white shadow-sm' : 'text-[var(--cd-muted)]'}`}>
            <input type="radio" name="learning-source" checked={sourceMode === mode} onChange={() => setSourceMode(mode)} className="sr-only" />
            {mode === 'topic' ? copy.subject : copy.pdf}
          </label>)}
        </fieldset>
        {sourceMode === 'pdf' && <>
          {loadingDocuments ? <p role="status" className="flex items-center gap-2 text-base"><Loader2 className="size-5 animate-spin" />{copy.loading}</p> : documentsError ? <div role="alert"><p className="text-base text-red-900">{copy.documentsError}</p><button type="button" onClick={() => void loadDocuments()} className="mt-2 min-h-11 font-semibold text-[var(--cd-brand)] underline">{copy.retry}</button></div> : documents.length ? <label className="block max-w-2xl text-base font-semibold">{copy.choose}<select value={selectedDocument} onChange={event => setSelectedDocument(event.target.value)} className="mt-2 block min-h-11 w-full rounded-xl border border-[var(--cd-line)] bg-white px-3 py-3 text-base"><option value="">{copy.choose}</option>{documents.map(item => <option key={item.id} value={item.id}>{item.file_name}</option>)}</select></label> : <p className="text-base text-[var(--cd-muted)]">{copy.noDocuments}</p>}
          {!loadingDocuments && !documentsError && requestedDocument && selectedDocument === requestedDocument && !document && <p role="alert" className="text-base text-red-900">{copy.unavailable}</p>}
          <ImportDocumentButton variant="outline" className="cd-outline">{copy.upload}</ImportDocumentButton>
        </>}
      </section>
      {(sourceMode === 'topic' || (document && !documentsError && !loadingDocuments)) && <LearningWorkspace key={`${user.id}:${sourceMode === 'pdf' ? document?.id : 'topic'}:${language}`} userId={user.id} documentId={sourceMode === 'pdf' ? document?.id : null} documentName={sourceMode === 'pdf' ? document?.file_name : undefined} />}
    </div>
  </div>
}

export default function LearnPage() {
  return <Suspense><LearnContent /></Suspense>
}
