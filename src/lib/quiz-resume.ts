import { z } from 'zod'
import { answerKey } from './study-generation.ts'

export const quizDraftKey = (userId: string, documentId: string, language: string) =>
  `cramdesk-quiz-v1:${userId}:${documentId}:${language}`

const question = z.object({
  id: z.string().min(1), cardId: z.string().optional(), question: z.string().min(1),
  correctAnswer: z.string().min(1), sourceRef: z.string().optional(),
  options: z.array(z.string().min(1)).length(4),
}).refine(item => item.options.includes(item.correctAnswer) && new Set(item.options.map(answerKey)).size === 4)

const draft = z.object({
  questions: z.array(question).min(1).max(100),
  currentIndex: z.number().int().nonnegative(),
  isAnswered: z.boolean(), selectedAnswer: z.string().nullable(),
  wrongQuestions: z.array(z.string()).max(100),
  elapsed: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
})

export function resumeQuiz(raw: string | null, cardIds: Set<string>) {
  if (!raw) return null
  let value: unknown
  try { value = JSON.parse(raw) } catch { return null }
  const parsed = draft.safeParse(value)
  if (!parsed.success) return null
  const { questions, currentIndex, isAnswered, selectedAnswer, wrongQuestions } = parsed.data
  const current = questions[currentIndex]
  if (!current || (isAnswered && !selectedAnswer) || (selectedAnswer && !current.options.includes(selectedAnswer))) return null
  if (new Set(questions.map(q => q.id)).size !== questions.length || questions.some(q => q.cardId && !cardIds.has(q.cardId))) return null
  const answered = questions.slice(0, currentIndex + Number(isAnswered))
  const wrong = new Set(wrongQuestions)
  if (wrong.size !== wrongQuestions.length || wrongQuestions.some(id => !answered.some(q => q.id === id))) return null
  if (isAnswered && wrong.has(current.id) !== (selectedAnswer !== current.correctAnswer)) return null
  return { ...parsed.data, score: { correct: answered.length - wrong.size, wrong: wrong.size } }
}
