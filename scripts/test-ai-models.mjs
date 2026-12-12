import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import * as policy from '../src/lib/ai-models.ts'
import * as retrieval from '../src/lib/document-retrieval.ts'
import * as quality from '../src/lib/course-question-quality.ts'
import * as language from '../src/lib/study-language.ts'
import * as tutor from '../src/lib/chat-tutor.ts'
import * as formatting from '../src/lib/chat-answer-format.ts'

const { textModelSettings, estimateTextCost } = policy
assert.equal(textModelSettings('exercise').model, 'gpt-6.1-sol')
assert.equal(textModelSettings('writer').model, 'gpt-6.1-terra')
assert.equal(textModelSettings('summary').model, 'gpt-6-luna')
assert.equal(textModelSettings('suggestions').reasoning_effort, 'none')
assert.notEqual(textModelSettings('format', 'gpt-6.1-sol').reasoning_effort, 'none')
assert.throws(() => textModelSettings('learningCoach', 'gpt-4o'), /supported text model/)
assert.equal(textModelSettings('learningLesson', 'gpt-6.1-sol').model, 'gpt-6.1-sol')
assert.equal(estimateTextCost('gpt-6-luna', 8000, 2000), 0.0018)
assert.equal(estimateTextCost('gpt-6.1-sol', 8000, 2000), 0.036)
assert.equal(estimateTextCost('gpt-6.1-terra-2026-10-01', 8000, 2000), 0.018)
assert.equal(estimateTextCost('unknown', 8000, 2000), null)
assert.equal(estimateTextCost('gpt-6-luna', -1, 2000), null)
assert.equal(estimateTextCost('gpt-6-luna', 300000, 2000), 0.0615)

