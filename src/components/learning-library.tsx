'use client'

import { useState } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { learningControls } from '@/lib/learning-controls'
import { courseHeading } from '@/lib/learning-presentation'
import { listCourses, type SavedCourse } from '@/lib/learning-history'
import { useLanguage } from '@/lib/i18n'

export function LearningLibrary({ userId, initiallyOpen, onDismiss, onSelect }: {
  userId: string; initiallyOpen: boolean; onDismiss: () => void; onSelect: (course: SavedCourse) => void
}) {
  const { language } = useLanguage()
  const fr = language === 'fr'
  const title = learningControls[language].library
  const [open, setOpen] = useState(initiallyOpen)
  const [library, setLibrary] = useState<ReturnType<typeof listCourses> | null>(null)
  function load() {
    try { setLibrary(listCourses(localStorage, userId, language)) }
    catch { setLibrary({ courses: [], failed: true }) }
  }
  return <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) onDismiss() }}>
    <DialogTrigger className="cd-outline gap-2"><BookOpen aria-hidden="true" className="size-4" /><span>{title}</span></DialogTrigger>
    <DialogContent onOpenAutoFocus={load} closeLabel={fr ? 'Fermer' : 'Close'} className="max-h-[85dvh] w-[min(94vw,36rem)] overflow-y-auto rounded-2xl bg-white">
      <DialogHeader>
        <DialogTitle className="text-xl">{title}</DialogTitle>
        <DialogDescription>{fr ? 'Tes parcours en français sont enregistrés pour ce compte dans ce navigateur.' : 'Courses for this account and language are saved in this browser.'}</DialogDescription>
      </DialogHeader>
      {!library && <p role="status">{fr ? 'Chargement…' : 'Loading…'}</p>}
      {library?.failed && <p role="alert" className="text-red-900">{fr ? 'Certains parcours sont illisibles. Vérifie le stockage du navigateur.' : 'Some courses could not be read. Check browser storage.'}</p>}
      {library && !library.failed && !library.courses.length && <p>{fr ? 'Crée un premier parcours pour le retrouver ici.' : 'Create a course to find it here.'}</p>}
      <ul className="divide-y divide-[var(--cd-line)]">
        {library?.courses.map(course => {
          const { plan, activeStep, completed } = course.session
          const heading = courseHeading(plan.title, fr)
          return <li key={course.key}><button className="flex w-full items-center gap-4 rounded-lg p-3 text-left hover:bg-[var(--cd-paper)]" onClick={() => { setOpen(false); onSelect(course) }}>
            <span className="min-w-0 flex-1">
              <strong className="block break-words">{heading.title}</strong>
              <span className="mt-1 block text-sm text-[var(--cd-muted)]">
                {heading.level && heading.level + ' · '}{course.documentId ? 'PDF' : fr ? 'Sujet libre' : 'Topic'} · {completed.length === plan.steps.length ? (fr ? 'Terminé' : 'Completed') : `${fr ? 'Étape' : 'Step'} ${activeStep + 1} / ${plan.steps.length}`}
                {course.updated > 0 && ' · ' + new Date(course.updated).toLocaleDateString(language)}
              </span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-[var(--cd-brand)]" />
          </button></li>
        })}
      </ul>
    </DialogContent>
  </Dialog>
}
