'use client'

import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { coursesHref } from '@/lib/workspace-navigation'
import { learningControls } from '@/lib/learning-controls'
import { frenchMathCourse, curriculumSource, teachingAnchor } from '@/lib/lesson-focus'
import { learningCost } from '@/lib/learning-cost'
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronDown, Download, Loader2, MessageCircle, Plus } from 'lucide-react'
import { Markdown } from './learning-markdown'
import { LearningTutor } from './learning-tutor'
import { answerFields, courseHeading, documentTitle, numberedAnswers, stepTitle } from '@/lib/learning-presentation'
import { Button } from '@/components/ui/button'
import { readTutorReply, tutorStreamType, type VoiceSink } from '@/lib/tutor-stream'
import { spokenText } from '@/lib/learning-voice'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { LearningAudio, useLessonRecordings } from '@/components/learning-audio'
import { useAuth } from '@/components/auth-provider'
import { useLanguage } from '@/lib/i18n'
import { learningCopy, learningError } from '@/lib/learning-copy'
import { isCourseQuestion } from '@/lib/course-question-quality'
import { courseKey, listCourses } from '@/lib/learning-history'
import { learningPlanSchema, learningLessonSchema, learningFeedbackSchema, type LearningProfile, type LearningRequest, type LearningSession } from '@/lib/learning'

const formats = {
  fr: ['Comprendre', 'Réviser', 'S’entraîner'], en: ['Understand', 'Review', 'Practice'],
  de: ['Verstehen', 'Wiederholen', 'Üben'], es: ['Comprender', 'Repasar', 'Practicar'],
  it: ['Capire', 'Ripassare', 'Esercitarsi'], pt: ['Entender', 'Revisar', 'Praticar'],
  zh: ['理解', '复习', '练习'], ja: ['理解', '復習', '演習'], ar: ['الفهم', 'المراجعة', 'التدريب'],
}
const purposes = ['understand', 'review', 'practice'] as const
const fieldClass = 'mt-2 block min-h-11 w-full rounded-[var(--cd-radius-control)] border border-[var(--cd-line)] bg-white px-3 py-3 text-base font-normal leading-7 text-[var(--cd-ink)]'
const actionClass = 'min-h-11 h-auto whitespace-normal bg-[var(--cd-brand)] px-5 py-3 text-base text-white hover:bg-[var(--cd-brand-hover)]'

