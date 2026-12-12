'use client'

import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { learningCost } from '@/lib/learning-cost'
import { ArrowRight, CheckCircle2, ChevronDown, Download, Loader2, MessageCircle } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { Button } from '@/components/ui/button'
import { LearningMicrophone } from '@/components/learning-microphone'
import { spokenText } from '@/lib/learning-voice'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { LearningReader } from '@/components/learning-reader'
import { LearningAudio } from '@/components/learning-audio'
import { useAuth } from '@/components/auth-provider'
import { useLanguage } from '@/lib/i18n'
import { learningCopy, learningError } from '@/lib/learning-copy'
import { isCourseQuestion } from '@/lib/course-question-quality'
import { courseKey, listCourses } from '@/lib/learning-history'
import { learningPlanSchema, learningLessonSchema, learningFeedbackSchema, type LearningProfile, type LearningRequest, type LearningSession } from '@/lib/learning'

const fieldClass = 'mt-2 block min-h-11 w-full rounded-[var(--cd-radius-control)] border border-[var(--cd-line)] bg-white px-3 py-3 text-base font-normal leading-7 text-[var(--cd-ink)]'
const actionClass = 'min-h-11 h-auto whitespace-normal bg-[var(--cd-brand)] px-5 py-3 text-base text-white hover:bg-[var(--cd-brand-hover)]'

// Saved model titles may already include their step number.
function stepTitle(title: string) { return title.replace(/^\s*(?:étape\s+|step\s+)?\d+\s*[.):\-–]\s+/i, '') }

function Markdown({ children }: { children: string }) {
  return <div className="study-chat-answer min-w-0 break-words text-base leading-8"><ReactMarkdown components={{ h1: props => <h4 className="mb-3 mt-5 text-lg font-bold">{props.children}</h4> }} remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[[rehypeKatex, { trust: false, strict: 'ignore', throwOnError: false }]]}>{children}</ReactMarkdown></div>
}

