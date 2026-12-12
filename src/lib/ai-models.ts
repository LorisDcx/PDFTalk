// Standard API pricing checked against OpenAI Docs on 2026-10-30.
export const AI_MODELS = {
  everyday: 'gpt-6-luna',
  writing: 'gpt-6.1-terra',
  reasoning: 'gpt-6.1-sol',
} as const

export type TextModel = typeof AI_MODELS[keyof typeof AI_MODELS]
export type TextTask = 'summary' | 'reading' | 'compare' | 'translation' | 'suggestions'
  | 'quiz' | 'flashcards' | 'slides' | 'chat' | 'exercise' | 'fallback' | 'format'
  | 'writer' | 'rewrite' | 'learningPlan' | 'learningLesson' | 'learningCoach'

export function textModelSettings(task: TextTask, learningOverride?: string) {
  let model: TextModel = task === 'exercise' ? AI_MODELS.reasoning
    : task === 'writer' || task === 'rewrite' || task === 'fallback' ? AI_MODELS.writing
      : AI_MODELS.everyday
  if (learningOverride) {
    if (!Object.values(AI_MODELS).includes(learningOverride as TextModel)) {
      throw new Error('LEARNING_TEXT_MODEL must be a supported text model from ai-models.ts')
    }
    model = learningOverride as TextModel
  }
  // Tiny jobs need their output budget for the answer rather than reasoning.
  const reasoning_effort = task === 'suggestions' || task === 'format' ? (model === AI_MODELS.reasoning ? 'low' : 'none')
    : ['summary', 'reading', 'compare', 'exercise', 'learningLesson', 'learningCoach', 'writer'].includes(task) ? 'medium' : 'low'
  return { model, reasoning_effort } as const
}

export function estimateTextCost(model: string, inputTokens: number, outputTokens: number) {
  const rates: Record<TextModel, { input: number; output: number }> = {
    'gpt-6-luna': { input: 0.10, output: 0.50 },
    'gpt-6.1-terra': { input: 1, output: 5 },
    'gpt-6.1-sol': { input: 2, output: 10 },
  }
  const id = (Object.keys(rates) as TextModel[]).find(id => model === id || model.startsWith(`${id}-`))
  if (!id || !Number.isFinite(inputTokens) || !Number.isFinite(outputTokens) || inputTokens < 0 || outputTokens < 0) return null
  const longContext = inputTokens > 272_000
  // Ignores cache discounts, cache writes and regional uplift; not an invoice.
  return (inputTokens * rates[id].input * (longContext ? 2 : 1)
    + outputTokens * rates[id].output * (longContext ? 1.5 : 1)) / 1_000_000
}
