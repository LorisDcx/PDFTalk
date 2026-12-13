'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react'
import { CourseCover } from '@/components/study-art'
import { Skeleton } from '@/components/ui/skeleton'
import { learningControls } from '@/lib/learning-controls'
import { courseHeading, stepTitle } from '@/lib/learning-presentation'
import { courseHref, listCourses } from '@/lib/learning-history'
import { createCourseHref, workspaceLabels } from '@/lib/workspace-navigation'
import { useLanguage } from '@/lib/i18n'

export function LearningLibrary({ userId }: { userId: string }) {
  const { language } = useLanguage()
  const fr = language === 'fr'
  const [library, setLibrary] = useState<ReturnType<typeof listCourses> | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    function load() {
      if (!active) return
      try { setLibrary(listCourses(localStorage, userId, language)) }
      catch { setLibrary({ courses: [], failed: true }) }
    }
    queueMicrotask(load)
    window.addEventListener('storage', load)
    window.addEventListener('pageshow', load)
    return () => {
      active = false
      window.removeEventListener('storage', load)
      window.removeEventListener('pageshow', load)
    }
  }, [userId, language, attempt])

  return <section aria-label={learningControls[language].library} aria-live="polite">
    {!library && <Skeleton className="h-36 rounded-2xl" role="status" aria-label={fr ? 'Chargement des parcours' : 'Loading courses'} />}
    {library?.failed && <div role="alert" className="cd-alert mb-5">
      <p>{fr ? 'Certains parcours sont illisibles. Vérifie le stockage de ce navigateur.' : 'Some courses could not be read. Check your browser storage.'}</p>
      <button className="cd-link" onClick={() => setAttempt(n => n + 1)}>{fr ? 'Réessayer' : 'Try again'}</button>
    </div>}
    {library && !library.failed && !library.courses.length && <div className="cd-panel cd-course-empty px-5 py-14 text-center">
      <BookOpen className="mx-auto mb-4 size-8 text-[var(--cd-brand)]" aria-hidden />
      <h2 className="cd-heading">{fr ? 'Aucun parcours dans ce navigateur' : 'No courses in this browser'}</h2>
      <p className="mx-auto mt-3 max-w-md leading-6 text-[var(--cd-muted)]">{fr
        ? 'Crée un parcours à partir d’un sujet ou d’un PDF. Tu retrouveras ici les leçons enregistrées en français sur ce navigateur.'
        : 'Create a course from a topic or PDF. Lessons saved in this browser in your current language will appear here.'}</p>
      <Link href={createCourseHref} className="cd-link mt-4">{workspaceLabels[language].create}<ArrowRight /></Link>
    </div>}
    {!!library?.courses.length && <>
      <ul className="cd-panel cd-row-list divide-y divide-[var(--cd-line)]">
        {library.courses.map(course => {
          const { plan, activeStep, completed } = course.session
          const heading = courseHeading(plan.title, fr)
          const done = completed.length === plan.steps.length
          const progress = fr ? `${completed.length} sur ${plan.steps.length} étapes validées` : `${completed.length} of ${plan.steps.length} steps completed`
          return <li key={course.key}>
            <Link href={courseHref(course)} className="cd-course-row">
              <CourseCover id={course.documentId || course.key} />
              <span className="cd-course-info">
                <span className="cd-meta">{[course.documentId ? 'PDF' : fr ? 'Sujet libre' : 'Topic', heading.level,
                  course.updated > 0 && new Date(course.updated).toLocaleDateString(language, { dateStyle: 'medium' })].filter(Boolean).join(' · ')}</span>
                <strong>{heading.title}</strong>
                {!done && <span className="cd-meta">{fr ? 'Étape' : 'Step'} {activeStep + 1} · {stepTitle(plan.steps[activeStep].title)}</span>}
              </span>
              <span className="cd-course-progress">
                {done ? <span className="inline-flex items-center gap-2 text-green-800"><CheckCircle2 className="size-4" />{fr ? 'Terminé' : 'Completed'}</span> : <>
                  {progress}
                  <span aria-hidden><span style={{ width: `${completed.length / plan.steps.length * 100}%` }} /></span>
                </>}
              </span>
              <span className="cd-course-go"><span>{done ? (fr ? 'Revoir' : 'Review') : (fr ? 'Reprendre' : 'Resume')}</span><ArrowRight aria-hidden /></span>
            </Link>
          </li>
        })}
      </ul>
      <p className="cd-meta mt-4">{fr ? 'Tes parcours en français sont enregistrés dans ce navigateur.' : 'Courses for this language are saved in this browser.'}</p>
    </>}
  </section>
}