export function LearningWorkspace({ userId, selectedKey, setup, startNew = false, onNew, onResume, documentId = null, documentName, pdfToggle, onOpenSource }: { userId: string; selectedKey?: string; setup?: ReactNode; startNew?: boolean; onNew?: () => void; onResume?: () => void; documentId?: string | null; documentName?: string; pdfToggle?: ReactNode; onOpenSource?: (page?: number) => void }) {
  const { language } = useLanguage()
  const { refreshProfile } = useAuth()
  const copy = learningCopy[language === 'fr' ? 'fr' : 'en']
  const controls = learningControls[language]
  const sourceKey = courseKey(userId, documentId, language)
  const [storageKey, setStorageKey] = useState('')
  const [session, setSession] = useState<LearningSession | null>(null)
  const initialProfile: LearningProfile = { topic: '', goal: '', knowledge: '', level: 'beginner', purpose: 'understand', ...(documentId ? { scope: 'document' as const } : {}) }
  const [profile, setProfile] = useState(initialProfile)
  const wholePdf = !!documentId && profile.scope === 'document'
  const canCreate = wholePdf || (!!profile.topic.trim() && (!!documentId || !!profile.goal.trim()))
  const [ready, setReady] = useState(false)
  const [editing, setEditing] = useState(startNew)
  const initialEdit = useRef(startNew)
  const [pending, setPending] = useState<LearningRequest['action'] | null>(null)
  const lessonAudio = useLessonRecordings()
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [programOpen, setProgramOpen] = useState(false)
  const programId = useId()
  const fr = language === 'fr'
  const courseList = useId()
  const activity = purposes.indexOf(profile.purpose || 'understand')
  const [compact, setCompact] = useState(false)
  const [tutorOpen, setTutorOpen] = useState(false)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const [question, setQuestion] = useState('')
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const [errorAction, setErrorAction] = useState<LearningRequest['action'] | null>(null)
  const [coachMode, setCoachMode] = useState<'question' | 'evaluate'>('question')
  const [saveFailed, setSaveFailed] = useState(false)
  const controllerRef = useRef<AbortController | null>(null)
  const busyRef = useRef(false)
  const lessonRef = useRef<HTMLElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      try {
        const { courses, failed } = listCourses(localStorage, userId, language)
        const found = courses.find(item => item.documentId === documentId && (!selectedKey || item.key === selectedKey))
        if (found) {
          const saved = found.session
          for (const [index, lesson] of Object.entries(saved.lessons)) {
            const questions = lesson.questions.filter(isCourseQuestion)
            lesson.questions = questions.length ? questions : [copy.practiceFallback.replace('{objective}', saved.plan.steps[Number(index)].objective)]
          }
          setStorageKey(found.key)
          setSession(saved)
          if (!initialEdit.current) setProfile(saved.profile)
        } else if (failed || selectedKey) setSaveFailed(true)
      } catch { setSaveFailed(true) }
      setReady(true)
    })
    return () => { active = false; controllerRef.current?.abort() }
  }, [userId, documentId, language, selectedKey, copy.practiceFallback])

  useEffect(() => {
    if (!ready || !session || !storageKey || editing) return
    let failed = false
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...session, updated: Date.now() }))
      // Reload the actual course, including when selected through the library.
      const params = new URLSearchParams({ resume: storageKey.split(':')[4] || 'original' })
      if (documentId) params.set('document', documentId)
      if (window.location.search !== '?' + params) window.history.replaceState(null, '', '/apprendre?' + params)
    } catch { failed = true }
    queueMicrotask(() => setSaveFailed(failed))
  }, [ready, session, storageKey, editing, documentId])

  useEffect(() => {
    const root = workspaceRef.current
    if (!root) return
    const resize = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 820))
    resize.observe(root)
    return () => resize.disconnect()
  }, [ready])

  const conversation = session?.conversations[session.activeStep]
  const lesson = session?.lessons[session.activeStep]
  const storedAnswers = session?.answers[session.activeStep]
  const answers = answerFields(storedAnswers, lesson?.questions.length || 0)
  const answerLength = numberedAnswers(answers).length
  const canEvaluate = answers.length > 0 && answers.every(item => item.trim()) && answerLength <= 3000
  const title = session ? courseHeading(session.plan.title, fr) : null

  const refreshUsage = () => { void refreshProfile().catch(() => {}) }
  const request = async (input: LearningRequest, sink?: VoiceSink) => {
    if (busyRef.current) return null
    busyRef.current = true
    const controller = new AbortController()
    controllerRef.current = controller
    setPending(input.action)
    setErrorCode(null)
    setErrorAction(input.action)
    try {
      const stream = sink && input.action === 'coach' && input.synthesize
      const response = await fetch('/api/learn', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: stream ? tutorStreamType : 'application/json' },
        body: JSON.stringify(input), signal: sink ? AbortSignal.any([controller.signal, sink.signal]) : controller.signal,
      })
      const data = response.ok && sink && response.headers.get('Content-Type')?.startsWith(tutorStreamType)
        ? await readTutorReply(response, sink) : await response.json()
      if (!response.ok) { setErrorCode(data.code || 'ai_unavailable'); return null }
      if (controller.signal.aborted) return null
      if (input.action === 'plan') learningPlanSchema.parse(data.plan)
      else if (input.action === 'lesson') learningLessonSchema.parse(data.lesson)
      else learningFeedbackSchema.parse(data)
      refreshUsage()
      return data
    } catch {
      if (!controller.signal.aborted && !sink?.signal.aborted) setErrorCode('ai_unavailable')
      return null
    } finally {
      busyRef.current = false
      if (!controller.signal.aborted) setPending(null)
    }
  }

  const createPlan = async () => {
    if (!canCreate) return
    const selected = wholePdf ? { ...profile, topic: '', goal: '' } : profile
    const data = await request({ action: 'plan', documentId, language, profile: selected })
    if (!data) return
    setStorageKey(`${sourceKey}:${crypto.randomUUID()}`)
    setSession({ version: 1, profile: selected, plan: data.plan, activeStep: 0, lessons: {}, completed: [], conversations: {}, answers: {}, adaptation: '', assessments: {} })
    setQuestion('')
    setEditing(false)
    onResume?.()
  }
  const createLesson = async () => {
    if (!session) return
    const data = await request({ action: 'lesson', documentId, language, profile: session.profile, plan: session.plan, stepIndex: session.activeStep, adaptation: session.adaptation })
    if (!data) return
    setSession(previous => previous ? { ...previous, lessons: { ...previous.lessons, [previous.activeStep]: data.lesson } } : previous)
  }
  const coach = async (mode: 'question' | 'evaluate', message?: string, voice?: 'device' | 'cedar', sink?: VoiceSink) => {
    if (!session || !lesson || (mode === 'evaluate' && !canEvaluate)) return null
    const content = mode === 'evaluate' ? numberedAnswers(answers) : message
    if (!content?.trim()) return null
    const history = (session.conversations[session.activeStep] || []).slice(-4)
    setCoachMode(mode)
    const data = await request({ action: 'coach', documentId, language, profile: session.profile, step: session.plan.steps[session.activeStep], lesson: session.lessons[session.activeStep], question: content, mode, history, spoken: !!voice, synthesize: voice === 'cedar' }, sink)
    if (!data) return null
    setSession(previous => {
      if (!previous) return previous
      const index = previous.activeStep
      const conversation = [...(previous.conversations[index] || []), { role: 'user' as const, content }, { role: 'assistant' as const, content: data.answer, ...(data.narration ? { narration: data.narration } : {}) }].slice(-40)
      return { ...previous,
        conversations: mode === 'question' ? { ...previous.conversations, [index]: conversation } : previous.conversations,
        assessments: mode === 'evaluate' ? { ...previous.assessments, [index]: learningFeedbackSchema.parse(data) } : previous.assessments,
        completed: data.mastered ? [...new Set([...previous.completed, index])] : previous.completed,
        adaptation: mode === 'evaluate' ? data.answer : previous.adaptation }
    })
    if (mode === 'evaluate') requestAnimationFrame(() => feedbackRef.current?.focus())
    return { text: data.narration || spokenText(data.answer), audio: data.audio, fallback: data.fallback, remaining: data.voiceRemaining, limit: data.voiceLimit }
  }
  const selectStep = (index: number) => {
    if (!session || pending || voiceBusy || (index > 0 && !session.completed.includes(index - 1))) return
    setSession({ ...session, activeStep: index })
    setQuestion('')
    setProgramOpen(false)
    setErrorCode(null)
    lessonRef.current?.focus({ preventScroll: true })
    lessonRef.current?.scrollIntoView({ block: 'start' })
  }
  const exportCourse = () => {
    if (!session) return
    const content = [
      `# ${session.plan.title}`, session.plan.introduction,
      session.profile.scope === 'document' ? [controls.whole, documentName].filter(Boolean).join(' · ') : `${copy.topic}: ${session.profile.topic}`,
      ...(session.profile.goal ? [`${copy.goal}: ${session.profile.goal}`] : []),
      [session.profile.curriculum, formats[language][purposes.indexOf(session.profile.purpose || 'understand')], copy[session.profile.level]].filter(Boolean).join(' · '),
      ...session.plan.steps.map((step, index) => {
        const lesson = session.lessons[index]
        const savedAnswers = answerFields(session.answers[index], lesson?.questions.length || 0)
        return [`## ${index + 1}. ${stepTitle(step.title)}`, step.objective, lesson?.content || '',
          lesson?.source ? `> ${lesson.source.quote}${lesson.source.page ? ` (p. ${lesson.source.page})` : ''}` : '',
          lesson ? `### ${copy.questions}\n${lesson.questions.map((item, i) => `${i + 1}. ${item}`).join('\n')}` : '',
          savedAnswers.some(Boolean) ? `### ${copy.answer}\n${numberedAnswers(savedAnswers)}` : '',
          session.assessments[index] ? `### ${copy.feedback}\n${session.assessments[index].answer}` : '',
          ...(session.conversations[index] || []).map(message => `${message.role === 'user' ? '>' : ''} ${message.content}`),
        ].filter(Boolean).join('\n\n')
      }),
    ].join('\n\n')
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'cramdesk-parcours.md'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (!ready) return <p role="status" className="flex items-center gap-2 py-8"><Loader2 className="size-5 animate-spin" /><span suppressHydrationWarning>{copy.loading}</span></p>
  const currentStep = session?.plan.steps[session.activeStep]
  const completed = session?.completed.includes(session.activeStep)
  const error = errorCode ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-base text-red-900">
    <p>{learningError(errorCode, copy)}</p>
    {['quota_exceeded', 'insufficient_pages', 'daily_limit_reached', 'subscription_expired', 'access_expired'].includes(errorCode) && <Link href="/billing" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">{copy.billing}</Link>}
    {errorCode === 'unauthorized' && <Link href="/login?redirect=/apprendre" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">{copy.signIn}</Link>}
    {errorCode === 'source_unavailable' && documentId && <Link href={`/documents/${documentId}`} className="mt-2 inline-flex min-h-11 items-center font-semibold underline">{copy.openPdf}</Link>}
  </div> : null

  const heading = lesson?.content.match(/^\s*#{1,4}\s+([^\n]+)\n+/)
  const lessonText = heading && currentStep && stepTitle(heading[1].trim()) === stepTitle(currentStep.title)
    ? lesson!.content.slice(heading[0].length) : lesson?.content
  const tutor = session && lesson && <LearningTutor key={storageKey + '-' + session.activeStep}
    copy={copy} language={language} messages={conversation || []} question={question} onChange={setQuestion}
    busy={voiceBusy} onBusy={setVoiceBusy} disabled={!!pending}
    thinking={pending === 'coach' && coachMode === 'question'}
    error={errorAction === 'coach' && coachMode === 'question' ? error : null}
    onAsk={(value, voice, sink) => coach('question', value, voice, sink)} />

  if (selectedKey && !session && !editing) return <div role="alert" className="cd-panel p-6">
    <p>{fr ? 'Ce parcours n’est pas disponible dans ce navigateur pour la langue choisie.' : 'This course isn’t available in this browser for the selected language.'}</p>
    <Link href={coursesHref} className="cd-link mt-3"><ArrowLeft />{controls.library}</Link>
  </div>
  return <div ref={workspaceRef} data-active={session && !editing ? true : undefined} className="learning-workspace space-y-6 text-[var(--cd-ink)]">
    {(!session || editing) && setup}
    {saveFailed && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-base text-red-900">{copy.saveError}</p>}
    {(!session || editing) ? <form onSubmit={event => { event.preventDefault(); void createPlan() }} className="cd-panel mx-auto max-w-5xl space-y-4 p-5 sm:p-8">
      <fieldset disabled={(!!pending || voiceBusy)} className="cd-learning-fields grid min-w-0 gap-5 disabled:opacity-70">
        {documentId && <fieldset className="col-span-full min-w-0" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <legend className="text-base font-semibold">{controls.scope}</legend>
          <div className="cd-pdf-scope">
            {(['document', 'focus'] as const).map(scope => <label key={scope}>
              <input type="radio" name="pdf-scope" className="sr-only" checked={scope === 'document' ? wholePdf : !wholePdf}
                onChange={() => { setProfile({ ...profile, scope }); setErrorCode(null) }} />
              {scope === 'document' ? controls.whole : controls.focus}
            </label>)}
          </div>
          {wholePdf && <p className="text-sm leading-6 text-[var(--cd-muted)]">{controls.description}</p>}
        </fieldset>}
        <fieldset className="col-span-full min-w-0">
          <legend className="text-base font-semibold">{fr ? 'Comment veux-tu travailler ?' : 'How do you want to study?'}</legend>
          <div className="cd-pdf-scope cd-study-purpose">
            {purposes.map((purpose, index) => <label key={purpose}>
              <input className="sr-only" type="radio" name="purpose" checked={index === activity} onChange={() => setProfile({ ...profile, purpose })} />
              {formats[language][index]}
            </label>)}
          </div>
          <p className="cd-meta" aria-live="polite">{(fr
            ? ['Une explication pas à pas, puis un exemple et une question.', 'Les notions clés, les pièges fréquents et un test de mémoire.', 'Un exercice résolu, puis des exercices à faire seul.']
            : ['A step-by-step explanation, an example and a question.', 'Key ideas, common mistakes and a recall check.', 'A worked example followed by independent exercises.'])[activity]}</p>
        </fieldset>
        {!wholePdf && <label className="col-span-full block text-base font-semibold">{copy.topic}<input required value={profile.topic} onChange={event => setProfile({ ...profile, topic: event.target.value })} maxLength={500} className={fieldClass} placeholder={copy.topicPlaceholder} /></label>}
        <div className="min-w-0">
          <label className="block text-base font-semibold">{fr ? 'Classe ou programme' : 'Grade or syllabus'} <span className="ms-1 text-sm font-normal text-[var(--cd-muted)]">{controls.optional}</span>
            <input maxLength={160} list={courseList} value={profile.curriculum || ''} onChange={event => setProfile({ ...profile, curriculum: event.target.value })}
              className={fieldClass} placeholder={fr ? 'Ex. France, seconde, maths' : 'e.g. England, Year 10, GCSE maths'} />
          </label>
          <datalist id={courseList}>{fr && <option value={frenchMathCourse} />}</datalist>
          {teachingAnchor(profile) && !documentId && <a className="cd-link mt-1 text-sm" href={curriculumSource} target="_blank" rel="noopener noreferrer">{fr ? 'Repères de seconde · Éduscol' : 'French seconde guidance · Éduscol'}</a>}
        </div>
        <label className="block text-base font-semibold">{copy.level}<select value={profile.level} onChange={event => setProfile({ ...profile, level: event.target.value as LearningProfile['level'] })} className={fieldClass}>{(['beginner', 'intermediate', 'advanced'] as const).map(level => <option key={level} value={level}>{copy[level]}</option>)}</select></label>
        {!wholePdf && <label className="col-span-full block text-base font-semibold">{copy.goal}{documentId && <span className="ms-2 text-sm font-normal text-[var(--cd-muted)]">{controls.optional}</span>}<textarea required={!documentId} value={profile.goal} onChange={event => setProfile({ ...profile, goal: event.target.value })} maxLength={800} rows={2} className={fieldClass} placeholder={teachingAnchor(profile) ? (fr ? 'Ex. résoudre un exercice de contrôle sans aide.' : 'e.g. solve a test problem without help.') : copy.goalPlaceholder} /></label>}
        <details className="col-span-full" open={profile.knowledge ? true : undefined}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[var(--cd-brand-hover)]">{language === 'fr' ? 'Préciser mes difficultés (facultatif)' : 'Add context (optional)'}</summary>
          <label className="block text-base font-semibold">{copy.knowledge}<textarea value={profile.knowledge} onChange={event => setProfile({ ...profile, knowledge: event.target.value })} maxLength={1200} rows={3} className={fieldClass} placeholder={copy.knowledgePlaceholder} /></label>
        </details>
      </fieldset>
      <details className="border-t border-[var(--cd-line)] pt-3">
        <summary className="cd-meta min-h-11 cursor-pointer py-2">{language === 'fr'
          ? `Programme · ${learningCost.plan} page de quota, puis ${learningCost.lesson} par leçon`
          : `Plan · ${learningCost.plan} quota page, then ${learningCost.lesson} per lesson`}</summary>
        <p className="cd-meta mt-2">{copy.cost}</p>
      </details>
      {error}
      <div className="flex flex-wrap gap-3"><Button type="submit" disabled={(!!pending || voiceBusy) || !canCreate} className="cd-action">{pending && <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />}{pending ? copy.building : copy.create}</Button>{session && <Button type="button" variant="outline" className="min-h-11" disabled={(!!pending || voiceBusy)} onClick={() => { onResume?.(); setEditing(false); setProfile(session.profile); setErrorCode(null) }}>{copy.cancel}</Button>}</div>
    </form> : <>
      {documentId && <div className="cd-source-return">
        <Link className="cd-link min-w-0" href={`/documents/${documentId}`}><ArrowLeft /><span className="truncate">{fr ? 'Fiche' : 'Notes'} · {documentName ? documentTitle(documentName) : 'PDF'}</span></Link>
        {pdfToggle}
      </div>}
      <header className="cd-plan-title">
        <div className="min-w-0">
          <p>{[session.profile.curriculum || title?.level, session.profile.purpose && formats[language][purposes.indexOf(session.profile.purpose)],
            `${session.plan.steps.length} ${fr ? 'étapes' : 'steps'}`].filter(Boolean).join(' · ')}</p>
          <h1>{title?.title}</h1>
        </div>
        <div className="cd-plan-actions" lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <Link href={coursesHref}><BookOpen aria-hidden="true" /><span>{controls.library}</span></Link>
          <button type="button" aria-label={controls.export} title={controls.export} onClick={exportCourse}>
            <Download aria-hidden="true" />
          </button>
          <button type="button" aria-label={controls.newCourse} title={controls.newCourse} disabled={!!pending || voiceBusy} onClick={() => {
            onNew?.()
            setEditing(true)
            setProfile(initialProfile)
            setErrorCode(null)
            window.scrollTo({ top: 0 })
          }}><Plus aria-hidden="true" /></button>
        </div>
      </header>

      {session.completed.length === session.plan.steps.length && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-green-900"><p className="font-semibold">{copy.done}</p><p className="mt-2 text-base leading-7">{copy.congratulations}</p></div>}
      <div data-lesson={lesson ? true : undefined} className="learning-grid grid min-w-0 items-start gap-4 lg:gap-5">
        <nav aria-label={copy.program} className="learning-program min-w-0 rounded-[var(--cd-radius-panel)] border border-[var(--cd-line)] bg-[var(--cd-paper)] p-4">
          <h3 className="mb-2 text-base font-semibold">{copy.program}</h3>
          <p className="mb-3 text-sm text-[var(--cd-muted)]">{fr ? `${session.completed.length} sur ${session.plan.steps.length} étapes validées` : `${session.completed.length} of ${session.plan.steps.length} steps completed`}</p>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[var(--cd-line)]" role="progressbar" aria-label={copy.program} aria-valuemin={0} aria-valuemax={session.plan.steps.length} aria-valuenow={session.completed.length}><div className="h-full bg-[var(--cd-brand)]" style={{ width: `${session.completed.length / session.plan.steps.length * 100}%` }} /></div>
          <div className="flex items-center gap-2">
            <button type="button" aria-expanded={programOpen} aria-controls={programId} onClick={() => setProgramOpen(value => !value)} className="learning-program-toggle flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-[var(--cd-line)] bg-white p-3 text-left text-base"><span>{session.activeStep + 1} / {session.plan.steps.length} · {programOpen ? copy.hideProgram : compact && fr ? 'Étapes' : copy.showProgram}</span><ChevronDown className={`size-5 shrink-0 ${programOpen ? 'rotate-180' : ''}`} aria-hidden="true" /></button>
            {lesson && compact && <Dialog open={tutorOpen} onOpenChange={open => {
                setTutorOpen(open)
                if (!open) setVoiceBusy(false)
              }}>
                <DialogTrigger aria-label={copy.tutorLink} className="cd-tutor-trigger cd-action"><MessageCircle className="size-5" /><span className="inline">{fr ? 'Prof' : 'Tutor'}</span></DialogTrigger>
                <DialogContent className="cd-tutor-dialog" aria-describedby={undefined} closeLabel={copy.returnLesson} onOpenAutoFocus={event => event.preventDefault()}>
                  <DialogTitle className="sr-only">{copy.tutor}</DialogTitle>
                  {tutor}
                </DialogContent>
              </Dialog>}
          </div>
          <ol id={programId} className={`learning-program-list mt-3 space-y-2 ${programOpen ? 'block' : 'hidden'}`}>{session.plan.steps.map((step, index) => <li key={index}><button type="button" disabled={(!!pending || voiceBusy) || (index > 0 && !session.completed.includes(index - 1))} onClick={() => selectStep(index)} aria-current={session.activeStep === index ? 'step' : undefined} title={index > 0 && !session.completed.includes(index - 1) ? copy.locked : undefined} className={`flex min-h-11 w-full items-start gap-3 rounded-xl border px-3 py-3 text-left text-sm leading-6 disabled:cursor-default ${session.activeStep === index ? 'border-[var(--cd-brand)] bg-white font-semibold text-[var(--cd-brand)]' : 'border-transparent text-[var(--cd-muted)] hover:border-[var(--cd-line)]'}`}>
            <span className="shrink-0">{session.completed.includes(index) ? <CheckCircle2 className="mt-1 size-5 text-green-700" aria-label={copy.completed} /> : `${index + 1}.`}</span><span className="min-w-0 break-words">{stepTitle(step.title)}</span>
          </button></li>)}</ol>
        </nav>
        <section ref={lessonRef} tabIndex={-1} aria-label={`${copy.step} ${session.activeStep + 1}`} aria-busy={!!pending} className="learning-lesson min-w-0 scroll-mt-24 rounded-[var(--cd-radius-panel)] border border-[var(--cd-line)] bg-white p-5 sm:p-8">
          <div className="mx-auto max-w-[74ch] space-y-6">
          <header><p className="text-base font-semibold text-[var(--cd-brand)]">{copy.step} {session.activeStep + 1}</p><h3 className="mt-2 break-words text-2xl font-semibold leading-snug sm:text-[28px]">{currentStep ? stepTitle(currentStep.title) : ''}</h3><div className="mt-3 text-[var(--cd-muted)]"><Markdown>{currentStep?.objective || ''}</Markdown></div></header>
          {errorAction !== 'coach' && error}
          {!lesson ? <div className="space-y-4"><p className="text-base leading-7">{copy.emptyLesson}</p><Button type="button" disabled={(!!pending || voiceBusy)} onClick={() => void createLesson()} className={`${actionClass} gap-2`}>{pending && <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />}{pending ? copy.loadingLesson : copy.start}</Button></div> : <>
            <LearningAudio cache={lessonAudio} key={`${storageKey}:${session.activeStep}`} text={lesson.narration} summary={lesson.audioSummary} language={language} copy={copy} onUsage={refreshUsage} />
            <div className="cd-lesson-text"><Markdown>{lessonText || lesson.content}</Markdown></div>
            {documentId && <div className="space-y-2 rounded-xl border border-[var(--cd-line)] bg-[var(--cd-paper)] p-4">
              {lesson.source ? <><p className="text-base font-semibold">{copy.sourceQuote}{lesson.source.page ? ` · p. ${lesson.source.page}` : ''}</p><blockquote className="text-base leading-7">« {lesson.source.quote} »</blockquote></> : <p className="text-base leading-7 text-[var(--cd-muted)]">{copy.sourceMissing}</p>}
              {onOpenSource ? <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenSource(lesson.source?.page || undefined)}>{copy.openPdf}</Button> : <Link href={`/documents/${documentId}${lesson.source?.page ? `?page=${lesson.source.page}` : ''}`} className="inline-flex min-h-11 items-center font-semibold text-[var(--cd-brand)] underline">{copy.openPdf}</Link>}
            </div>}
            <form onSubmit={event => { event.preventDefault(); void coach('evaluate') }} className="space-y-4 border-t border-[var(--cd-line)] pt-6">
              <h4 className="text-xl font-semibold">{copy.questions}</h4>
              {typeof storedAnswers === 'string' && storedAnswers.trim() && answers.length > 1 && answers[0] === storedAnswers &&
                <p className="text-sm text-[var(--cd-muted)]">{fr ? 'Ton ancienne réponse est conservée dans le premier champ. Tu peux la répartir entre les questions.' : 'Your previous answer is in the first field. You can split it across the questions.'}</p>}
              {lesson.questions.map((item, index) => {
                const promptId = programId + '-question-' + index
                return <div key={`${storageKey}:${session.activeStep}:${index}`} className="cd-practice">
                  <div id={promptId}><span>{index + 1}</span><Markdown>{item.replace(/^\s*(?:question\s*)?\d+[.)]\s+/i, '') || item}</Markdown></div>
                  <textarea rows={3} required aria-labelledby={promptId} value={answers[index]} maxLength={3000}
                    placeholder={copy.answerPlaceholder} disabled={!!pending || voiceBusy}
                    onChange={event => {
                      const next = answers.map((value, i) => i === index ? event.target.value : value)
                      setSession({ ...session, answers: { ...session.answers, [session.activeStep]: next } })
                    }} />
                </div>
              })}
              {answerLength > 2700 && <p role="status" className={answerLength > 3000 ? 'text-red-800' : 'text-[var(--cd-muted)]'}>
                {answerLength} / 3000 {fr ? 'caractères pour l’ensemble des réponses, numérotation comprise.' : 'characters for all answers, including numbering.'}
              </p>}
              {errorAction === 'coach' && coachMode === 'evaluate' && error}
              <Button type="submit" disabled={!!pending || voiceBusy || !canEvaluate} className={`${actionClass} gap-2`}>{pending === 'coach' && coachMode === 'evaluate' && <Loader2 className="size-4 animate-spin" />}{copy.evaluate}</Button>
              {session.assessments[session.activeStep] && <div ref={feedbackRef} tabIndex={-1} aria-label={copy.feedback} className="scroll-mt-24 space-y-3 rounded-xl border border-[var(--cd-line)] bg-[var(--cd-paper)] p-4 outline-none focus-visible:ring-2 focus-visible:ring-[var(--cd-brand)]"><h5 className="text-base font-semibold">{copy.feedback}</h5><Markdown>{session.assessments[session.activeStep].answer}</Markdown></div>}
              {completed && <p role="status" className="flex items-start gap-2 text-base leading-7 text-green-800"><CheckCircle2 className="mt-1 size-5 shrink-0" aria-hidden="true" />{copy.passed}</p>}
            </form>
          </>}
          <div className="flex flex-wrap justify-between gap-3 border-t border-[var(--cd-line)] pt-5">
            {session.activeStep > 0 && <Button type="button" variant="outline" className="min-h-11 h-auto whitespace-normal" disabled={(!!pending || voiceBusy)} onClick={() => selectStep(session.activeStep - 1)}>{copy.previous}</Button>}
            {session.activeStep < session.plan.steps.length - 1 && <Button type="button" disabled={(!!pending || voiceBusy) || !completed} onClick={() => selectStep(session.activeStep + 1)} title={!completed ? copy.locked : undefined} className={`${actionClass} ms-auto gap-2`}>{copy.continue}<ArrowRight className="size-4 shrink-0" aria-hidden="true" /></Button>}
          </div>
          </div>
        </section>
        {lesson && !compact && <aside aria-label={copy.tutor} className="learning-tutor min-w-0">{tutor}</aside>}
      </div>
    </>}
  </div>
}
