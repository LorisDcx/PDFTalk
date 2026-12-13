'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { 
  Loader2, 
  Target,
  CheckCircle,
  XCircle,
  Trophy,
  RotateCcw,
  Sparkles,
  TrendingUp,
  BookOpen,
  ChevronRight,
  BarChart3
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/i18n'
import { useToast } from '@/components/ui/use-toast'
import { useAuth } from '@/components/auth-provider'
import { getPlanLimits } from '@/lib/plans'
import { quizFlowCopy, studyFlowCopy } from '@/lib/study-flow-locales'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'
import { adaptiveStudyCopy } from '@/lib/adaptive-study-locales'
import { buildAdaptiveQuiz, usableQuizCards } from '@/lib/study-quiz'
import { answerKey } from '@/lib/study-generation'
import { quizDraftKey, resumeQuiz } from '@/lib/quiz-resume'
import { scheduleReview } from '@/lib/study-scheduler'
import { readStudyProgress, writeStudyProgress } from '@/lib/study-progress-storage'

function shuffled<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}

interface QuizQuestion {
  id: string
  cardId?: string
  question: string
  correctAnswer: string
  options: string[]
  sourceRef?: string // e.g., "Page 5, ligne 12"
}

interface QuizSession {
  id: string
  date: string
  totalQuestions: number
  correctAnswers: number
  wrongAnswers: number
  timeSpent: number // in seconds
  wrongQuestionIds: string[]
}

interface QuizProps {
  documentId: string
  flashcards?: { id: string; question: string; answer: string; sourceRef?: string }[]
  cardState: 'loading' | 'ready' | 'error'
  onViewCards: () => void
  openFromCards?: boolean
  onAutoOpen?: () => void
}

