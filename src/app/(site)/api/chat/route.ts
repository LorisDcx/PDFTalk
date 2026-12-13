import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { createTextCompletion } from '@/lib/openai'
import type { TextTask } from '@/lib/ai-models'
import { getDocumentContextWithStatus } from '@/lib/document-context'
import { tutorDocumentContext, verifySourceQuote } from '@/lib/document-retrieval'
import { reserveTutorVoice } from '@/lib/learning-coaching'
import { speakLesson } from '@/lib/learning-speech'
import { resolveStudyLanguage, studyLanguageNames } from '@/lib/study-language'
import { streamTutorReply, tutorStreamType } from '@/lib/tutor-stream'
import { buildSpokenTutorPrompt, buildTutorPrompt, selectTutorProfile } from '@/lib/chat-tutor'
import { formatChatAnswer, isRenderableChatAnswer } from '@/lib/chat-answer-format'

export const maxDuration = 90

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()

    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') return NextResponse.json({ code: 'invalid_request' }, { status: 400 })
    const { documentId, question, history }: { documentId: unknown; question: unknown; history?: unknown } = body
    const spoken = body.spoken === true
    const synthesize = spoken && body.synthesize === true && request.headers.get('accept') === tutorStreamType
    const language = studyLanguageNames[resolveStudyLanguage(body.language)]
    const page = Number.isSafeInteger(body.page) && body.page > 0 ? Number(body.page) : undefined
    const documentResult = await getDocumentContextWithStatus(supabase, user.id, documentId, spoken)

    if (!documentResult.content) {
      if (documentResult.code === 'source_unavailable') return NextResponse.json({ code: 'source_unavailable' }, { status: 409 })
      if (documentResult.code === 'subscription_expired') return NextResponse.json({ error: 'Access expired', code: 'access_expired' }, { status: 403 })
      if (documentResult.code === 'service_unavailable') return NextResponse.json({ error: 'Service unavailable', code: 'service_unavailable' }, { status: 503 })
      return NextResponse.json({ error: 'Document unavailable', code: 'document_unavailable' }, { status: 404 })
    }
    const documentContent = documentResult.content
    const validHistory = history == null || (Array.isArray(history) && history.length <= 4 &&
      history.reduce((total: number, msg: unknown) => total + (typeof (msg as { content?: unknown })?.content === 'string' ? (msg as { content: string }).content.length : 0), 0) <= 30000 &&
      history.every((msg: unknown) => {
        if (!msg || typeof msg !== 'object') return false
        const entry = msg as Record<string, unknown>
        return (entry.role === 'user' || entry.role === 'assistant') &&
          typeof entry.content === 'string' && entry.content.length <= 8000
      }))
    if (typeof question !== 'string' || !question.trim() || question.length > 6000 || !validHistory) {
      return NextResponse.json({ error: 'Invalid question or history' }, { status: 400 })
    }

    // Build conversation history for context
    const conversationHistory = (history as { role: 'user' | 'assistant'; content: string }[] | undefined)?.map(msg => ({
      role: msg.role,
      content: msg.content,
    })) || []

    const searchQuestion = [...conversationHistory.filter(msg => msg.role === 'user').slice(-2).map(msg => msg.content), question].join(' ')
    const relevantContent = tutorDocumentContext(documentContent, searchQuestion, page, spoken ? 8000 : 15000)
    const tutor = selectTutorProfile(question, relevantContent)

    const messages = [
      { role: 'system' as const, content: spoken ? buildSpokenTutorPrompt(tutor, relevantContent, language) : buildTutorPrompt(tutor, relevantContent) },
      ...conversationHistory,
      { role: 'user' as const, content: question },
    ]
    const askModel = async (task: TextTask) => {
      const response = await createTextCompletion(task, { messages, max_completion_tokens: spoken && tutor.task !== 'exercise' ? 1100 : tutor.maxCompletionTokens, response_format: { type: 'json_object' } }, { timeout: 35000, maxRetries: 0, signal: request.signal })
      const content = response.choices[0]?.message?.content?.trim()
      if (!content) throw new Error(`Empty response for ${task}`)
      let parsed: { answer?: unknown; sourceQuote?: unknown }
      try { parsed = JSON.parse(content) } catch { throw new Error(`Invalid JSON for ${task}`) }
      if (typeof parsed.answer !== 'string' || !parsed.answer.trim()) throw new Error(`Empty answer for ${task}`)
      return { answer: parsed.answer.trim(), sourceQuote: parsed.sourceQuote }
    }

    let result
    try {
      result = await askModel(tutor.task)
    } catch (primaryError) {
      if (request.signal.aborted) return NextResponse.json({ code: 'cancelled' }, { status: 499 })
      console.error('Primary chat model failed; trying fallback:', primaryError)
      try {
        result = await askModel('fallback')
      } catch (fallbackError) {
        console.error('Fallback chat model failed:', fallbackError)
        return NextResponse.json({ error: 'AI service temporarily unavailable', code: 'ai_unavailable' }, { status: 502 })
      }
    }

    let answer = formatChatAnswer(result.answer)
    if (!answer || !isRenderableChatAnswer(answer)) {
      try {
        const repair = await createTextCompletion('format', {
          max_completion_tokens: 7000,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'Repair the Markdown and LaTeX formatting of this study answer. Return JSON with one string field named answer. Preserve all reasoning, numbers, units, assumptions and conclusions. Do not add new claims. Use $...$ for inline math. Every display equation must have its opening and closing $$ on separate lines with blank lines around the equation. Close every math delimiter. Put headings, list items and table rows on separate lines.' },
            { role: 'user', content: result.answer },
          ],
        }, { timeout: 15000, maxRetries: 0, signal: request.signal })
        const repaired = JSON.parse(repair.choices[0]?.message?.content || '{}') as { answer?: unknown }
        answer = typeof repaired.answer === 'string' ? formatChatAnswer(repaired.answer) : null
      } catch (repairError) {
        console.error('Chat answer formatting repair failed:', repairError)
      }
    }
    if (!answer || !isRenderableChatAnswer(answer)) {
      return NextResponse.json({ error: 'AI answer formatting unavailable', code: 'ai_unavailable' }, { status: 502 })
    }

    const quote = typeof result.sourceQuote === 'string' ? result.sourceQuote.trim() : ''
    const source = quote && quote.split(/\s+/).length <= 25 && verifySourceQuote(relevantContent, quote, page)
      ? verifySourceQuote(documentContent, quote, page) : null
    if (request.signal.aborted) return NextResponse.json({ code: 'cancelled' }, { status: 499 })
    if (synthesize) {
      // Share the daily Cedar allowance with Learn. Device playback never reserves a turn.
      const reply = { answer, source, mastered: false, pagesUsed: 0 }
      if (answer.length <= 420) {
        const slot = await reserveTutorVoice(user.id)
        const voice = { ...reply, voiceRemaining: slot.remaining, voiceLimit: slot.limit }
        if (slot.code === 'voice_daily_limit') return NextResponse.json({ ...voice, fallback: 'limit' })
        if (!slot.code && !request.signal.aborted) {
          return streamTutorReply(voice, request.signal, (signal, push) => speakLesson(answer, 'cedar', language, signal, true, push))
        }
      }
      return NextResponse.json({ ...reply, fallback: 'unavailable' })
    }
    return NextResponse.json({ answer, source }, { headers: { 'Cache-Control': 'no-store' } })

  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json({ error: 'Failed to process question' }, { status: 500 })
  }
}
