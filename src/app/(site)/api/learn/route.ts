import { NextRequest, NextResponse } from 'next/server'
import { createTextCompletion } from '@/lib/openai'
import { selectTutorProfile } from '@/lib/chat-tutor'
import { learningRequestSchema, learningPlanSchema, learningLessonSchema, learningFeedbackSchema, buildLearningPrompt, wholeDocument } from '@/lib/learning'
import { checkLearningAccess, chargeLearningGeneration } from '@/lib/learning-access'
import { getDocumentContextWithStatus } from '@/lib/document-context'
import { selectDocumentContext, verifySourceQuote, wholeCourseContext } from '@/lib/document-retrieval'
import { studyLanguageNames } from '@/lib/study-language'
import { formatChatAnswer, isRenderableChatAnswer } from '@/lib/chat-answer-format'
import { learningCost, learningTokenLimit } from '@/lib/learning-cost'
import { streamTutorReply, tutorStreamType } from '@/lib/tutor-stream'
import { speakLesson } from '@/lib/learning-speech'
import { reserveIncludedCoaching, reserveTutorVoice } from '@/lib/learning-coaching'
import { isCourseQuestion } from '@/lib/course-question-quality'

export const maxDuration = 90

export async function POST(request: NextRequest) {
  try {
    const body = await request.text()
    if (body.length > 65000) return NextResponse.json({ code: 'invalid_request' }, { status: 400 })
    let json: unknown
    try { json = JSON.parse(body) } catch { return NextResponse.json({ code: 'invalid_request' }, { status: 400 }) }
    const parsed = learningRequestSchema.safeParse(json)
    if (!parsed.success) return NextResponse.json({ code: 'invalid_request' }, { status: 400 })
    const input = parsed.data
    if (input.action === 'lesson' && input.stepIndex >= input.plan.steps.length) return NextResponse.json({ code: 'invalid_request' }, { status: 400 })
    const access = await checkLearningAccess(learningCost[input.action])
    if (access.response) return access.response
    let fullSource: string | null = null
    if (input.documentId) {
      const result = await getDocumentContextWithStatus(access.supabase, access.user.id, input.documentId, true)
      if (!result.content) return NextResponse.json({ code: result.code }, { status: result.code === 'service_unavailable' ? 503 : result.code === 'subscription_expired' ? 403 : result.code === 'source_unavailable' ? 409 : 404 })
      fullSource = result.content
    }
    const theme = input.action === 'plan' ? input.profile.topic : input.action === 'lesson' ? input.plan.steps[input.stepIndex].title : `${input.step.title} ${input.question}`
    const spoken = input.action === 'coach' && input.mode === 'question' && input.spoken === true
    const source = !fullSource ? null
      : wholeDocument(input) && input.action !== 'coach'
        ? input.action === 'plan' ? wholeCourseContext(fullSource) : wholeCourseContext(fullSource, input.plan.steps, input.stepIndex)
        : selectDocumentContext(fullSource, `${input.profile.topic} ${input.profile.goal} ${theme}`, input.action === 'coach' ? 6000 : 24000)
    const allowance = input.action === 'coach' ? await reserveIncludedCoaching(access.user.id) : null
    if (allowance?.code) return NextResponse.json(allowance, { status: allowance.code === 'learning_daily_limit' ? 429 : allowance.code === 'subscription_expired' ? 403 : 503 })
    const modelInput = input.action !== 'coach' ? input : {
      profile: input.profile, step: input.step, mode: input.mode, question: input.question,
      lesson: { content: input.lesson.content.slice(0, spoken ? 5000 : 9000), questions: input.lesson.questions },
      history: input.history.map(({ role, content }) => ({ role, content: content.slice(0, spoken ? 520 : 1600) })),
    }
    const task = input.action === 'plan' ? 'learningPlan' : input.action === 'lesson' ? 'learningLesson'
      : selectTutorProfile(input.question, `${input.profile.topic} ${input.lesson.content}`).task === 'exercise' ? 'exercise' : 'learningCoach'
    const response = await createTextCompletion(task, {
      max_completion_tokens: spoken && task === 'learningCoach' ? 1100 : learningTokenLimit[input.action],
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildLearningPrompt(input, studyLanguageNames[input.language], source) },
        { role: 'user', content: JSON.stringify(modelInput) },
      ],
    }, { timeout: 80000, maxRetries: 0, signal: request.signal }, process.env.LEARNING_TEXT_MODEL)
    console.info('learning_usage', { userId: access.user.id, action: input.action, model: response.model,
      inputTokens: response.usage?.prompt_tokens, outputTokens: response.usage?.completion_tokens,
      totalTokens: response.usage?.total_tokens, quotaPages: learningCost[input.action] })
    const result: unknown = JSON.parse(response.choices[0]?.message?.content || '{}')
    if (input.action !== 'coach' && result && typeof result === 'object' && 'unsupported' in result && result.unsupported === true) {
      return NextResponse.json({ code: 'topic_unsupported' }, { status: 422 })
    }
    let data
    if (input.action === 'plan') {
      const plan = learningPlanSchema.parse(result)
      if (plan.steps.some(step => !isCourseQuestion(step.title))) throw new Error('Plan focuses on document metadata')
      const skills = new Set(plan.steps.map(step => step.title.toLowerCase().replace(/^\s*\d+[.)-]?\s*/, '').trim()))
      if (skills.size !== plan.steps.length) throw new Error('Duplicate learning steps')
      data = { plan }
    } else if (input.action === 'lesson') {
      const lesson = learningLessonSchema.parse(result)
      lesson.questions = [...new Set(lesson.questions.filter(isCourseQuestion))]
      if (!lesson.questions.length) throw new Error('No course questions generated')
      const content = formatChatAnswer(lesson.content)
      if (!content || !isRenderableChatAnswer(content)) throw new Error('Invalid lesson formatting')
      const quote = lesson.sourceQuote?.trim() || ''
      const excerpt = source && quote.split(/\s+/).length <= 25 ? verifySourceQuote(source, quote) : null
      const evidence = fullSource && excerpt ? verifySourceQuote(fullSource, quote, excerpt.page) : null
      if (fullSource && !evidence) return NextResponse.json({ code: 'source_unverified' }, { status: 422 })
      data = { lesson: { ...lesson, content, sourceQuote: evidence?.quote || '', source: evidence } }
    } else {
      const feedback = learningFeedbackSchema.parse(result)
      const answer = formatChatAnswer(feedback.answer)
      if (!answer || !isRenderableChatAnswer(answer)) throw new Error('Invalid feedback formatting')
      // Only synthesize a bounded tutor reply. A failed voice must never
      // discard a successful text turn or trigger the paid lesson audio flow.
      let audio: string | undefined
      let voiceRemaining: number | undefined
      let voiceLimit: number | undefined
      let fallback: 'limit' | 'unavailable' | undefined
      if (spoken && input.synthesize) {
        fallback = 'unavailable'
        if (answer.length <= 420 && !request.signal.aborted) {
          const slot = await reserveTutorVoice(access.user.id)
          voiceRemaining = slot.remaining
          voiceLimit = slot.limit
          if (slot.code === 'voice_daily_limit') fallback = 'limit'
          if (!slot.code) {
            if (request.headers.get('accept') === tutorStreamType) {
              const reply = { answer, mastered: false, voiceRemaining, voiceLimit,
                pagesUsed: 0, includedRequestsRemaining: allowance?.remaining,
                includedRequestsLimit: allowance?.limit, resetAt: allowance?.resetAt }
              return streamTutorReply(reply, request.signal, (signal, push) =>
                speakLesson(answer, 'cedar', studyLanguageNames[input.language], signal, true, push))
            }
            try {
              const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10000)])
              const wav = await speakLesson(answer, 'cedar', studyLanguageNames[input.language], signal, true)
              if (wav.byteLength) { audio = Buffer.from(wav).toString('base64'); fallback = undefined }
            } catch { console.warn('Tutor voice unavailable, using device playback') }
          }
        }
      }
      data = { ...feedback, answer, audio, fallback, voiceRemaining, voiceLimit, mastered: input.mode === 'evaluate' && feedback.mastered }
    }
    if (request.signal.aborted) return NextResponse.json({ code: 'cancelled' }, { status: 499 })
    const failure = input.action === 'coach' ? null : await chargeLearningGeneration(access)
    if (failure) return failure
    return NextResponse.json({ ...data, pagesUsed: learningCost[input.action], ...(allowance ? { includedRequestsRemaining: allowance.remaining, includedRequestsLimit: allowance.limit, resetAt: allowance.resetAt } : {}) }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Learning generation failed:', error instanceof Error ? error.message : 'Unknown error')
    return NextResponse.json({ code: 'ai_unavailable' }, { status: 502 })
  }
}
