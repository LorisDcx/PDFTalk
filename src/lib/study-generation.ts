import { sampleDocumentSections, verifySourceQuote } from './document-retrieval.ts'
import { isCourseQuestion } from './course-question-quality.ts'
export type GeneratedCard = { question: string; answer: string; sourceQuote?: string }
export type GeneratedQuizQuestion = { question: string; correctAnswer: string; options: string[]; sourceQuote?: string }

export function normalized(value: string) {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[?!？！.。]+$/u, '').trim().toLowerCase()
}

export function parseGeneratedCards(content: string): GeneratedCard[] {
  const parsed: unknown = JSON.parse(content)
  if (!parsed || typeof parsed !== 'object' || !('flashcards' in parsed) || !Array.isArray(parsed.flashcards)) return []
  const seen = new Set<string>()
  return parsed.flashcards.flatMap((value: unknown) => {
    if (!value || typeof value !== 'object') return []
    const card = value as Record<string, unknown>
    if (typeof card.question !== 'string' || typeof card.answer !== 'string') return []
    const question = card.question.trim()
    const answer = card.answer.trim()
    if (question.length < 5 || question.length > 800 || !normalized(answer) || answer.length > 1200 || normalized(answer) === normalized(question) || !isCourseQuestion(question) || seen.has(normalized(question))) return []
    seen.add(normalized(question))
    return [{ question, answer, sourceQuote: typeof card.sourceQuote === 'string' ? card.sourceQuote : undefined }]
  })
}

export function parseGeneratedQuiz(content: string): GeneratedQuizQuestion[] {
  const parsed: unknown = JSON.parse(content)
  if (!parsed || typeof parsed !== 'object' || !('questions' in parsed) || !Array.isArray(parsed.questions)) return []
  const seen = new Set<string>()
  return parsed.questions.flatMap((value: unknown) => {
    if (!value || typeof value !== 'object') return []
    const question = value as Record<string, unknown>
    if (typeof question.question !== 'string' || typeof question.correctAnswer !== 'string' || !Array.isArray(question.options)) return []
    const prompt = question.question.trim()
    const answer = question.correctAnswer.trim()
    const options = question.options.filter((option): option is string => typeof option === 'string').map(option => option.trim())
    if (prompt.length < 5 || prompt.length > 800 || question.options.length !== 4 || !isCourseQuestion(prompt) || !answer || options.length !== 4 || options.some(option => !normalized(option) || option.length > 500) ||
        new Set(options.map(answerKey)).size !== 4 || !options.some(option => normalized(option) === normalized(answer)) || seen.has(normalized(prompt))) return []
    seen.add(normalized(prompt))
    return [{ question: prompt, correctAnswer: options.find(option => normalized(option) === normalized(answer))!, options,
      sourceQuote: typeof question.sourceQuote === 'string' ? question.sourceQuote : undefined }]
  })
}

export function uniqueByQuestion<T extends { question: string }>(items: T[]): T[] {
  const seen = new Set<string>()
  return items.filter(item => {
    const key = normalized(item.question)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function answerKey(value: string) {
  const clean = normalized(value).replace(/−/g, '-')
  if (/^[+-]?\d{1,12}([,.]\d{1,10})?$/.test(clean)) return String(Number(clean.replace(',', '.')))
  return clean
}

export function evidenceFor(content: string, quote?: string) {
  if (!quote || quote.length > 500 || quote.trim().split(/\s+/u).length > 25) return null
  return verifySourceQuote(content, quote)
}

type SourceItem = { question: string; sourceQuote?: string }
export async function generateStudySet<T extends SourceItem>(
  source: string, count: number, batchSize: number,
  generate: (excerpt: string, count: number, avoid: string[], signal: AbortSignal) => Promise<T[]>,
  requestSignal: AbortSignal,
) {
  const signal = AbortSignal.any([requestSignal, AbortSignal.timeout(75000)])
  const batches = Math.ceil(count / batchSize)
  const run = async (excerpt: string, size: number, avoid: string[]) => {
    signal.throwIfAborted()
    const result = await generate(excerpt, size, avoid, signal)
    const normalizedExcerpt = excerpt.normalize('NFKC').replace(/\s+/gu, ' ')
    return result.filter(item => item.sourceQuote &&
      normalizedExcerpt.includes(item.sourceQuote.normalize('NFKC').replace(/\s+/gu, ' ').trim()) &&
      evidenceFor(source, item.sourceQuote))
  }
  // Divide by section, with a little overlap to keep boundary sentences readable.
  const groups = await Promise.all(Array.from({ length: batches }, (_, i) => {
    const start = Math.max(0, Math.floor(source.length * i / batches) - 320)
    const end = Math.ceil(source.length * (i + 1) / batches) + 320
    return run(sampleDocumentSections(source.slice(start, end), 14000), Math.min(batchSize, count - i * batchSize), [])
  }))
  const items = uniqueByQuestion(groups.flat())
  const missing = count - items.length
  // At most one bounded repair. Never charge for an incomplete set.
  if (missing > 0 && missing <= batchSize) {
    const repair = await run(sampleDocumentSections(source, 16000), missing, items.map(item => item.question))
    items.push(...repair)
  }
  signal.throwIfAborted()
  return uniqueByQuestion(items).slice(0, count)
}