export function Quiz({ documentId, flashcards: storedCards = [], cardState, onViewCards, openFromCards = false, onAutoOpen }: QuizProps) {
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null)
  const [isAnswered, setIsAnswered] = useState(false)
  const [score, setScore] = useState({ correct: 0, wrong: 0 })
  const [wrongQuestions, setWrongQuestions] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [questionCount, setQuestionCount] = useState(5)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [isQuizActive, setIsQuizActive] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  const [sessions, setSessions] = useState<QuizSession[]>([])
  const [startTime, setStartTime] = useState<number>(0)
  const [showStats, setShowStats] = useState(false)
  const openedFromCards = useRef(false)
  const nextButtonRef = useRef<HTMLButtonElement>(null)
  const { t, language } = useLanguage()
  const { toast } = useToast()
  const [generationError, setGenerationError] = useState('')
  const fr = language === 'fr'
  const { profile, user, refreshProfile } = useAuth()
  const flow = quizFlowCopy[language as StudyPdfLocale] || quizFlowCopy.en
  const common = studyFlowCopy[language as StudyPdfLocale] || studyFlowCopy.en
  const adaptive = adaptiveStudyCopy[language as StudyPdfLocale] || adaptiveStudyCopy.en

  const flashcards = usableQuizCards(storedCards)
  const draftKey = user && quizDraftKey(user.id, documentId, language)
  const [restored, setRestored] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const confirmAnswer = ({ fr: 'Valider ma réponse', en: 'Check my answer', es: 'Comprobar mi respuesta', de: 'Antwort prüfen', it: 'Verifica la risposta', pt: 'Verificar resposta', zh: '检查答案', ja: '回答を確認', ar: 'تحقق من إجابتي' } as const)[language]
  const maxQuestions = getPlanLimits(profile?.current_plan ?? null).maxQuizQuestions
  const selectedQuestionCount = Math.min(Math.max(questionCount, 5), maxQuestions)
  const distinctAnswers = Array.from(new Map(flashcards.map(card => card.answer.trim()).filter(Boolean).map(answer => [answerKey(answer), answer])).values())
  const canQuizFromFlashcards = flashcards.length >= 4 && distinctAnswers.length >= 4

  useEffect(() => {
    if (!openFromCards || cardState !== 'ready' || !canQuizFromFlashcards || openedFromCards.current) return
    openedFromCards.current = true
    queueMicrotask(() => {
      setIsDialogOpen(true)
      onAutoOpen?.()
    })
  }, [canQuizFromFlashcards, cardState, onAutoOpen, openFromCards])

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      try {
        const stored = localStorage.getItem(`quiz-sessions-${documentId}`)
        const parsed: unknown = stored ? JSON.parse(stored) : []
        setSessions(Array.isArray(parsed) ? parsed : [])
      } catch (error) {
        console.error('Failed to load quiz sessions:', error)
        setSessions([])
      }
    })
    return () => { active = false }
  }, [documentId])

  useEffect(() => {
    if (!draftKey || restored || cardState !== 'ready') return
    let active = true
    queueMicrotask(() => {
      if (!active) return
      try {
        const saved = resumeQuiz(localStorage.getItem(draftKey), new Set(storedCards.map(card => card.id)))
        if (saved) {
          setQuestions(saved.questions)
          setCurrentIndex(saved.currentIndex)
          setSelectedAnswer(saved.selectedAnswer)
          setIsAnswered(saved.isAnswered)
          setWrongQuestions(saved.wrongQuestions)
          setScore(saved.score)
          setElapsed(saved.elapsed)
          // A dashboard continuation may open a valid draft, never generate a replacement.
          const url = new URL(window.location.href)
          if (url.searchParams.get('view') === 'quiz' && url.searchParams.get('resume') === '1') {
            setStartTime(Date.now())
            setIsQuizActive(true)
            url.searchParams.delete('resume')
            window.history.replaceState(null, '', url)
          }
        }
      } catch { setSaveError(true) }
      setRestored(true)
    })
    return () => { active = false }
  }, [cardState, draftKey, restored, storedCards])

  useEffect(() => {
    // Opening the document alone must not make an older quiz the latest activity.
    if (!draftKey || !restored || !questions.length || !startTime) return
    try {
      if (isComplete) localStorage.removeItem(draftKey)
      else localStorage.setItem(draftKey, JSON.stringify({
        questions, currentIndex, selectedAnswer, isAnswered, wrongQuestions, updated: Date.now(),
        elapsed: elapsed + (isQuizActive ? Math.max(0, Date.now() - startTime) : 0),
      }))
    } catch { queueMicrotask(() => setSaveError(true)) }
  }, [draftKey, restored, questions, currentIndex, selectedAnswer, isAnswered, wrongQuestions, isComplete, isQuizActive, elapsed, startTime])

  const generateQuizFromFlashcards = () => {
    if (!canQuizFromFlashcards) return
    const progress = user ? readStudyProgress(user.id, flashcards.map(card => card.id)) : {}
    const set = buildAdaptiveQuiz(flashcards, progress, selectedQuestionCount)
    if (!set.length) { setGenerationError(t('quizNeedsDistinctCards')); return }
    setQuestions(set)
    startQuiz()
  }

  const generateQuizFromAI = async () => {
    if (isGenerating) return
    setGenerationError('')
    setIsGenerating(true)
    
    try {
      const response = await fetch('/api/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId,
          count: selectedQuestionCount,
          language,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        // Handle quota errors
        if (response.status === 403 && ['insufficient_pages', 'monthly_limit_reached', 'daily_limit_reached', 'quota_exceeded'].includes(data.code)) {
          setGenerationError(t('insufficientPages'))
          return
        }
        if (data.code === 'source_unavailable') {
          setGenerationError(fr ? 'Actualise la fiche pour retrouver le texte du PDF. Aucune page débitée.' : 'Refresh your notes to restore the PDF text. No pages charged.')
          return
        }
        throw new Error(data.code === 'generation_incomplete' ? adaptive.generationIncomplete : data.code === 'subscription_expired' ? t('accessExpired') :
          response.status === 503 || data.error === 'Document unavailable' ? t('notAvailable') : t('unexpectedError'))
      }

      if (!data.questions?.length) throw new Error(adaptive.generationIncomplete)
      void refreshProfile().catch(() => undefined)
      setQuestions(data.questions)
      setIsDialogOpen(false)
      startQuiz()
    } catch (error) {
      console.error('Quiz generation error:', error)
      setGenerationError(error instanceof TypeError ? (fr ? 'Connexion interrompue. Vérifie ton réseau puis réessaie.' : 'Connection interrupted. Check your network and try again.') : error instanceof Error ? error.message : t('unexpectedError'))
    } finally {
      setIsGenerating(false)
    }
  }

  const startQuiz = () => {
    setCurrentIndex(0)
    setSelectedAnswer(null)
    setIsAnswered(false)
    setScore({ correct: 0, wrong: 0 })
    setWrongQuestions([])
    setIsComplete(false)
    setElapsed(0)
    setIsQuizActive(true)
    setStartTime(Date.now())
    setIsDialogOpen(false)
  }

  const handleAnswer = (answer: string) => {
    if (isAnswered) return
    
    setSelectedAnswer(answer)
    setIsAnswered(true)

    const currentQuestion = questions[currentIndex]
    const isCorrect = answer === currentQuestion.correctAnswer

    if (isCorrect) {
      setScore(prev => ({ ...prev, correct: prev.correct + 1 }))
    } else {
      setScore(prev => ({ ...prev, wrong: prev.wrong + 1 }))
      setWrongQuestions(prev => [...prev, currentQuestion.id])
    }
    if (currentQuestion.cardId && user) {
      const currentProgress = readStudyProgress(user.id, flashcards.map(card => card.id))
      const nextProgress = { ...currentProgress, [currentQuestion.cardId]: scheduleReview(currentProgress[currentQuestion.cardId], isCorrect ? 'good' : 'again') }
      if (!writeStudyProgress(user.id, nextProgress)) toast({ title: t('error'), description: adaptive.saveFailed, variant: 'destructive' })
    }
  }

  const retryMistakes = () => {
    const missed = questions.filter(question => wrongQuestions.includes(question.id))
    if (!missed.length) return
    setQuestions(shuffled(missed.map(question => ({ ...question, options: shuffled(question.options) }))))
    startQuiz()
  }

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1)
      setSelectedAnswer(null)
      setIsAnswered(false)
    } else {
      completeQuiz()
    }
  }

  const completeQuiz = () => {
    const timeSpent = Math.round((elapsed + Date.now() - startTime) / 1000)
    
    const newSession: QuizSession = {
      id: `session-${Date.now()}`,
      date: new Date().toISOString(),
      totalQuestions: questions.length,
      correctAnswers: score.correct,
      wrongAnswers: score.wrong,
      timeSpent,
      wrongQuestionIds: wrongQuestions
    }

    const nextSessions = [newSession, ...sessions].slice(0, 20)
    setSessions(nextSessions)
    try {
      localStorage.setItem(`quiz-sessions-${documentId}`, JSON.stringify(nextSessions))
    } catch (error) {
      console.error('Failed to save quiz session:', error)
    }
    setIsComplete(true)
  }

  const getAverageScore = () => {
    if (sessions.length === 0) return 0
    const total = sessions.reduce((acc, s) => acc + (s.totalQuestions > 0 ? (s.correctAnswers / s.totalQuestions) * 100 : 0), 0)
    return Math.round(total / sessions.length)
  }

  const currentQuestion = questions[currentIndex]
  const progress = questions.length > 0 ? ((currentIndex + (isAnswered ? 1 : 0)) / questions.length) * 100 : 0

  useEffect(() => {
    if (!isAnswered || !isQuizActive) return
    const frame = requestAnimationFrame(() => nextButtonRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [isAnswered, isQuizActive])

  const paused = questions.length > 0 && !isComplete &&
    questions.every(q => !q.cardId || flashcards.some(card => card.id === q.cardId))
  const cost = Math.ceil(selectedQuestionCount / 5)
  const count = canQuizFromFlashcards ? Math.min(flashcards.length, selectedQuestionCount) : selectedQuestionCount

  return (
    <>
      <section className="cd-quiz-box" aria-labelledby="document-quiz-title">
        <h2 className="cd-heading" id="document-quiz-title">{fr ? 'Quiz express' : 'Quick quiz'}</h2>
        {saveError && <p role="alert" className="cd-alert">{adaptive.saveFailed}</p>}
        {cardState === 'loading' ? <p className="mt-4" role="status">{t('processing')}</p> :
          cardState === 'error' ? <div role="alert" className="mt-4">
            <p>{common.loadFailed}</p><button className="cd-link" onClick={onViewCards}>{fr ? 'Vérifier mes cartes' : 'Check my cards'}</button>
          </div> : <>
          <p className="cd-meta mb-5 mt-2">
            {paused ? `${t('question')} ${currentIndex + 1} / ${questions.length}` :
              canQuizFromFlashcards ? (fr ? `${count} questions sur tes cartes · Gratuit` : `${count} questions from your cards · Free`) :
              (fr ? `${count} questions sur ce PDF · ${cost} page${cost > 1 ? 's' : ''} de quota` : `${count} questions from this PDF · ${cost} quota page${cost > 1 ? 's' : ''}`)}
          </p>
          <button type="button" className="cd-action w-full" disabled={isGenerating}
            onClick={paused ? () => { setStartTime(Date.now()); setIsQuizActive(true) } : canQuizFromFlashcards ? generateQuizFromFlashcards : generateQuizFromAI}>
            {isGenerating ? t('generating') : paused ? (fr ? 'Reprendre le quiz' : 'Resume quiz') :
              canQuizFromFlashcards ? (fr ? 'Commencer le quiz' : 'Start quiz') : (fr ? 'Créer le quiz' : 'Create quiz')}
            <ChevronRight />
          </button>
          {generationError && !isDialogOpen && <p role="alert" className="cd-alert mt-3">{generationError}</p>}
          </>}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
        {sessions.length > 0 && (
          <Button 
            variant="outline" 
            className="min-h-11 gap-2"
            onClick={() => setShowStats(true)}
          >
            <BarChart3 className="h-4 w-4" />
            <span>{flow.recent}</span>
          </Button>
        )}

        <Dialog open={isDialogOpen} onOpenChange={open => { if (!isGenerating) { setGenerationError(''); setIsDialogOpen(open) } }}>
          <DialogTrigger asChild>
            <button type="button" className="cd-link" disabled={cardState !== 'ready' || isGenerating}>
              {paused ? (fr ? 'Nouveau quiz' : 'New quiz') : (fr ? 'Personnaliser' : 'Customize')}
            </button>
          </DialogTrigger>
          <DialogContent closeLabel={fr ? 'Fermer' : 'Close'} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} className="max-h-[90dvh] w-[calc(100%-24px)] overflow-y-auto rounded-2xl sm:rounded-2xl sm:max-w-xl">
            <DialogHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--cd-brand)]">
                  <Target className="h-6 w-6 text-white" />
                </div>
                <div>
                  <DialogTitle className="font-editorial text-2xl text-[var(--cd-ink)]">{t('quizMode')}</DialogTitle>
                  <DialogDescription>
                    {t('quizModeDesc')}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="py-6 space-y-4">
              <div className="space-y-2">
                <label htmlFor="quiz-question-count" className="text-sm font-medium">{t('numberOfQuestions')}</label>
                <div className="flex items-center gap-4">
                  <input
                    id="quiz-question-count"
                    type="range"
                    min={5}
                    max={maxQuestions}
                    step={5}
                    value={selectedQuestionCount}
                    onChange={(e) => setQuestionCount(parseInt(e.target.value))}
                    className="min-h-11 min-w-0 flex-1 accent-[var(--cd-brand)]"
                  />
                  <span className="w-12 text-center text-xl font-bold tabular-nums text-[var(--cd-ink)]">{selectedQuestionCount}</span>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                {[5, 10, 20]
                  .filter((num) => num <= maxQuestions)
                  .map((num) => (
                  <button
                    key={num}
                    aria-pressed={selectedQuestionCount === num}
                    onClick={() => setQuestionCount(num)}
                    className={cn(
                      "min-h-11 px-4 py-2 rounded-xl text-sm font-medium transition-colors",
                      selectedQuestionCount === num
                        ? "bg-[var(--cd-brand)] text-white"
                        : "border border-[var(--cd-line)] bg-white hover:bg-[var(--cd-paper)]"
                    )}
                  >
                    {num} {t('questions')}
                  </button>
                ))}
              </div>
            </div>
            <DialogFooter className="flex-col gap-4 sm:flex-col">
              {flashcards.length > 0 && (
                <div className="w-full space-y-2">
                <Button 
                  onClick={generateQuizFromFlashcards}
                  disabled={!canQuizFromFlashcards || isGenerating}
                  className="min-h-11 w-full bg-[var(--cd-brand)] text-white hover:bg-[var(--cd-brand-hover)]"
                  title={!canQuizFromFlashcards ? t('quizNeedsDistinctCards') : undefined}
                >
                  <Target className="h-4 w-4 mr-2" />
                  {adaptive.priorityQuiz} ({Math.min(selectedQuestionCount, flashcards.length)})
                </Button>
                <p className="text-sm text-[var(--cd-muted)]">{flow.freeCards} {adaptive.localProgress}</p>
                </div>
              )}
              {flashcards.length > 0 && !canQuizFromFlashcards && <p className="text-sm text-muted-foreground">{t('quizNeedsDistinctCards')}</p>}
              <div className="w-full space-y-2">
              <Button 
                onClick={generateQuizFromAI} 
                disabled={isGenerating}
                className="min-h-11 w-full border border-[var(--cd-line)] bg-white text-[var(--cd-ink)] hover:bg-[var(--cd-paper)]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {t('generating')}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    {t('generateNewQuiz')}
                  </>
                )}
              </Button>
              <p className="text-xs text-muted-foreground">{flow.aiCost} {t('pageCost').replace('{count}', String(Math.ceil(selectedQuestionCount / 5)))}</p>
              </div>
              {generationError && <p role="alert" className="cd-alert">{generationError}</p>}
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </section>

      <Dialog open={isQuizActive} onOpenChange={open => {
        if (!open) {
          if (!isComplete) setElapsed(elapsed + Math.max(0, Date.now() - startTime))
          setIsQuizActive(false)
        }
      }}>
        <DialogContent closeLabel={fr ? 'Fermer' : 'Close'} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} className="max-h-[90dvh] w-[calc(100%-24px)] overflow-y-auto rounded-2xl sm:rounded-2xl p-0 sm:max-w-2xl">
          <DialogTitle className="sr-only">{t('quizMode')}</DialogTitle>
          <DialogDescription className="sr-only">{t('quizModeDesc')}</DialogDescription>
          {!isComplete ? (
            <>
              <div className="border-b p-4 pr-12">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--cd-brand)]">
                      <Target className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{t('quizMode')}</h3>
                      <p className="text-sm text-muted-foreground">{t('question')} {currentIndex + 1} / {questions.length}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pe-3 text-sm">
                    <span className="flex items-center gap-1 text-emerald-600">
                      <CheckCircle className="h-4 w-4" />
                      {score.correct}
                    </span>
                    <span className="flex items-center gap-1 text-red-500">
                      <XCircle className="h-4 w-4" />
                      {score.wrong}
                    </span>
                  </div>
                </div>
                <Progress value={progress} className="h-2" />
              </div>

              <div className="p-6">
                <div className="mb-6">
                  <p className="text-xl font-semibold leading-relaxed sm:text-2xl">{currentQuestion?.question}</p>
                </div>

                <div className="space-y-3">
                  {currentQuestion?.options.map((option, i) => {
                    const isSelected = selectedAnswer === option
                    const isCorrect = option === currentQuestion.correctAnswer
                    const showResult = isAnswered

                    return (
                      <button
                        type="button"
                        key={i}
                        onClick={() => setSelectedAnswer(option)}
                        disabled={isAnswered}
                        aria-label={`${String.fromCharCode(65 + i)}. ${option}`}
                        aria-pressed={isSelected}
                        className={cn(
                          "min-h-12 w-full rounded-xl border border-[var(--cd-line)] p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cd-brand)]",
                          !showResult && !isSelected && "hover:border-[var(--cd-brand)] hover:bg-[var(--cd-paper)]",
                          !showResult && isSelected && "border-[var(--cd-brand)] bg-[var(--cd-wash)]",
                          showResult && isCorrect && "border-emerald-500 bg-emerald-50 dark:bg-emerald-950",
                          showResult && isSelected && !isCorrect && "border-red-500 bg-red-50 dark:bg-red-950",
                          showResult && !isSelected && !isCorrect && "text-[var(--cd-muted)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="flex min-w-0 items-center gap-3">
                            <span className={cn(
                              "w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-sm font-medium",
                              showResult && isCorrect ? "bg-emerald-700 text-white" :
                              showResult && isSelected && !isCorrect ? "bg-red-700 text-white" :
                              "bg-muted"
                            )}>
                              {String.fromCharCode(65 + i)}
                            </span>
                            <span className="min-w-0 break-words text-base leading-6 [overflow-wrap:anywhere]">{option}</span>
                          </span>
                          {showResult && isCorrect && <CheckCircle className="h-5 w-5 text-emerald-500" />}
                          {showResult && isSelected && !isCorrect && <XCircle className="h-5 w-5 text-red-500" />}
                        </div>
                      </button>
                    )
                  })}
                </div>

                {!isAnswered && <Button onClick={() => selectedAnswer && handleAnswer(selectedAnswer)} disabled={!selectedAnswer} className="mt-6 min-h-12 w-full bg-[var(--cd-brand)] text-white hover:bg-[var(--cd-brand-hover)]">{confirmAnswer}</Button>}
                <p aria-live="polite" className="mt-4 text-base font-medium text-[var(--cd-ink)]">{isAnswered ? (selectedAnswer === currentQuestion?.correctAnswer ? t('correct') : `${t('answer')} : ${currentQuestion?.correctAnswer}`) : ''}</p>

                  {isAnswered && currentQuestion?.sourceRef && (() => {
                    const page = Number(currentQuestion.sourceRef.match(/^Page\s+(\d+)/i)?.[1])
                    return page ? <a href={`/documents/${documentId}?page=${page}`} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-h-11 items-start gap-2 rounded-xl border border-[var(--cd-line)] bg-white p-3 text-start text-sm leading-6 text-[var(--cd-ink)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cd-brand)]"><BookOpen className="mt-1 size-4 shrink-0 text-[var(--cd-brand-hover)]" />{currentQuestion.sourceRef}</a>
                      : <p className="mt-2 flex items-center gap-1 text-sm text-muted-foreground"><BookOpen className="mt-1 size-4 shrink-0 text-[var(--cd-brand-hover)]" />{currentQuestion.sourceRef}</p>
                  })()}
                {isAnswered && (
                  <Button 
                    ref={nextButtonRef}
                    onClick={nextQuestion}
                    className="cd-action mt-6 w-full"
                  >
                    {currentIndex < questions.length - 1 ? (
                      <>
                        {t('next')}
                        <ChevronRight className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        {t('seeResults')}
                        <Trophy className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-6 p-6">
              <div className="space-y-2 pr-8">
                <Trophy className="h-7 w-7 text-[var(--cd-brand)]" />
                <h2 className="text-2xl font-semibold">{t('quizComplete')}</h2>
                <p className="text-muted-foreground">{score.correct} / {questions.length} · {t('correct')}</p>
              </div>
              <div className="rounded-xl border bg-[var(--cd-paper)] p-5">
                <span className="text-4xl font-semibold text-[var(--cd-ink)]">{questions.length > 0 ? Math.round((score.correct / questions.length) * 100) : 0}%</span>
                <Progress value={questions.length > 0 ? (score.correct / questions.length) * 100 : 0} className="mt-4 h-2" />
              </div>
              {wrongQuestions.length > 0 && (
                <div className="space-y-3">
                  <h3 className="font-semibold">{flow.history}</h3>
                  {questions.filter((question) => wrongQuestions.includes(question.id)).map((question) => (
                    <div key={question.id} className="rounded-xl border p-4">
                      <p className="font-medium">{question.question}</p>
                      <p className="mt-2 text-sm text-muted-foreground">{t('answer')} : {question.correctAnswer}</p>
                      {question.sourceRef && <p className="mt-1 text-xs text-muted-foreground">{common.source} : {question.sourceRef}</p>}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button 
                  variant="outline" 
                  className="min-h-11 flex-1"
                  onClick={() => setIsQuizActive(false)}
                >
                  {t('back')}
                </Button>
                {wrongQuestions.length > 0 && <Button variant="outline" className="min-h-11 flex-1" onClick={retryMistakes}><RotateCcw className="mr-2 h-4 w-4" />{adaptive.retryMistakes}</Button>}
                <Button 
                  className="min-h-11 flex-1 gap-2 bg-[var(--cd-brand)] text-white hover:bg-[var(--cd-brand-hover)]"
                  onClick={startQuiz}
                >
                  <RotateCcw className="h-4 w-4" />
                  {t('restart')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showStats} onOpenChange={setShowStats}>
        <DialogContent closeLabel={fr ? 'Fermer' : 'Close'} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[var(--cd-brand-hover)]" />
              {t('score')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-muted/50 text-center">
                <p className="text-3xl font-bold text-[var(--cd-brand-hover)]">{sessions.length}</p>
                <p className="text-sm text-muted-foreground">{flow.sessions}</p>
              </div>
              <div className="p-4 rounded-xl bg-muted/50 text-center">
                <p className="text-3xl font-bold text-[var(--cd-brand-hover)]">{getAverageScore()}%</p>
                <p className="text-sm text-muted-foreground">{flow.average}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold text-sm">{flow.recent}</h4>
              {sessions.slice(0, 5).map((session) => (
                <div key={session.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                  <span className="text-sm text-muted-foreground">
                    {new Date(session.date).toLocaleDateString(language)}
                  </span>
                  <span className={cn(
                    "font-medium",
                    (session.correctAnswers / session.totalQuestions) >= 0.7 ? "text-emerald-600" : "text-amber-600"
                  )}>
                    {session.correctAnswers}/{session.totalQuestions}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
