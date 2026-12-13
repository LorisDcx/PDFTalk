'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ImportDocumentButton } from '@/components/document-import'
import Link from 'next/link'
import { PdfSplit, usePdfPanel, type PdfSource } from '@/components/pdf-panel'
import { documentTitle } from '@/lib/learning-presentation'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { coursesHref, workspaceLabels } from '@/lib/workspace-navigation'
import { LearningWorkspace } from '@/components/learning-workspace'
import { useLanguage } from '@/lib/i18n'
import { courseKey, listCourses } from '@/lib/learning-history'
import { learningCopy } from '@/lib/learning-copy'
import { createClient } from '@/lib/supabase/client'

function LearnContent() {
  const { user, isLoading } = useAuth()
  const { language } = useLanguage()
  const copy = learningCopy[language === 'fr' ? 'fr' : 'en']
  const router = useRouter()
  const query = useSearchParams()
  const requestedDocument = query.get('document')
  const [findingCourse, setFindingCourse] = useState(!requestedDocument && !query.has('new') && !query.has('resume') && !query.has('library'))
  const [documents, setDocuments] = useState<PdfSource[]>([])
  const [loadingDocuments, setLoadingDocuments] = useState(true)
  const [documentsError, setDocumentsError] = useState(false)
  const [sourceMode, setSourceMode] = useState<'topic' | 'pdf'>(requestedDocument ? 'pdf' : 'topic')
  const [selectedDocument, setSelectedDocument] = useState(requestedDocument || '')
  const [startingNew, setStartingNew] = useState(query.get('new') === '1')
  const [resumeKey, setResumeKey] = useState(query.get('resume') || undefined)
  const [course, setCourse] = useState<{ revision: number; key: string; documentId: string | null } | null>(null)
  const [supabase] = useState(() => createClient())
  const document = sourceMode === 'pdf' ? documents.find(item => item.id === selectedDocument) : undefined
  const panel = usePdfPanel(document || null)
  const fr = language === 'fr'
  const fromDocument = !!document && !!requestedDocument && selectedDocument === requestedDocument && !startingNew

  const loadDocuments = useCallback(async (signal?: AbortSignal) => {
    if (!user) return
    setLoadingDocuments(true)
    setDocumentsError(false)
    let request = supabase.from('documents').select('id, file_name, pages_count, file_path').eq('user_id', user.id).eq('status', 'completed').order('created_at', { ascending: false })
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

  // Legacy links without a destination still resume the most recent unfinished lesson.
  useEffect(() => {
    if (!findingCourse || !user) return
    const timer = window.setTimeout(() => {
      try {
        const last = listCourses(localStorage, user.id, language).courses.find(item => item.session.completed.length < item.session.plan.steps.length)
        if (last) {
          setCourse({ revision: 1, key: last.key, documentId: last.documentId })
          setSourceMode(last.documentId ? 'pdf' : 'topic')
          setSelectedDocument(last.documentId || '')
        } else setStartingNew(true)
      } catch { setStartingNew(true) }
      setFindingCourse(false)
    }, 0)
    return () => clearTimeout(timer)
  }, [findingCourse, user, language])

  if (isLoading || !user || findingCourse || (resumeKey && requestedDocument && loadingDocuments)) return <div role="status" className="flex min-h-[60vh] items-center justify-center gap-2"><Loader2 className="size-6 animate-spin" /><span suppressHydrationWarning>{copy.loading}</span></div>
  const baseKey = courseKey(user.id, requestedDocument, language)
  const resume = resumeKey === 'original' ? baseKey : resumeKey && /^[a-f0-9-]{36}$/i.test(resumeKey) ? baseKey + ':' + resumeKey : undefined
  const setup = <div className="space-y-5">
      {fromDocument && <Link className="cd-link max-w-full" href={`/documents/${document.id}`}><ArrowLeft /><span className="truncate">{fr ? 'Fiche' : 'Notes'} · {documentTitle(document.file_name)}</span></Link>}
      <header className="cd-learn-heading flex flex-wrap items-center justify-between gap-3">
        <h1 className="cd-title">{fromDocument ? (fr ? 'Parcours guidé' : 'Guided course') : workspaceLabels[language].create}</h1>
        <p className="w-full leading-6 text-[var(--cd-muted)]">{document
          ? (fr ? 'Choisis comment travailler ce PDF. Tu verras le plan avant de commencer la première leçon.' : 'Choose how to study this PDF. Review the plan before starting the first lesson.')
          : sourceMode === 'pdf' ? (fr ? 'Choisis le PDF qui servira de base à tes leçons.' : 'Choose the PDF to base your lessons on.')
          : (fr ? 'Pars d’un sujet ou d’un PDF. Tu pourras vérifier le plan avant de commencer les leçons.' : 'Start with a topic or a PDF. Review your course plan before the first lesson.')}</p>
      </header>
      {!fromDocument && <section className="cd-learn-source space-y-4" aria-label={copy.source}>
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
      </section>}
    </div>
  return <PdfSplit panel={panel}><div className="cd-page cd-learn">
    {resume && requestedDocument && !loadingDocuments && !document && <p role="alert" className="cd-alert mb-5">
      {documentsError ? copy.documentsError : copy.unavailable}
      {documentsError && <button className="cd-link ms-2" onClick={() => void loadDocuments()}>{copy.retry}</button>}
    </p>}
    {sourceMode === 'topic' || course?.documentId || (resume && requestedDocument && !loadingDocuments) || (document && !documentsError && !loadingDocuments)
      ? <LearningWorkspace key={`${user.id}:${sourceMode === 'pdf' ? selectedDocument : 'topic'}:${language}:${course?.revision || 0}`} selectedKey={course?.key || resume} setup={setup} startNew={startingNew} onNew={() => { setStartingNew(true); window.history.replaceState(null, '', document ? `/apprendre?new=1&document=${document.id}` : '/apprendre?new=1') }} onResume={() => setStartingNew(false)} userId={user.id} documentId={sourceMode === 'pdf' ? selectedDocument : null} documentName={document?.file_name} onOpenSource={document ? panel.openPdf : undefined} pdfToggle={document && panel.toggle} />
      : setup}
  </div></PdfSplit>
}

function CourseRoute() {
  const params = useSearchParams()
  const router = useRouter()
  const legacyLibrary = params.get('library') === '1'
  useEffect(() => {
    if (legacyLibrary) router.replace(coursesHref)
  }, [legacyLibrary, router])
  if (legacyLibrary) return <div role="status" className="cd-page"><Loader2 className="animate-spin" /></div>
  // Same-path navigation (e.g. Create while reading) must start a fresh workspace.
  return <LearnContent key={params.toString()} />
}

export default function LearnPage() {
  return <Suspense><CourseRoute /></Suspense>
}