let captured, finishReason = 'stop', usage = { prompt_tokens: 8000, completion_tokens: 2000 }
let importScenario = ''
const logs = []
const modules = {
  openai: class { chat = { completions: { create: async (request, options) => {
    captured = { request, options }
    if (importScenario) {
      assert.equal(request.model, policy.AI_MODELS.everyday)
      assert.ok(options.timeout < 60_000)
      const isDigest = !!request.response_format
      if ((importScenario === 'missing-reading' && !isDigest) || (importScenario === 'missing-digest' && isDigest)) {
        throw Object.assign(new Error('Model unavailable'), { status: 404 })
      }
      const content = isDigest ? '{"summary":["Une fonction affine est de la forme ax+b."]}' : 'Le coefficient a représente la pente.'
      return { model: request.model, usage: { total_tokens: 60 }, choices: [{ finish_reason: 'stop', message: { content } }] }
    }
    return { id: 'test', model: request.model, usage, choices: [{ finish_reason: finishReason, message: { content: '{"answer":"OK"}' } }] }
  } } } },
  '@/lib/ai-models': policy, '@/lib/document-retrieval': retrieval,
  '@/lib/course-question-quality': quality, '@/lib/study-language': language,
}
const js = ts.transpileModule(readFileSync(new URL('../src/lib/openai.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText
const exports = {}
vm.runInNewContext(js, { exports, require: name => { assert.ok(modules[name], name); return modules[name] }, process: { env: {} }, console: { warn() {}, info: (...args) => logs.push(args) } })
const { createTextCompletion, generateStudySheet } = exports
importScenario = 'missing-reading'
const partial = await generateStudySheet('Cours fictif', 'fr')
assert.ok(partial.digest.summary.length)
assert.equal(partial.easyReading, null)
assert.equal(partial.tokensUsed, 60)
importScenario = 'missing-digest'
await assert.rejects(() => generateStudySheet('Cours fictif', 'fr'), /Model unavailable/)
importScenario = 'complete'
assert.equal((await generateStudySheet('Cours fictif', 'fr')).tokensUsed, 120)
importScenario = ''
const request = { messages: [{ role: 'user', content: 'Private synthetic content' }], max_completion_tokens: 2000 }
await createTextCompletion('exercise', request, { maxRetries: 0 })
assert.equal(captured.request.model, 'gpt-6.1-sol')
assert.equal(captured.request.reasoning_effort, 'medium')
assert.equal(captured.request.service_tier, 'default')
assert.equal(captured.request.max_completion_tokens, 2000)
assert.ok(!('temperature' in captured.request) && !('max_tokens' in captured.request))
assert.equal(captured.options.maxRetries, 0)
assert.equal(logs.at(-1)[1].estimatedStandardUncachedUsd, 0.036)
assert.ok(!JSON.stringify(logs).includes('Private synthetic content'))
finishReason = 'length'
await assert.rejects(() => createTextCompletion('quiz', request), /Incomplete AI output/)
assert.equal(logs.at(-1)[1].finishReason, 'length')
finishReason = 'stop'
usage = undefined
await createTextCompletion('summary', request)
assert.equal(logs.at(-1)[1].estimatedStandardUncachedUsd, null)
console.log('AI routing, request compatibility, incomplete output, cost estimates and private usage logging passed')

// Exercise the actual chat route: access checks, primary selection and one fallback.
let documentAllowed = true, primaryFails = false, allFail = false, invalidFormat = false
const calls = []
const chatModules = {
  'next/server': { NextResponse: Response },
  '@/lib/supabase/server': { createServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'test' } } }) } }) },
  '@/lib/document-context': { getDocumentContextWithStatus: async () => documentAllowed
    ? { content: '[[PAGE 1]] Compression isotherme. Gaz parfait. P1=1 atm, V1=8 L, V2=5 L.', code: null }
    : { content: null, code: 'subscription_expired' } },
  '@/lib/document-retrieval': retrieval, '@/lib/chat-tutor': tutor, '@/lib/chat-answer-format': formatting,
  '@/lib/openai': { createTextCompletion: async (task, _request, options) => {
    calls.push(task)
    assert.equal(options.maxRetries, 0)
    assert.ok(options.signal)
    if (allFail || (primaryFails && task !== 'fallback')) throw new Error('Synthetic service failure')
    return { choices: [{ message: { content: JSON.stringify({ answer: invalidFormat && task !== 'format' ? 'La formule $x' : 'Le travail reçu vaut environ 381 J.', sourceQuote: '' }) } }] }
  } },
}
const chatJs = ts.transpileModule(readFileSync(new URL('../src/app/(site)/api/chat/route.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText
const chatExports = {}
vm.runInNewContext(chatJs, { exports: chatExports, require: name => { assert.ok(chatModules[name], name); return chatModules[name] }, console: { error() {} } })
const chatRequest = question => new Request('http://localhost/api/chat', { method: 'POST', body: JSON.stringify({ documentId: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', question }) })
documentAllowed = false
assert.equal((await chatExports.POST(chatRequest('Explique le cours'))).status, 403)
assert.equal(calls.length, 0)
documentAllowed = true
assert.equal((await chatExports.POST(chatRequest('Explique le cours'))).status, 200)
assert.deepEqual(calls.splice(0), ['chat'])
assert.equal((await chatExports.POST(chatRequest('Calcule le travail de compression isotherme'))).status, 200)
assert.deepEqual(calls.splice(0), ['exercise'])
primaryFails = true
assert.equal((await chatExports.POST(chatRequest('Calcule le travail de compression isotherme'))).status, 200)
assert.deepEqual(calls.splice(0), ['exercise', 'fallback'])
primaryFails = false
invalidFormat = true
assert.equal((await chatExports.POST(chatRequest('Explique le cours'))).status, 200)
assert.deepEqual(calls.splice(0), ['chat', 'format'])
allFail = true
assert.equal((await chatExports.POST(chatRequest('Explique le cours'))).status, 502)
assert.deepEqual(calls.splice(0), ['chat', 'fallback'])
console.log('Chat access, task selection, fallback, format repair and provider failure passed')
