// Default: free model-access check. --live: six small, billable synthetic checks.
// Does not print credentials, account identifiers or user documents.
import { readFileSync, writeFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import OpenAI from 'openai'
import nextEnv from '@next/env'
import { speechModel } from '../src/lib/learning-speech.ts'
import * as policy from '../src/lib/ai-models.ts'
import * as retrieval from '../src/lib/document-retrieval.ts'
import * as quality from '../src/lib/course-question-quality.ts'
import * as language from '../src/lib/study-language.ts'
import { buildTutorPrompt, selectTutorProfile } from '../src/lib/chat-tutor.ts'

nextEnv.loadEnvConfig(process.cwd())
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, maxRetries: 0, timeout: 60000 })
const expected = [...Object.values(policy.AI_MODELS), speechModel, process.env.LEARNING_TRANSCRIPTION_MODEL || 'gpt-transcribe']
const report = { checkedAt: new Date().toISOString(), provider: 'OpenAI', access: [], checks: [], estimatedStandardUncachedUsd: 0 }
try {
  const list = await client.models.list()
  report.access = expected.map(model => ({ model, listed: list.data.some(item => item.id === model) }))
  if (report.access.some(item => !item.listed)) process.exitCode = 1
  if (process.argv.includes('--live')) {
    const modules = {
      openai: OpenAI, '@/lib/ai-models': policy, '@/lib/document-retrieval': retrieval,
      '@/lib/course-question-quality': quality, '@/lib/study-language': language,
    }
    const js = ts.transpileModule(readFileSync(new URL('../src/lib/openai.ts', import.meta.url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText
    const exports = {}
    const usage = []
    vm.runInNewContext(js, { exports, require: name => {
      if (!modules[name]) throw new Error(`Unexpected import: ${name}`)
      return modules[name]
    }, process, console: { info: (event, data) => { if (event === 'ai_usage') usage.push(data) } } })
    const { createTextCompletion, generateDocumentDigest, generateEasyReading } = exports
    async function check(name, run) {
      const filter = process.argv.find(arg => arg.startsWith('--only='))?.slice(7)
      if (filter && !name.toLowerCase().includes(filter.toLowerCase())) return
      const first = usage.length
      try { const details = await run(); report.checks.push({ name, passed: true, details, usage: usage.slice(first) }) }
      catch (error) { report.checks.push({ name, passed: false, status: error.status, code: error.code, error: error.status ? undefined : error.message, usage: usage.slice(first) }); process.exitCode = 1 }
      console.log(JSON.stringify(report.checks.at(-1)))
    }
    const source = '[[PAGE 1]] La photosynthèse transforme l’énergie lumineuse en énergie chimique. Les plantes utilisent du dioxyde de carbone et de l’eau pour produire des glucides et libérer du dioxygène. La respiration cellulaire libère l’énergie des molécules organiques.'
    await check('French PDF digest: language, topic, verified quote', async () => {
      const { digest } = await generateDocumentDigest(source, 'fr')
      if (!digest.summary.some(item => /photosynth/i.test(item)) || !digest.keyClauses.some(item => item.sourceQuote && source.includes(item.sourceQuote))) throw new Error('Missing subject or verified source')
    })
    await check('English easy reading: faithful explanation', async () => {
      const { easyReading } = await generateEasyReading(source, 'en')
      if (!/photosynth/i.test(easyReading) || !/carbon dioxide/i.test(easyReading)) throw new Error('Missing source concepts in English')
    })
    await check('Luna quiz: correct answer and JSON contract', async () => {
      const response = await createTextCompletion('quiz', { max_completion_tokens: 2400, response_format: { type: 'json_object' }, messages: [
        { role: 'system', content: 'Create exactly one French multiple-choice question from the source. Return JSON {"questions":[{"question":"...","correctAnswer":"...","options":["...","...","...","..."],"sourceQuote":"..."}]}. Copy sourceQuote exactly. Source: La dérivée de f(x)=x² est f\u2032(x)=2x.' },
        { role: 'user', content: 'Ask for the derivative of x².' },
      ] }, { maxRetries: 0 })
      const item = JSON.parse(response.choices[0].message.content).questions?.[0]
      if (!item || !/2\s*\*?\s*x/.test(item.correctAnswer) || !item.options.includes(item.correctAnswer)) throw new Error('Incorrect quiz answer')
    })
    await check('Sol exercise: isothermal compression, units and sign', async () => {
      const question = 'Calcule le travail reçu par un gaz parfait lors d’une compression isotherme réversible de 8 L à 5 L, avec une pression initiale de 1 atm. Donne le résultat en joules.'
      const context = '[[PAGE 1]] Gaz parfait. Compression isotherme réversible. V1=8 L, V2=5 L, P1=1 atm. Convention : travail reçu par le gaz positif. 1 atm = 101325 Pa.'
      const tutor = selectTutorProfile(question, context)
      const response = await createTextCompletion(tutor.task, { max_completion_tokens: 4000, response_format: { type: 'json_object' }, messages: [
        { role: 'system', content: buildTutorPrompt(tutor, context) + '\nAlso return a numeric workJ field with the final work received in joules.' },
        { role: 'user', content: question },
      ] }, { maxRetries: 0 })
      const result = JSON.parse(response.choices[0].message.content)
      const expectedWork = 101325 * 0.008 * Math.log(8 / 5)
      if (!Number.isFinite(result.workJ) || Math.abs(result.workJ - expectedWork) > 1 || !result.answer) throw new Error('Wrong work, unit or sign')
      return { expectedWorkJ: expectedWork, actualWorkJ: result.workJ }
    })
    await check('Terra rewriting: preserve facts', async () => {
      const response = await createTextCompletion('rewrite', { max_completion_tokens: 1200, messages: [
        { role: 'system', content: 'Reformule en français clair. Conserve les nombres, les faits et les incertitudes. Réponds seulement avec le texte reformulé.' },
        { role: 'user', content: 'Notre expérience porte sur 24 plantes pendant 14 jours. Le groupe A reçoit 100 mL d’eau par jour, le groupe B 50 mL. Les résultats ne permettent pas de conclure à un effet causal.' },
      ] }, { maxRetries: 0 })
      const text = response.choices[0].message.content
      if (!['24', '14', '100', '50'].every(value => text.includes(value)) || !/ne .*pas|pas .*conclu|aucun|impossible|permettent pas/i.test(text)) throw new Error('Changed facts or uncertainty')
    })
    await check('Luna suggestions: small output budget', async () => {
      const response = await createTextCompletion('suggestions', { max_completion_tokens: 400, response_format: { type: 'json_object' }, messages: [
        { role: 'system', content: 'Return JSON {"suggestions":["...","...","..."]}. Exactly three short French questions about photosynthesis.' },
        { role: 'user', content: source },
      ] }, { maxRetries: 0 })
      if (JSON.parse(response.choices[0].message.content).suggestions?.length !== 3) throw new Error('Incomplete suggestions')
    })
    report.estimatedStandardUncachedUsd = usage.reduce((total, item) => total + (item.estimatedStandardUncachedUsd ?? 0), 0)
  }
} catch (error) {
  report.error = { status: error.status, code: error.code, type: error.name }
  process.exitCode = 1
}
if (process.argv.includes('--save')) writeFileSync(new URL('../docs/ai-model-check.json', import.meta.url), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
