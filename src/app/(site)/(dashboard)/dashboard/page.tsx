'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpenText, CalendarDays, GraduationCap, Layers3, Loader2 } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { ImportDocumentButton } from '@/components/document-import'
import { DocumentCard } from '@/components/document-card'
import { listCourses } from '@/lib/learning-history'
import { courseHeading } from '@/lib/learning-presentation'
import { quizDraftKey, resumeQuiz } from '@/lib/quiz-resume'
import { StudyArt } from '@/components/study-art'
import { UsageCard } from '@/components/usage-card'
import { WorkspaceTutorialButton } from '@/components/workspace-onboarding'
import { Skeleton } from '@/components/ui/skeleton'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n'
import { isCourseQuestion } from '@/lib/course-question-quality'
import { selectStudyCards } from '@/lib/study-scheduler'
import { readStudyProgress, STUDY_PROGRESS_EVENT } from '@/lib/study-progress-storage'
import type { Document } from '@/types/database'

type Activity = { recent: Document[]; focus?: Document; opened: boolean; cardIds: string[] }

export default function DashboardPage() {
  const { user, profile, isLoading } = useAuth()
  const { t, language } = useLanguage()
  const fr = language === 'fr'
  const firstName = profile?.name?.trim().split(/\s+/)[0]
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ owner: string; activity: Activity | null }>()
  const [due, setDue] = useState(0)
  const userId = user?.id
  const activity = userId && result?.owner === userId ? result.activity : undefined

  useEffect(() => {
    if (!userId) return
    const db = createClient()
    let current = true
    async function load(owner: string) {
      const { data, error } = await db.from('documents').select('*').eq('user_id', owner)
        .order('created_at', { ascending: false }).limit(3)
      if (error) throw error
      const recent: Document[] = (data || []).slice(0, 3)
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
      if (current) setResult({ owner, activity: { recent, focus, opened: Boolean(last), cardIds } })
    }
    load(userId).catch(() => { if (current) setResult({ owner: userId, activity: null }) })
    return () => { current = false }
  }, [userId, attempt])

  useEffect(() => {
    if (!activity || !userId) return
    const owner = userId
    const { cardIds } = activity
    function update() {
      const progress = readStudyProgress(owner, cardIds)
      setDue(selectStudyCards(cardIds.map(id => ({ id })), progress).length)
    }
    const timer = window.setInterval(update, 60000)
    const initial = window.setTimeout(update, 0)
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
  }, [userId, activity])

  const [resume, setResume] = useState<{ href: string; title: string; detail: string }>()
  useEffect(() => {
    if (!userId || !activity) return
    const owner = userId
    const { focus, cardIds } = activity
    function updateResume() {
      try {
        const course = listCourses(localStorage, owner, language).courses.find(item => item.session.completed.length < item.session.plan.steps.length)
        const quiz = focus?.status === 'completed' && resumeQuiz(localStorage.getItem(quizDraftKey(owner, focus.id, language)), new Set(cardIds))
        if (focus && quiz && (!course || quiz.updated > course.updated)) {
          setResume({ href: `/documents/${focus.id}?view=quiz`, title: focus.file_name.replace(/\.pdf$/i, ''),
            detail: `Quiz · Question ${quiz.currentIndex + 1} / ${quiz.questions.length}` })
        } else if (course) {
          const params = new URLSearchParams({ resume: course.key.split(':')[4] || 'original' })
          if (course.documentId) params.set('document', course.documentId)
          setResume({ href: '/apprendre?' + params, title: courseHeading(course.session.plan.title, fr).title,
            detail: `${fr ? 'Étape' : 'Step'} ${course.session.activeStep + 1} / ${course.session.plan.steps.length} · ${course.session.plan.steps[course.session.activeStep].title}` })
        } else setResume(undefined)
      } catch { setResume(undefined) }
    }
    const timer = window.setTimeout(updateResume, 0)
    window.addEventListener('focus', updateResume)
    return () => { clearTimeout(timer); window.removeEventListener('focus', updateResume) }
  }, [userId, language, fr, activity])

  const doc = activity?.focus
  const ready = doc?.status === 'completed'
  const count = new Intl.NumberFormat(language).format(due)
  const review = fr ? `Réviser ${count} carte${due > 1 ? 's' : ''}` : `Review ${count} card${due > 1 ? 's' : ''}`
  const date = new Intl.DateTimeFormat(language, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())

  return <div className="cd-page">
    <header className="cd-page-heading">
      <div className="min-w-0">
        <p className="cd-kicker mb-2" suppressHydrationWarning><CalendarDays className="size-4" aria-hidden />{date}</p>
        <h1 className="cd-title">{fr ? 'Bonjour' : 'Hello'}{firstName && <>, <em>{firstName}</em></>}{fr ? ' !' : '!'}</h1>
      </div>
      {doc && <ImportDocumentButton compact variant="outline" className="cd-outline cd-import" />}
    </header>

    {isLoading || activity === undefined ? (
      <div role="status" aria-label={t('processing')}><Skeleton className="h-64 rounded-3xl" /><Skeleton className="mt-8 h-40 rounded-3xl" /></div>
    ) : !activity ? (
      <div role="alert" className="cd-alert">
        <p>{fr ? 'Ta bibliothèque est temporairement indisponible. Tes documents sont conservés.' : 'Your library is temporarily unavailable. Your documents are safe.'}</p>
        <button className="cd-outline mt-4" onClick={() => { setResult(undefined); setAttempt(value => value + 1) }}>{fr ? 'Réessayer' : 'Try again'}</button>
      </div>
    ) : <>
      {resume && <Link href={resume.href} className="cd-resume-row">
        <span className="min-w-0">
          <strong className="block truncate">{resume.title}</strong>
          <span className="cd-meta block truncate">{resume.detail}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-2 font-semibold text-[var(--cd-brand-hover)]">{fr ? 'Reprendre' : 'Resume'} <ArrowRight className="size-4" /></span>
      </Link>}
      <section className="cd-feature">
        {doc ? <div className="min-w-0">
          <p className="cd-kicker mb-4">{due ? <Layers3 className="size-4" /> : <BookOpenText className="size-4" />}
            {due ? (fr ? 'À réviser' : 'Due for review') : activity.opened ? (fr ? 'Dernier cours ouvert' : 'Last opened') : (fr ? 'Cours récent' : 'Recent document')}
          </p>
          <h2 className="line-clamp-2" title={doc.file_name}>{doc.file_name.replace(/\.pdf$/i, '')}</h2>
          <p className="mt-3">{!ready ? doc.status === 'failed' ? (fr ? 'L’analyse a échoué. Tu peux la relancer depuis le document.' : 'Analysis failed. Open the document to retry.') : t('aiAnalyzing')
            : due ? (fr ? 'Commence par les cartes prioritaires de ce cours.' : 'Start with the highest priority cards in this course.')
              : (fr ? 'Retrouve ta fiche et teste tes connaissances avec un quiz.' : 'Read your notes and check your understanding with a quiz.')}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1">
            {due > 0 && <Link className="cd-action" href={`/flashcards?document=${doc.id}&study=due`}>{review}<ArrowRight /></Link>}
            <Link href={`/documents/${doc.id}`} className={due ? 'cd-link' : 'cd-action'}>
              {ready ? fr ? 'Ouvrir la fiche' : 'Open notes' : t('openDocument')}
              {!due && (doc.status === 'processing' ? <Loader2 className="animate-spin" /> : <ArrowRight />)}
            </Link>
          </div>
        </div> : <div>
          <p className="cd-kicker mb-4"><BookOpenText className="size-4" />{fr ? 'Première séance' : 'First session'}</p>
          <h2>{fr ? 'Quel cours veux-tu réviser ?' : 'What would you like to study?'}</h2>
          <p className="mt-3">{user?.user_metadata.signup_source === 'quizlet-guide'
              ? (fr ? 'Choisis ton cours pour préparer tes premières cartes. Tu pourras vérifier chaque réponse dans ton PDF.' : 'Choose your course PDF to create your first flashcards. Check each answer against the original text.')
              : (fr ? 'Importe ton PDF pour obtenir une fiche de révision. Tu pourras ensuite créer des cartes ou un quiz.' : 'Upload your PDF for a set of study notes. You can then create flashcards or a quiz.')}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1">
            <ImportDocumentButton className="cd-action">{fr ? 'Importer mon cours' : 'Upload my PDF'}</ImportDocumentButton>
            <Link className="cd-link" href="/apprendre">{fr ? 'Partir d’un sujet libre' : 'Start with a topic'}<ArrowRight /></Link>
          </div>
        </div>}
        <StudyArt />
      </section>
      <UsageCard />
      {doc && <section>
        <div className="cd-section-heading">
          <h2 className="cd-heading">{fr ? 'Cours récents' : 'Recent documents'}</h2>
          <Link className="cd-link" href="/documents">{t('viewAll')}<ArrowRight /></Link>
        </div>
        <div className="cd-shelf">{activity.recent.map(item => <DocumentCard key={item.id} document={item} />)}</div>
      </section>}
    </>}
    <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cd-line)] pt-3">
      {doc && <Link href="/apprendre" className="cd-link"><GraduationCap />{fr ? 'Apprendre un nouveau sujet' : 'Learn a new topic'}</Link>}
      <WorkspaceTutorialButton />
    </div>
  </div>
}