export function LearningWorkspace({ userId, selectedKey, setup, library, startNew = false, onNew, onResume, documentId = null, documentName, onOpenSource }: { userId: string; selectedKey?: string; setup?: ReactNode; library?: ReactNode; startNew?: boolean; onNew?: () => void; onResume?: () => void; documentId?: string | null; documentName?: string; onOpenSource?: (page?: number) => void }) {
  const { language } = useLanguage()
  const { refreshProfile } = useAuth()
  const copy = learningCopy[language === 'fr' ? 'fr' : 'en']
  const sourceKey = courseKey(userId, documentId, language)
  const [storageKey, setStorageKey] = useState('')
  const [session, setSession] = useState<LearningSession | null>(null)
  const initialProfile: LearningProfile = { topic: documentName?.replace(/\.pdf$/i, '').replace(/_/g, ' ').slice(0, 500) || '', goal: '', knowledge: '', level: 'beginner' }
  const [profile, setProfile] = useState(initialProfile)
  const [ready, setReady] = useState(false)
  const [editing, setEditing] = useState(startNew)
  const initialEdit = useRef(startNew)
  const [pending, setPending] = useState<LearningRequest['action'] | null>(null)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [voiceReady, setVoiceReady] = useState(false)
  const [programOpen, setProgramOpen] = useState(false)
  const programId = useId()
  const fr = language === 'fr'
  const [oral, setOral] = useState(false)
  const [readReply, setReadReply] = useState(false)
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
  const conversationRef = useRef<HTMLDivElement>(null)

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
    if (!ready || !session || !storageKey) return
    let failed = false
    try { localStorage.setItem(storageKey, JSON.stringify({ ...session, updated: Date.now() })) } catch { failed = true }
    queueMicrotask(() => setSaveFailed(failed))
  }, [ready, session, storageKey])

  useEffect(() => {
    const root = workspaceRef.current
    if (!root) return
    const resize = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 820))
    resize.observe(root)
    return () => resize.disconnect()
  }, [ready])

  const conversation = session?.conversations[session.activeStep]
  useEffect(() => {
    if (conversationRef.current) conversationRef.current.scrollTop = conversationRef.current.scrollHeight
  }, [conversation, tutorOpen, compact])

  const refreshUsage = () => { void refreshProfile().catch(() => {}) }
  const request = async (input: LearningRequest) => {
    if (busyRef.current) return null
    busyRef.current = true
    const controller = new AbortController()
    controllerRef.current = controller
    setPending(input.action)
    setErrorCode(null)
    setErrorAction(input.action)
    try {
      const response = await fetch('/api/learn', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input), signal: controller.signal,
      })
      const data = await response.json()
      if (!response.ok) { setErrorCode(data.code || 'ai_unavailable'); return null }
      if (controller.signal.aborted) return null
      if (input.action === 'plan') learningPlanSchema.parse(data.plan)
      else if (input.action === 'lesson') learningLessonSchema.parse(data.lesson)
      else learningFeedbackSchema.parse(data)
      refreshUsage()
      return data
    } catch {
      if (!controller.signal.aborted) setErrorCode('ai_unavailable')
      return null
    } finally {
      busyRef.current = false
      if (!controller.signal.aborted) setPending(null)
    }
  }

  const createPlan = async () => {
    const data = await request({ action: 'plan', documentId, language, profile })
    if (!data) return
    setStorageKey(`${sourceKey}:${crypto.randomUUID()}`)
    setSession({ version: 1, profile, plan: data.plan, activeStep: 0, lessons: {}, completed: [], conversations: {}, answers: {}, adaptation: '', assessments: {} })
    setReadReply(false)
    setOral(false)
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
  const coach = async (mode: 'question' | 'evaluate', spokenQuestion?: string) => {
    if (!session || !session.lessons[session.activeStep]) return
    const content = mode === 'evaluate' ? session.answers[session.activeStep] || '' : spokenQuestion ?? question
    if (!content.trim()) return
    const history = (session.conversations[session.activeStep] || []).slice(-4)
    setReadReply(false)
    setCoachMode(mode)
    const data = await request({ action: 'coach', documentId, language, profile: session.profile, step: session.plan.steps[session.activeStep], lesson: session.lessons[session.activeStep], question: content, mode, history })
    if (!data) return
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
    if (mode === 'question') { setQuestion(''); setVoiceReady(false); setReadReply(oral && (!compact || tutorOpen)) }
    else requestAnimationFrame(() => feedbackRef.current?.focus())
  }
  const selectStep = (index: number) => {
    if (!session || pending || voiceBusy || (index > 0 && !session.completed.includes(index - 1))) return
    setSession({ ...session, activeStep: index })
    setQuestion('')
    setReadReply(false)
    setVoiceReady(false)
    setProgramOpen(false)
    setErrorCode(null)
    lessonRef.current?.focus({ preventScroll: true })
    lessonRef.current?.scrollIntoView({ block: 'start' })
  }
  const exportCourse = () => {
    if (!session) return
    const content = [
      `# ${session.plan.title}`, session.plan.introduction,
      `${copy.topic}: ${session.profile.topic}\n${copy.goal}: ${session.profile.goal}\n${copy.level}: ${copy[session.profile.level]}`,
      ...session.plan.steps.map((step, index) => {
        const lesson = session.lessons[index]
        return [`## ${index + 1}. ${stepTitle(step.title)}`, step.objective, lesson?.content || '',
          lesson?.source ? `> ${lesson.source.quote}${lesson.source.page ? ` (p. ${lesson.source.page})` : ''}` : '',
          lesson ? `### ${copy.questions}\n${lesson.questions.map((item, i) => `${i + 1}. ${item}`).join('\n')}` : '',
          session.answers[index] ? `### ${copy.answer}\n${session.answers[index]}` : '',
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
  const lesson = session?.lessons[session.activeStep]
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
  const tutor = session && lesson && <div className="cd-tutor">
    <header>
      <h3 className="flex items-center gap-2 text-lg font-semibold"><MessageCircle className="size-5 text-[var(--cd-brand)]" aria-hidden="true" />{copy.tutor}</h3>
      {!conversation?.length && <p className="mt-2 text-sm leading-6 text-[var(--cd-muted)]">{copy.tutorHint}</p>}
    </header>
    {errorAction === 'coach' && coachMode === 'question' && error}
    {(!!conversation?.length || (pending === 'coach' && coachMode === 'question')) ?
      <div ref={conversationRef} className="cd-thread space-y-4 overflow-y-auto" aria-live="polite" aria-relevant="additions">
        {(conversation || []).map((message, index) => <div key={`${index}:${message.content}`} className={message.role === 'user' ? 'rounded-xl bg-[var(--cd-paper)] p-3' : 'space-y-2'}>
          <Markdown>{message.content}</Markdown>
          {message.role === 'assistant' && <LearningReader text={message.narration || spokenText(message.content)} language={language} copy={copy} autoPlay={readReply && index === conversation!.length - 1} />}
        </div>)}
        {pending === 'coach' && coachMode === 'question' && <p role="status" className="flex items-center gap-2 text-sm text-[var(--cd-muted)]"><Loader2 className="size-4 shrink-0 animate-spin" />{copy.thinking}</p>}
      </div> : <div className="flex flex-wrap gap-2">
        {(fr ? ['Donne-moi un autre exemple.', 'Explique plus simplement.'] : ['Give me another example.', 'Explain in simpler terms.']).map(prompt => <button key={prompt} type="button" className="min-h-11 rounded-xl border border-[var(--cd-line)] px-3 text-left text-sm hover:bg-[var(--cd-paper)]" disabled={!!pending || voiceBusy} onClick={() => setQuestion(prompt)}>{prompt}</button>)}
      </div>}
    <form onSubmit={event => { event.preventDefault(); void coach('question') }} className="space-y-2">
      <label className="block text-sm font-semibold">{copy.ask}<textarea required value={question} disabled={!!pending || voiceBusy} onChange={event => setQuestion(event.target.value)} rows={2} maxLength={3000} className={fieldClass} placeholder={copy.askPlaceholder} /></label>
      <div className="flex flex-wrap items-start gap-2">
        <LearningMicrophone key={session.activeStep} copy={copy} disabled={!!pending} onBusy={setVoiceBusy} onUsage={refreshUsage} onText={text => {
          const message = [question.trim(), text].filter(Boolean).join(' ').slice(0, 3000)
          setQuestion(message)
          setVoiceReady(!oral)
          if (oral) void coach('question', message)
        }} />
        {!voiceBusy && <Button type="submit" disabled={!!pending || !question.trim()} className="cd-action min-h-11 flex-1">{fr ? 'Envoyer' : 'Send'}</Button>}
      </div>
      {voiceReady && <p role="status" className="text-sm text-green-800">{copy.micReady}</p>}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-[var(--cd-brand)]" disabled={voiceBusy || !!pending} checked={oral} onChange={e => { setOral(e.target.checked); setReadReply(false); window.dispatchEvent(new Event('cramdesk-stop-reading')) }} />
        {fr ? 'Conversation vocale' : 'Voice conversation'}
      </label>
      {oral && <p className="text-sm leading-5 text-[var(--cd-muted)]">{fr ? 'Termine ta dictée pour envoyer la question directement. Le navigateur lit la réponse. Relance le micro pour continuer.' : 'Finish dictating to send directly. Your browser reads the reply. Tap the microphone again for the next turn.'}</p>}
      <details className="text-sm text-[var(--cd-muted)]"><summary className="cursor-pointer py-2">{copy.micDetails}</summary><p className="leading-6">{copy.micHint}</p></details>
    </form>
  </div>

  return <div ref={workspaceRef} data-active={session && !editing ? true : undefined} className="learning-workspace space-y-6 text-[var(--cd-ink)]">
    {(!session || editing) && setup}
    {onOpenSource && <Link className="cd-outline" href="/apprendre?library=1">{language === 'fr' ? 'Mes parcours' : 'My courses'}</Link>}
    {saveFailed && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-base text-red-900">{copy.saveError}</p>}
    {(!session || editing) ? <form onSubmit={event => { event.preventDefault(); void createPlan() }} className="cd-panel mx-auto max-w-5xl space-y-4 p-5 sm:p-8">
      {session && <div className="space-y-3"><p className="text-base leading-7">{copy.replace}</p><Button type="button" variant="outline" className="min-h-11" disabled={(!!pending || voiceBusy)} onClick={() => exportCourse()}>{copy.export}</Button></div>}
      <fieldset disabled={(!!pending || voiceBusy)} className="cd-learning-fields grid min-w-0 gap-5 disabled:opacity-70">
        <label className="block text-base font-semibold">{copy.topic}<input required value={profile.topic} onChange={event => setProfile({ ...profile, topic: event.target.value })} maxLength={500} className={fieldClass} placeholder={copy.topicPlaceholder} /></label>
        <label className="block text-base font-semibold">{copy.level}<select value={profile.level} onChange={event => setProfile({ ...profile, level: event.target.value as LearningProfile['level'] })} className={fieldClass}>{(['beginner', 'intermediate', 'advanced'] as const).map(level => <option key={level} value={level}>{copy[level]}</option>)}</select></label>
        <label className="col-span-full block text-base font-semibold">{copy.goal}<textarea required value={profile.goal} onChange={event => setProfile({ ...profile, goal: event.target.value })} maxLength={800} rows={2} className={fieldClass} placeholder={copy.goalPlaceholder} /></label>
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
      <div className="flex flex-wrap gap-3"><Button type="submit" disabled={(!!pending || voiceBusy) || !profile.topic.trim() || !profile.goal.trim()} className="cd-action">{pending && <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />}{pending ? copy.building : copy.create}</Button>{session && <Button type="button" variant="outline" className="min-h-11" disabled={(!!pending || voiceBusy)} onClick={() => { onResume?.(); setEditing(false); setProfile(session.profile); setErrorCode(null) }}>{copy.cancel}</Button>}</div>
    </form> : <>
      <header className="cd-plan-title flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <h1 className="min-w-0 flex-1 break-words">{session.plan.title}</h1>
        <div className="cd-plan-actions flex flex-wrap gap-2">{library}<Button type="button" variant="outline" aria-label={copy.export} title={copy.export} onClick={() => exportCourse()} className="min-h-11 min-w-11 h-auto gap-2 whitespace-normal"><Download className="size-4 shrink-0" aria-hidden="true" /><span className="hidden sm:inline">{copy.export}</span></Button><Button type="button" variant="ghost" className="min-h-11" disabled={(!!pending || voiceBusy)} onClick={() => { onNew?.(); setEditing(true); setProfile(initialProfile); setErrorCode(null); setVoiceReady(false); window.scrollTo({ top: 0 }) }}>{copy.newCourse}</Button></div>
        <details className="w-full text-sm text-[var(--cd-muted)]"><summary className="flex min-h-11 w-fit cursor-pointer items-center gap-2 font-semibold text-[var(--cd-ink)]">{copy.courseDetails}<ChevronDown className="size-4" aria-hidden="true" /></summary><div className="max-w-3xl space-y-3 pb-3 text-base leading-7"><Markdown>{session.plan.introduction}</Markdown><p>{copy.cost}</p><p>{copy.local}</p></div></details>
      </header>
      {session.completed.length === session.plan.steps.length && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-4 text-green-900"><p className="font-semibold">{copy.done}</p><p className="mt-2 text-base leading-7">{copy.congratulations}</p></div>}
      <div data-lesson={lesson ? true : undefined} className="learning-grid grid min-w-0 items-start gap-4 lg:gap-5">
        <nav aria-label={copy.program} className="learning-program min-w-0 rounded-[var(--cd-radius-panel)] border border-[var(--cd-line)] bg-[var(--cd-paper)] p-4">
          <h3 className="mb-2 text-base font-semibold">{copy.program}</h3>
          <p className="mb-3 text-sm text-[var(--cd-muted)]">{session.completed.length} / {session.plan.steps.length} {copy.completed}</p>
          <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[var(--cd-line)]" role="progressbar" aria-label={copy.program} aria-valuemin={0} aria-valuemax={session.plan.steps.length} aria-valuenow={session.completed.length}><div className="h-full bg-[var(--cd-brand)]" style={{ width: `${session.completed.length / session.plan.steps.length * 100}%` }} /></div>
          <div className="flex items-center gap-2">
            <button type="button" aria-expanded={programOpen} aria-controls={programId} onClick={() => setProgramOpen(value => !value)} className="learning-program-toggle flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-[var(--cd-line)] bg-white p-3 text-left text-base"><span>{session.activeStep + 1} / {session.plan.steps.length} · {programOpen ? copy.hideProgram : compact && fr ? 'Étapes' : copy.showProgram}</span><ChevronDown className={`size-5 shrink-0 ${programOpen ? 'rotate-180' : ''}`} aria-hidden="true" /></button>
            {lesson && compact && <Dialog open={tutorOpen} onOpenChange={open => {
                setTutorOpen(open)
                if (!open) { setReadReply(false); setVoiceBusy(false) }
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
          <div className="mx-auto max-w-[78ch] space-y-6">
          <header><p className="text-base font-semibold text-[var(--cd-brand)]">{copy.step} {session.activeStep + 1}</p><h3 className="mt-2 break-words text-2xl font-semibold leading-snug sm:text-[28px]">{currentStep ? stepTitle(currentStep.title) : ''}</h3><div className="mt-3 text-[var(--cd-muted)]"><Markdown>{currentStep?.objective || ''}</Markdown></div></header>
          {(errorAction !== 'coach' || coachMode === 'evaluate') && error}
          {!lesson ? <div className="space-y-4"><p className="text-base leading-7">{copy.emptyLesson}</p><Button type="button" disabled={(!!pending || voiceBusy)} onClick={() => void createLesson()} className={`${actionClass} gap-2`}>{pending && <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden="true" />}{pending ? copy.loadingLesson : copy.start}</Button></div> : <>
            <LearningAudio compact={compact} key={`${storageKey}:${session.activeStep}`} text={lesson.narration} summary={lesson.audioSummary} language={language} copy={copy} onUsage={refreshUsage} />
            <div className="cd-lesson-text"><Markdown>{lessonText || lesson.content}</Markdown></div>
            {documentId && <div className="space-y-2 rounded-xl border border-[var(--cd-line)] bg-[var(--cd-paper)] p-4">
              {lesson.source ? <><p className="text-base font-semibold">{copy.sourceQuote}{lesson.source.page ? ` · p. ${lesson.source.page}` : ''}</p><blockquote className="text-base leading-7">« {lesson.source.quote} »</blockquote></> : <p className="text-base leading-7 text-[var(--cd-muted)]">{copy.sourceMissing}</p>}
              {onOpenSource ? <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenSource(lesson.source?.page || undefined)}>{copy.openPdf}</Button> : <Link href={`/documents/${documentId}${lesson.source?.page ? `?page=${lesson.source.page}` : ''}`} className="inline-flex min-h-11 items-center font-semibold text-[var(--cd-brand)] underline">{copy.openPdf}</Link>}
            </div>}
            <form onSubmit={event => { event.preventDefault(); void coach('evaluate') }} className="space-y-4 border-t border-[var(--cd-line)] pt-6">
              <h4 className="text-xl font-semibold">{copy.questions}</h4>
              <ol className="list-decimal space-y-3 ps-6">{lesson.questions.map((item, index) => <li key={index}><Markdown>{item}</Markdown></li>)}</ol>
              <label className="block text-base font-semibold">{copy.answer}<textarea required rows={4} maxLength={3000} value={session.answers[session.activeStep] || ''} disabled={(!!pending || voiceBusy)} onChange={event => setSession({ ...session, answers: { ...session.answers, [session.activeStep]: event.target.value } })} placeholder={copy.answerPlaceholder} className={fieldClass} /></label>
              <Button type="submit" disabled={(!!pending || voiceBusy) || !(session.answers[session.activeStep] || '').trim()} className={`${actionClass} gap-2`}>{pending === 'coach' && coachMode === 'evaluate' && <Loader2 className="size-4 animate-spin" />}{copy.evaluate}</Button>
              <p className="text-sm leading-6 text-[var(--cd-muted)]">{copy.correctionHint}</p>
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
