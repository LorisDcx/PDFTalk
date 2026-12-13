'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  AlertCircle, ArrowLeft, BookOpenText, Check, CheckCircle2, Clock3, Copy,
  ChevronDown, ChevronRight, Eye, FileText, Presentation,
  GraduationCap, Layers3, ListChecks, Loader2, Menu, MessageCircle,
  PanelLeftClose, PanelLeftOpen, BookText, ArrowRight,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { useAuth } from '@/components/auth-provider'
import { DocumentSidebar } from '@/components/document-sidebar'
import { Flashcards } from '@/components/flashcards'
import { PDFChat } from '@/components/pdf-chat'
import { usePdfPanel } from '@/components/pdf-panel'
import { workspaceLabels } from '@/lib/workspace-navigation'
import { courseHref, listCourses } from '@/lib/learning-history'
import { documentTitle } from '@/lib/learning-presentation'
import { CourseCover } from '@/components/study-art'
import { isCourseQuestion } from '@/lib/course-question-quality'
import { Quiz } from '@/components/quiz'
import { Slides } from '@/components/slides'
import { TranslateButton } from '@/components/translate-button'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useToast } from '@/components/ui/use-toast'
import { useLanguage } from '@/lib/i18n'
import { createClient } from '@/lib/supabase/client'
import { cleanSummaryItem } from '@/lib/study-language'
import type { Document, DocumentDigest, Summary } from '@/types/database'

type WorkspaceView = 'summary' | 'quiz' | 'cards' | 'chat'
type FlashcardItem = { id: string; question: string; answer: string; sourceRef?: string }

