'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpenText, CalendarDays, GraduationCap, Layers3, ListChecks, Loader2 } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { ImportDocumentButton } from '@/components/document-import'
import { getPageBalance } from '@/lib/page-balance'
import { courseHref, listCourses } from '@/lib/learning-history'
import { courseHeading, documentTitle, stepTitle } from '@/lib/learning-presentation'
import { quizDraftKey, resumeQuiz } from '@/lib/quiz-resume'
import { CourseCover, StudyArt } from '@/components/study-art'
import { UsageCard } from '@/components/usage-card'
import { WorkspaceTutorialButton } from '@/components/workspace-onboarding'
import { Skeleton } from '@/components/ui/skeleton'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n'
import { isCourseQuestion } from '@/lib/course-question-quality'
import { selectStudyCards } from '@/lib/study-scheduler'
import { readStudyProgress, STUDY_PROGRESS_EVENT } from '@/lib/study-progress-storage'
import type { Document } from '@/types/database'

type Suggestion = {
  href: string; title: string; label: string; detail: string; action: string
  icon: typeof BookOpenText; documentId?: string; position?: number; total?: number
}
type Activity = { recent: Document[]; focus?: Document; cardIds: string[] }

export default function DashboardPage() {
  const { user, profile, isLoading } = useAuth()
  const { t, language } = useLanguage()
  const fr = language === 'fr'
  const firstName = profile?.name?.trim().split(/\s+/)[0]
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ owner: string; activity: Activity | null }>()
  const [selection, setSelection] = useState<{ activity: Activity; lang: string; choice?: Suggestion }>()
  const userId = user?.id
  const activity = userId && result?.owner === userId ? result.activity : undefined

  useEffect(() => {
    if (!userId) return
    const db = createClient()
    let current = true
    async function load(owner: string) {
      const { data, error } = await db.from('documents').select('*').eq('user_id', owner)
        .order('created_at', { ascending: false }).limit(4)
      if (error) throw error
      const recent: Document[] = (data || []).slice(0, 4)
      let lastId: string | null = null
      try { lastId = localStorage.getItem(`cramdesk-last-document:${owner}`) } catch { /* Optional on this device. */ }
      let last = recent.find(item => item.id === lastId)
      if (!last && lastId && recent.length) {
        const { data: older } = await db.from('documents').select('*').eq('user_id', owner).eq('id', lastId).maybeSingle()
        last = older ?? undefined
      }
      const focus = last ?? recent.find(item => item.status === 'completed') ?? recent[0]
      let cardIds: string[] = []
      if (focus?.status === 'completed') {
        const { data: cards, error: cardError } = await db.from('flashcards').select('id, question').eq('document_id', focus.id)
        if (!cardError) cardIds = (cards || []).filter(card => isCourseQuestion(card.question)).map(card => card.id)
      }
      if (current) setResult({ owner, activity: { recent, focus, cardIds } })
    }
    load(userId).catch(() => { if (current) setResult({ owner: userId, activity: null }) })
    return () => { current = false }
  }, [userId, attempt])

  // One recommendation. Prefer a paused session, then due cards, then reading.
  useEffect(() => {
    if (!activity || !userId) return
    const owner = userId
    const current = activity
    const { focus, cardIds } = current
    function suggest(): Suggestion | undefined {
      try {
        const course = listCourses(localStorage, owner, language).courses.find(item => item.session.completed.length < item.session.plan.steps.length)
        const quiz = focus?.status === 'completed' && resumeQuiz(localStorage.getItem(quizDraftKey(owner, focus.id, language)), new Set(cardIds))
        if (focus && quiz && (!course || quiz.updated > course.updated)) {
          return { href: `/documents/${focus.id}?view=quiz&resume=1`, title: documentTitle(focus.file_name), documentId: focus.id,
            label: fr ? 'Quiz en cours' : 'Quiz in progress', icon: ListChecks,
            detail: `Question ${quiz.currentIndex + 1} ${fr ? 'sur' : 'of'} ${quiz.questions.length}`,
            position: quiz.currentIndex + 1, total: quiz.questions.length,
            action: fr ? 'Reprendre le quiz' : 'Resume quiz' }
        }
        if (course) {
          const { plan, activeStep, lessons } = course.session
          const position = activeStep + 1
          return { href: courseHref(course), title: courseHeading(plan.title, fr).title, documentId: course.documentId || undefined,
            label: fr ? 'Parcours guidé' : 'Guided course', icon: GraduationCap,
            detail: `${fr ? 'Étape' : 'Step'} ${position} ${fr ? 'sur' : 'of'} ${plan.steps.length} · ${stepTitle(plan.steps[activeStep].title)}`,
            position, total: plan.steps.length,
            action: lessons[activeStep] ? (fr ? 'Reprendre la leçon' : 'Resume lesson') : (fr ? 'Continuer le parcours' : 'Continue course') }
        }
      } catch { /* Local history is optional. Reading is still available. */ }
      if (!focus) return
      const title = documentTitle(focus.file_name)
      const documentId = focus.id
      const href = '/documents/' + documentId
      if (focus.status === 'failed') return { title, documentId, href, icon: BookOpenText, label: fr ? 'Import interrompu' : 'Import interrupted',
        detail: fr ? 'Ton PDF est enregistré. Tu peux reprendre son analyse.' : 'Your PDF is saved. You can retry the analysis.',
        action: fr ? 'Retrouver mon PDF' : 'Open my PDF' }
      if (focus.status === 'processing') return { title, documentId, href, icon: Loader2, label: fr ? 'Import en cours' : 'Import in progress',
        detail: t('aiAnalyzing'), action: fr ? 'Suivre la préparation' : 'Check progress' }
      const due = selectStudyCards(cardIds.map(id => ({ id })), readStudyProgress(owner, cardIds)).length
      if (due) return { title, documentId, href: `/flashcards?document=${documentId}&study=due`, icon: Layers3,
        label: fr ? 'Révision du jour' : 'Today’s review',
        detail: fr ? 'Commence par les cartes prioritaires de ce document.' : 'Start with the priority cards from this document.',
        action: fr ? `Réviser ${due} carte${due > 1 ? 's' : ''}` : `Review ${due} card${due > 1 ? 's' : ''}` }
      return { title, documentId, href, icon: BookOpenText, label: fr ? 'Fiche de révision' : 'Study notes',
        detail: fr ? 'Retrouve les idées clés et pose tes questions sur ce PDF.' : 'Read the key ideas and ask questions about this PDF.',
        action: fr ? 'Lire la fiche' : 'Read notes' }
    }
    const update = () => setSelection({ activity: current, lang: language, choice: suggest() })
    const initial = window.setTimeout(update, 0)
    const timer = window.setInterval(update, 60000)
    window.addEventListener('focus', update)
    window.addEventListener('storage', update)
    window.addEventListener(STUDY_PROGRESS_EVENT, update)
    return () => {
      clearTimeout(initial)
      clearInterval(timer)
      window.removeEventListener('focus', update)
      window.removeEventListener('storage', update)
      window.removeEventListener(STUDY_PROGRESS_EVENT, update)
    }
  }, [userId, activity, language, fr, t])

  const choice = selection?.choice
  const recent = activity?.recent.filter(item => item.id !== choice?.documentId).slice(0, 3) || []
  const date = new Intl.DateTimeFormat(language, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
  const balance = profile && getPageBalance(profile)

  return <div className="cd-page cd-today">
    <header className="cd-page-heading">
      <div className="min-w-0">
        <p className="cd-kicker mb-2" suppressHydrationWarning><CalendarDays className="size-4" aria-hidden />{date}</p>
        <h1 className="cd-title">{fr ? 'Bonjour' : 'Hello'}{firstName && <>, <em>{firstName}</em></>}{fr ? ' !' : '!'}</h1>
      </div>
    </header>
    {isLoading || activity === undefined || (activity && (selection?.activity !== activity || selection.lang !== language)) ? (
      <div role="status" aria-label={t('processing')}><Skeleton className="h-64 rounded-3xl" /><Skeleton className="mt-8 h-24 rounded-3xl" /></div>
    ) : !activity ? (
      <div role="alert" className="cd-alert">
        <p>{fr ? 'Ta bibliothèque est temporairement indisponible. Tes documents sont conservés.' : 'Your library is temporarily unavailable. Your documents are safe.'}</p>
        <button className="cd-outline mt-4" onClick={() => { setResult(undefined); setAttempt(value => value + 1) }}>{fr ? 'Réessayer' : 'Try again'}</button>
      </div>
    ) : <>
      {balance && (!balance.active || !balance.remaining) && <UsageCard />}
      <section className="cd-feature">
        {choice ? <div className="min-w-0">
          <p className="cd-kicker mb-4"><choice.icon className="size-4" aria-hidden />{choice.label}</p>
          <h2 className="line-clamp-2" title={choice.title}>{choice.title}</h2>
          <p className="mt-3 break-words">{choice.detail}</p>
          {choice.total && choice.position && choice.total <= 10 && <div aria-hidden className="cd-position">
            {Array.from({ length: choice.total }, (_, i) => <span key={i} data-current={i < choice.position! || undefined} />)}
          </div>}
          <Link className="cd-action mt-6" href={choice.href}>{choice.action}<ArrowRight /></Link>
        </div> : <div>
          <p className="cd-kicker mb-4"><BookOpenText className="size-4" />{fr ? 'Première séance' : 'First session'}</p>
          <h2>{fr ? 'Quel cours veux-tu réviser ?' : 'What would you like to study?'}</h2>
          <p className="mt-3">{user?.user_metadata.signup_source === 'quizlet-guide'
              ? (fr ? 'Choisis ton cours pour préparer tes premières cartes. Tu pourras vérifier chaque réponse dans ton PDF.' : 'Choose your course PDF to create your first flashcards. Check each answer against the original text.')
              : (fr ? 'Importe un PDF pour lire sa fiche ou choisis un sujet pour apprendre pas à pas.' : 'Upload a PDF for study notes or choose a topic to learn step by step.')}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1">
            <ImportDocumentButton className="cd-action">{fr ? 'Importer mon cours' : 'Upload my PDF'}</ImportDocumentButton>
            <Link className="cd-link" href="/apprendre?new=1">{fr ? 'Partir d’un sujet libre' : 'Start with a topic'}<ArrowRight /></Link>
          </div>
        </div>}
        <StudyArt />
      </section>
      {choice && <div className="cd-launch">
        <ImportDocumentButton variant="ghost" className="cd-start">
          <strong>{fr ? 'Importer un PDF' : 'Upload a PDF'}</strong>
          <span>{fr ? 'Obtenir une fiche et réviser' : 'Get study notes and practise'}</span>
        </ImportDocumentButton>
        <Link className="cd-start" href="/apprendre?new=1">
          <GraduationCap aria-hidden />
          <span><strong>{fr ? 'Créer un parcours' : 'Create a course'}</strong>
          <span>{fr ? 'À partir d’un sujet ou d’un PDF' : 'From a topic or a PDF'}</span></span>
        </Link>
      </div>}
      {!!recent.length && <section className="mt-8">
        <h2 className="cd-heading mb-4">{fr ? 'Documents récents' : 'Recent documents'}</h2>
        <ul className="cd-panel cd-row-list divide-y divide-[var(--cd-line)]">
          {recent.map(item => <li key={item.id}>
            <Link className="cd-cover-link" href={`/documents/${item.id}`} title={item.file_name}>
              <CourseCover id={item.id} />
              <span className="flex-1 min-w-0">
                <strong className="block font-semibold truncate">{documentTitle(item.file_name)}</strong>
                <span className="cd-meta">{item.status === 'failed' ? (fr ? 'Import interrompu' : 'Import interrupted') : item.status === 'processing' ? t('processing') :
                  `PDF · ${item.pages_count} page${item.pages_count === 1 ? '' : 's'}`}</span>
              </span>
              <span className="cd-meta hidden sm:block">{new Date(item.created_at).toLocaleDateString(language, { dateStyle: 'medium' })}</span>
              <ArrowRight className="size-4 text-[var(--cd-muted)]" aria-hidden />
            </Link>
          </li>)}
        </ul>
      </section>}
    </>}
    <div className="mt-6"><WorkspaceTutorialButton /></div>
  </div>
}