export default function DocumentPage() {
  const { id: documentId } = useParams<{ id: string }>()
  const router = useRouter()
  const { user, isLoading: authLoading, refreshProfile } = useAuth()
  const userId = user?.id
  const { toast } = useToast()
  const { t, language } = useLanguage()
  const [supabase] = useState(() => createClient())
  const [document, setDocument] = useState<Document | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [digest, setDigest] = useState<DocumentDigest | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [activeView, setActiveView] = useState<WorkspaceView>('summary')
  const [regenerating, setRegenerating] = useState(false)
  const [regenerationError, setRegenerationError] = useState<'access' | 'service' | null>(null)
  const [openCardsQuiz, setOpenCardsQuiz] = useState(false)
  const [desktopLibraryOpen, setDesktopLibraryOpen] = useState(false)
  const [mobileLibraryOpen, setMobileLibraryOpen] = useState(false)
  const {
    openPdf, pdfVisible, tabs, toggle, workspaceRef, mobilePane, pdfPaneWidth, tutorWidth, pane, selectedPage,
  } = usePdfPanel(document, 'document')
  const [beforeChat, setBeforeChat] = useState<WorkspaceView>('summary')
  const [menuOpen, setMenuOpen] = useState(false)
  const [linked, setLinked] = useState<{ id: string; href: string; step: number; total: number }>()
  const [staleAttempt, setStaleAttempt] = useState('')
  const [retrying, setRetrying] = useState(false)
  const [translatedSummary, setTranslatedSummary] = useState<string[] | null>(null)
  const [translatedReview, setTranslatedReview] = useState<string | null>(null)
  const [translatedEasyReading, setTranslatedEasyReading] = useState<string | null>(null)
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([])
  const [cardState, setCardState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    if (!userId) return
    const refresh = () => {
      try {
        const course = listCourses(localStorage, userId, language).courses.find(item => item.documentId === documentId)
        setLinked(course && { id: documentId, href: courseHref(course), step: course.session.activeStep + 1, total: course.session.plan.steps.length })
      } catch { setLinked(undefined) }
    }
    const timer = window.setTimeout(refresh, 0)
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    return () => { clearTimeout(timer); window.removeEventListener('focus', refresh); window.removeEventListener('storage', refresh) }
  }, [documentId, userId, language])

  const loadDocument = useCallback(async () => {
    if (!userId || !documentId) return
    const { data: doc, error } = await supabase
      .from('documents')
      .select('*')
      .eq('id', documentId)
      .eq('user_id', userId)
      .single() as { data: Document | null; error: unknown }

    if (error || !doc) {
      setLoadError(true)
      setIsLoading(false)
      return
    }

    setDocument(doc)
    setLoadError(false)
    if (doc.status === 'completed') {
      const { data } = await supabase
        .from('summaries')
        .select('*')
        .eq('document_id', doc.id)
        .single() as { data: Summary | null; error: unknown }
      if (data) {
        setSummary(data)
        setDigest({
          documentType: doc.document_type || 'Document',
          summary: data.summary as string[],
          keyClauses: data.key_clauses as DocumentDigest['keyClauses'],
          risks: data.risks as DocumentDigest['risks'],
          questions: (data.questions as string[] || []).filter(isCourseQuestion),
          actions: data.actions as DocumentDigest['actions'],
        })
      }
    }
    setIsLoading(false)
  }, [documentId, supabase, userId])

  useEffect(() => {
    if (!authLoading && !userId) router.replace('/login')
  }, [authLoading, router, userId])

  useEffect(() => {
    if (!userId) return
    let active = true
    queueMicrotask(() => { if (active) void loadDocument() })
    return () => { active = false }
  }, [loadDocument, userId])

  useEffect(() => {
    function syncView() {
      const query = new URLSearchParams(window.location.search)
      const view = query.get('view')
      if (view === 'learn') {
        router.replace('/apprendre?document=' + encodeURIComponent(documentId))
        return
      }
      const fromCards = view === 'tools' && query.get('quiz') === 'cards'
      setActiveView(view === 'tools' ? (fromCards ? 'quiz' : 'cards') :
        view === 'cards' || view === 'quiz' || view === 'chat' ? view : 'summary')
      setOpenCardsQuiz(fromCards)
      setMenuOpen(false)
    }
    const timer = window.setTimeout(syncView, 0)
    window.addEventListener('popstate', syncView)
    return () => { clearTimeout(timer); window.removeEventListener('popstate', syncView) }
  }, [documentId, router])

  useEffect(() => {
    if (!userId || document?.user_id !== userId || document.status !== 'completed') return
    try { localStorage.setItem(`cramdesk-last-document:${userId}`, document.id) } catch { /* Optional on this device */ }
  }, [document, userId])

  function showView(view: WorkspaceView) {
    setMenuOpen(false)
    if (view === activeView) return
    if (view === 'chat') setBeforeChat(activeView)
    setOpenCardsQuiz(false)
    setActiveView(view)
    const url = new URL(window.location.href)
    url.searchParams.delete('quiz')
    url.searchParams.delete('resume')
    if (view === 'summary') url.searchParams.delete('view')
    else url.searchParams.set('view', view)
    window.history.pushState(null, '', url)
    window.scrollTo({ top: 0 })
  }

  // The processing page actually checks for completion; the timer stops on unmount
  // or as soon as the status changes.
  useEffect(() => {
    if (document?.status !== 'processing' || !userId) return
    let checking = false
    const interval = window.setInterval(async () => {
      if (checking) return
      checking = true
      try {
        const { data } = await supabase
          .from('documents')
          .select('status, processing_started_at')
          .eq('id', documentId)
          .eq('user_id', userId)
          .single()
        if (data?.status && (data.status !== 'processing' || data.processing_started_at !== document.processing_started_at)) await loadDocument()
        else if (data?.processing_started_at && Date.parse(data.processing_started_at) < Date.now() - 120000) setStaleAttempt(data.processing_started_at)
      } finally {
        checking = false
      }
    }, 5000)
    return () => window.clearInterval(interval)
  }, [document?.status, document?.processing_started_at, documentId, loadDocument, supabase, userId])

  const copyText = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content)
      toast({ title: t('copied') })
    } catch {
      toast({ title: t('error'), description: t('unexpectedError'), variant: 'destructive' })
    }
  }

  const regenerateNotes = async () => {
    if (!document || regenerating) return
    setRegenerating(true)
    setRegenerationError(null)
    try {
      const response = await fetch(`/api/documents/${document.id}/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language }),
      })
      const result = await response.json().catch(() => ({}))
      if (response.status === 403 && result.code === 'access_expired') {
        setRegenerationError('access')
        return
      }
      if (!response.ok || !result.digest || typeof result.easyReading !== 'string') throw new Error(result.error || t('unexpectedError'))
      const updatedDigest = result.digest as DocumentDigest
      setDigest(updatedDigest)
      setSummary(previous => previous ? {
        ...previous,
        summary: updatedDigest.summary,
        key_clauses: updatedDigest.keyClauses,
        risks: updatedDigest.risks,
        questions: updatedDigest.questions,
        actions: updatedDigest.actions,
        easy_reading: result.easyReading,
      } : previous)
      setDocument(previous => previous ? { ...previous, document_type: updatedDigest.documentType } : previous)
      setTranslatedSummary(null)
      setTranslatedEasyReading(null)
      setTranslatedReview(null)
      toast({ title: t('studyNotesUpdated') })
    } catch (error) {
      console.error('Study notes regeneration failed:', error)
      setRegenerationError('service')
    } finally {
      setRegenerating(false)
    }
  }

  const retryAnalysis = async () => {
    if (!document || retrying) return
    setRetrying(true)
    try {
      const response = await fetch('/api/process-document', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: document.id, filePath: document.file_path, fileName: document.file_name, language }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (['quota_exceeded', 'insufficient_pages', 'daily_limit_reached'].includes(result.code)) throw new Error(t('insufficientPages'))
        if (result.code === 'subscription_expired') throw new Error(t('accessExpired'))
        throw new Error(language === 'fr' ? 'Analyse indisponible pour le moment. Ton PDF reste enregistré.' : 'Analysis is temporarily unavailable. Your PDF is still saved.')
      }
      void refreshProfile().catch(() => undefined)
      await loadDocument()
      toast({ title: t('documentUploaded'), description: language === 'fr' ? 'Ton document est prêt à réviser.' : 'Your document is ready to study.' })
    } catch (error) {
      toast({ title: t('error'), description: error instanceof Error ? error.message : t('unexpectedError'), variant: 'destructive' })
      await loadDocument()
    } finally { setRetrying(false) }
  }

  if (authLoading || isLoading || !userId) {
    return <div className="flex min-h-[60vh] items-center justify-center bg-[#f8f5f0]">
      <Loader2 className="size-7 animate-spin text-[#673b58]" aria-label={t('processing')} />
    </div>
  }

  if (loadError || !document) {
    return <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 bg-[#f8f5f0] px-6 text-center text-[#291c2b]">
      <FileText className="size-10 text-[#9b8493]" />
      <h1 className="font-editorial text-3xl">{t('notAvailable')}</h1>
      <Button asChild variant="outline"><Link href="/documents">{t('myDocuments')}</Link></Button>
    </div>
  }

  const fr = language === 'fr'
  const course = linked?.id === documentId ? linked : undefined
  const guided = course ? (fr ? 'Reprendre le parcours' : 'Resume course') : (fr ? 'Parcours guidé' : 'Guided course')
  const guidedHref = course?.href || `/apprendre?document=${document.id}`
  const tools = [
    { id: 'summary', label: fr ? 'Fiche de révision' : 'Study notes', icon: BookOpenText },
    { id: 'quiz', label: 'Quiz', icon: ListChecks },
    { id: 'cards', label: 'Flashcards', icon: Layers3 },
  ] as const
  const current = tools.find(tool => tool.id === (activeView === 'chat' ? beforeChat : activeView)) || tools[0]
  const navItem = (tool: typeof tools[number]) => <button key={tool.id} type="button" className="cd-rail-item"
    aria-current={current.id === tool.id && activeView !== 'chat' ? 'page' : undefined} onClick={() => showView(tool.id)}>
    <tool.icon aria-hidden />{tool.label}
  </button>

  return (
    <div className="student-document-shell min-h-[calc(100vh-4rem)] bg-[#faf8f5] text-[#291c2b] lg:flex">
      {desktopLibraryOpen && <aside className="hidden w-72 shrink-0 border-r border-[#e8dedb] lg:sticky lg:top-16 lg:block lg:h-[calc(100vh-4rem)]">
        <DocumentSidebar currentDocumentId={document.id} />
      </aside>}

      <Sheet open={mobileLibraryOpen} onOpenChange={setMobileLibraryOpen}>
        <SheetContent side="left" className="w-[min(88vw,340px)] border-[#e8dedb] bg-[#f8f5f0] p-0 lg:hidden">
          <SheetHeader className="sr-only"><SheetTitle>{t('myDocuments')}</SheetTitle></SheetHeader>
          <DocumentSidebar currentDocumentId={document.id} onSelect={() => setMobileLibraryOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="min-w-0 flex-1">
        <header className="cd-document-heading">
          <div className="flex items-center gap-2 text-sm text-[var(--cd-muted)]">
            <button type="button" className="-ms-2 grid size-11 place-items-center rounded-lg hover:bg-white lg:hidden" onClick={() => setMobileLibraryOpen(true)} aria-label={fr ? 'Ouvrir les dossiers' : 'Open folders'}>
              <Menu className="size-5" />
            </button>
            <button type="button" className="-ms-2 hidden size-11 place-items-center rounded-lg hover:bg-white lg:grid" onClick={() => setDesktopLibraryOpen(value => !value)} aria-expanded={desktopLibraryOpen} aria-label={fr ? 'Mes dossiers' : 'My folders'}>
              {desktopLibraryOpen ? <PanelLeftClose className="size-5" /> : <PanelLeftOpen className="size-5" />}
            </button>
            <Link href="/documents" className="inline-flex min-h-11 items-center gap-1 hover:text-[var(--cd-brand)]">{t('myDocuments')}</Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <span>PDF · {document.pages_count} {document.pages_count === 1 ? 'page' : 'pages'}</span>
          </div>
          <div className="cd-document-title">
            <CourseCover id={document.id} />
            <h1 className="line-clamp-2" title={document.file_name}>{documentTitle(document.file_name)}</h1>
            {digest && toggle}
          </div>
        </header>

        {document.status === 'processing' && document.processing_started_at !== staleAttempt ? (
          <div className="mx-auto max-w-3xl px-5 py-20 text-center">
            <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-2xl bg-[#eee1e9] text-[#673b58]"><Loader2 className="size-7 animate-spin" /></div>
            <h2 className="font-editorial text-3xl">{t('processing')}</h2>
            <p className="mt-3 text-[#756772]">{t('aiAnalyzing')}</p>
          </div>
        ) : document.status !== 'completed' ? (
          <div className="mx-auto max-w-3xl px-5 py-20 text-center">
            <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-2xl bg-[#f7e6e2] text-[#a0443d]"><AlertCircle className="size-7" /></div>
            <h2 className="cd-heading">{language === 'fr' ? 'L’analyse s’est interrompue' : 'Analysis stopped'}</h2>
            <p className="mt-3 text-[var(--cd-muted)]">{language === 'fr' ? 'Ton PDF est enregistré. Relance la préparation de ta fiche sans le réimporter.' : 'Your PDF is saved. Retry the analysis without uploading it again.'}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button onClick={() => void retryAnalysis()} disabled={retrying} className="cd-action">{retrying && <Loader2 className="mr-2 size-4 animate-spin" />}{retrying ? t('processing') : language === 'fr' ? 'Relancer l’analyse' : 'Retry analysis'}</Button>
              <Button asChild variant="outline"><Link href="/dashboard"><ArrowLeft className="mr-2 size-4" />{workspaceLabels[language].desk}</Link></Button>
            </div>
          </div>
        ) : !digest ? (
          <div className="mx-auto max-w-3xl px-5 py-20 text-center">
            <h2 className="font-editorial text-3xl">{t('notAvailable')}</h2>
            <Button variant="outline" className="mt-6" onClick={() => void loadDocument()}>{fr ? 'Réessayer' : 'Try again'}</Button>
          </div>
        ) : (
          <div className="cd-studio">
              {tabs}
              <div ref={workspaceRef} className="cd-desk" data-view={activeView} data-split={pdfVisible || undefined} data-pane={mobilePane}
                style={{ '--document-pdf-width': `${pdfPaneWidth}px`, '--desk-tutor-width': `${tutorWidth}px` } as React.CSSProperties}>
                <nav className="cd-rail" aria-label={fr ? 'Étudier ce PDF' : 'Study this PDF'}>
                  <div className="cd-rail-compact">
                    <button className="cd-outline" aria-expanded={menuOpen} aria-controls="document-sections" onClick={() => setMenuOpen(!menuOpen)}>
                      <current.icon aria-hidden />{current.label}<ChevronDown aria-hidden />
                    </button>
                    <button className="cd-outline" aria-pressed={activeView === 'chat'} onClick={() => showView(activeView === 'chat' ? beforeChat : 'chat')}>
                      <MessageCircle aria-hidden />{activeView === 'chat' ? (fr ? 'Retour' : 'Back') : (fr ? 'Prof' : 'Tutor')}
                    </button>
                  </div>
                  <div className="cd-rail-items" id="document-sections" data-open={menuOpen}>
                    <h2>{fr ? 'Comprendre' : 'Understand'}</h2>
                    {navItem(tools[0])}
                    <Link href={guidedHref} className="cd-rail-item cd-guided">
                      <GraduationCap aria-hidden />
                      <span>{guided}<small>{course ? `${fr ? 'Étape' : 'Step'} ${course.step} / ${course.total}` : (fr ? 'Des leçons pas à pas' : 'Step-by-step lessons')}</small></span>
                    </Link>
                    <h2>{fr ? 'S’entraîner' : 'Practise'}</h2>
                    {tools.slice(1).map(navItem)}
                  </div>
                </nav>
                <div className="cd-reading" hidden={activeView !== 'summary' && activeView !== 'chat'}>
                  {summary?.source_text?.includes('[PARTIAL EXCERPTS') && <p role="status" className="rounded-xl border border-[#e6c9b5] bg-[#fff3e9] p-4 text-base leading-6 text-[#643f32]">{language === 'fr' ? 'Ce document est long : la synthèse utilise des extraits de chaque page. Vérifie les passages importants dans le PDF et pose des questions ciblées.' : 'This document is long: the summary uses excerpts from every page. Check important passages in the PDF and ask focused questions.'}</p>}
                  {summary?.source_text?.includes('[[SOURCE_GAPS]]') && <p role="status" className="rounded-xl border border-[#e6c9b5] bg-[#fff3e9] p-4 text-base leading-6 text-[#643f32]">{language === 'fr' ? 'Certaines pages semblent contenir des images ou des scans : leur texte peut manquer dans cette analyse.' : 'Some pages appear to contain images or scans, so their text may be missing from this analysis.'}</p>}
                  {regenerationError && <p role="alert" className="rounded-xl border border-[#e8c9bd] bg-[#fff6f1] p-4 text-base leading-6 text-[#863c2c]">{regenerationError === 'access' ? t('accessExpired') : t('regenerateStudyNotesError')}</p>}
                  <section className="cd-panel cd-reading-sheet">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cd-line)] pb-3">
                      <h2 className="cd-heading">{language === 'fr' ? 'Synthèse' : 'Summary'}</h2>
                      <div className="flex items-center gap-1">
                        <TranslateButton onRegenerate={() => void regenerateNotes()} regenerating={regenerating} content={digest.summary.join('\n\n')} onTranslate={text => setTranslatedSummary(text.split('\n\n').filter(Boolean))} />
                        <Button type="button" size="icon" variant="ghost" className="size-11" aria-label={t('copySummary')} onClick={() => void copyText((translatedSummary || digest.summary).join('\n'))}><Copy className="size-4" /></Button>
                      </div>
                    </div>
                    {(translatedSummary || digest.summary).length > 0 && <div className="max-w-3xl">
                      <p className="font-editorial text-[clamp(1.3rem,3cqw,1.75rem)] leading-snug text-[#35282d]">{cleanSummaryItem((translatedSummary || digest.summary)[0])}</p>
                    </div>}
                    {(translatedSummary || digest.summary).length > 1 && <div className="mt-8 border-t border-[#eee6e0] pt-7">
                      <h3 className="text-base font-bold text-[#3d3033]">{t('keyIdeas')}</h3>
                      <ol className="mt-3 divide-y divide-[#f0eae5]">
                        {(translatedSummary || digest.summary).slice(1).map((point, index) => <li key={index} className="flex gap-4 py-4 first:pt-2 last:pb-0">
                          <span className="w-6 shrink-0 pt-0.5 text-sm font-semibold tabular-nums text-[#b84432]">{String(index + 1).padStart(2, '0')}</span>
                          <p className="text-base leading-7 text-[#483a47]">{cleanSummaryItem(point)}</p>
                        </li>)}
                      </ol>
                    </div>}
                    <div className="cd-notes-end">
                      <Link href={guidedHref} className="cd-link"><GraduationCap />{course ? guided : fr ? 'Apprendre ce PDF pas à pas' : 'Study this PDF step by step'}<ArrowRight /></Link>
                      <button className="cd-link" type="button" onClick={() => showView('quiz')}>{fr ? 'Passer au quiz' : 'Go to quiz'}<ArrowRight /></button>
                    </div>
                  </section>

                  <div className="cd-panel cd-reading-extras">
                  <details className="group">
                    <summary className="cd-fold"><span><BookText />{t('easyReading')}</span><ChevronRight className="size-5 group-open:rotate-90" /></summary>
                    <section className="border-t border-[var(--cd-line)] p-5 sm:p-8">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-[var(--cd-muted)]">{t('easyReadingDesc')}</p>
                      {summary?.easy_reading && <TranslateButton content={summary.easy_reading} onTranslate={setTranslatedEasyReading} />}
                    </div>
                    {summary?.easy_reading ? <div className="study-chat-answer max-w-3xl text-base leading-8 text-[#4f4050]"><ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[[rehypeKatex, { trust: false, strict: 'ignore', throwOnError: false }]]}>{translatedEasyReading || summary.easy_reading}</ReactMarkdown></div> : <p className="text-base leading-7 text-[var(--cd-muted)]">{language === 'fr' ? 'La lecture simplifiée est indisponible. Ta synthèse reste accessible. Dans le menu « Traduire », choisis « Refaire dans ma langue ».' : 'Simplified reading is unavailable. Your notes are ready. Choose “Recreate in my language” in the Translate menu.'}</p>}
                    </section>
                  </details>
                  {digest.keyClauses?.length > 0 && <details className="group">
                    <summary className="cd-fold">
                      <span className="inline-flex items-center gap-3"><BookOpenText className="size-5 text-[var(--cd-brand)]" />{t('keyClauses')}</span><ChevronRight className="size-5 shrink-0 text-[var(--cd-muted)] transition-transform group-open:rotate-90" />
                    </summary>
                    <div className="border-t border-[var(--cd-line)] px-5 pb-6 sm:px-8">
                      <div className="divide-y divide-[#eee7e3]">
                        {digest.keyClauses.map((concept, index) => <article key={index} className="py-5 first:pt-5 last:pb-0">
                          <h3 className="text-base font-bold text-[#40293a]">{concept.title}</h3>
                          <p className="mt-2 max-w-3xl text-base leading-7 text-[#635961]">{concept.description}</p>
                          {concept.sourceQuote && <button type="button" onClick={() => void openPdf(concept.sourcePage)} className="mt-4 block min-h-11 max-w-3xl border-l-2 border-[#d7ac99] pl-4 text-left text-sm leading-6 text-[#72666a] hover:text-[#a44331] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b84432]"><span className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#a44331]">{language === 'fr' ? 'Extrait du document' : 'From the document'}{concept.sourcePage ? ` · page ${concept.sourcePage}` : ''}</span>“{concept.sourceQuote}”</button>}
                        </article>)}
                      </div>
                      <button type="button" onClick={() => void openPdf()} className="mt-7 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#a44331] hover:underline"><Eye className="size-4" />{language === 'fr' ? 'Vérifier dans le PDF' : 'Check the PDF'}</button>
                    </div>
                  </details>}
                  <details className="group">
                    <summary className="cd-fold">
                      <span><ListChecks />{t('risks')}</span><ChevronRight className="size-5 group-open:rotate-90" />
                    </summary>
                    <section className="border-t border-[var(--cd-line)] p-5 sm:p-8">
                    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                      <span className="font-semibold">{fr ? 'À retenir' : 'Remember'}</span>
                      <TranslateButton content={[...digest.risks.map(item => `${item.title}: ${item.description}`), ...digest.questions].join('\n\n')} onTranslate={setTranslatedReview} />
                    </div>
                    {translatedReview ? <div className="space-y-4"><Button size="sm" variant="outline" onClick={() => setTranslatedReview(null)}>{t('showOriginal')}</Button><p className="whitespace-pre-wrap leading-7 text-[#4f4050]">{translatedReview}</p></div> : digest.risks.length ? <div className={`grid gap-3 ${pdfVisible ? '' : 'sm:grid-cols-2'}`}>
                      {digest.risks.map((point, index) => <article key={index} className="rounded-xl border border-[#eee7e3] bg-[#fbf9f6] p-5">
                        <div className="mb-2 flex items-center gap-2"><CheckCircle2 className="size-4 text-[#87516f]" /><h3 className="font-semibold">{point.title}</h3></div>
                        <p className="text-sm leading-6 text-[#746873]">{point.description}</p>
                      </article>)}
                    </div> : <p className="text-sm text-[#746873]">{t('noRisks')}</p>}
                  </section>

                  <section className="border-t border-[var(--cd-line)] p-5 sm:p-8">
                    <div className="mb-6 flex items-center gap-3"><div className="flex size-9 items-center justify-center rounded-xl bg-[#e6ece6] text-[#496d53]"><ListChecks className="size-4" /></div><h2 className="font-editorial text-2xl sm:text-3xl">{t('questionsToAsk')}</h2></div>
                    {digest.questions.length ? <ol className="space-y-3">{digest.questions.map((question, index) => <li key={index} className="flex gap-4 rounded-xl bg-[#f9f6f2] p-4 text-sm leading-6"><span className="font-editorial text-xl text-[#a4718e]">{index + 1}.</span>{question}</li>)}</ol> : <p className="text-sm text-[#746873]">{t('noQuestions')}</p>}
                  </section>

                  {!!digest.actions?.length && <section className="border-t border-[var(--cd-line)] p-5 sm:p-8">
                    <div className="mb-6 flex items-center gap-3"><Clock3 className="size-5 text-[#87516f]" /><h2 className="font-editorial text-2xl sm:text-3xl">{t('suggestedActions')}</h2></div>
                    <ul className="space-y-3">{digest.actions.map((action, index) => <li key={index} className="flex items-start gap-3 text-sm leading-6 text-[#4f4050]"><Check className="mt-1 size-4 shrink-0 text-[#68856d]" />{action.action}</li>)}</ul>
                  </section>}
                  </details>
                  <details className="group">
                    <summary className="cd-fold"><span className="inline-flex items-center gap-3"><Presentation className="size-5" />{fr ? 'Diaporama' : 'Slides'}</span><ChevronRight className="size-5 group-open:rotate-90" /></summary>
                    <div className="p-4"><Slides key={document.id} documentId={document.id} /></div>
                  </details>
                  </div>
                </div>
                <div hidden={activeView !== 'cards'} className="cd-tool">
                  <Flashcards key={document.id} documentId={document.id} onFlashcardsChange={setFlashcards} onStateChange={setCardState} />
                </div>
                <div hidden={activeView !== 'quiz'} className="cd-tool">
                  <Quiz key={`${userId}:${document.id}:${language}`} documentId={document.id} flashcards={flashcards} cardState={cardState} onViewCards={() => showView('cards')} openFromCards={openCardsQuiz} onAutoOpen={() => setOpenCardsQuiz(false)} />
                </div>
                {pane}
                <aside className="cd-doc-tutor">
                  <PDFChat key={`${userId}:${document.id}:${language}`} documentId={document.id} questions={digest.questions} page={selectedPage} onOpenSource={page => void openPdf(page)} />
                </aside>
              </div>
          </div>
        )}
      </div>
    </div>
  )
}
