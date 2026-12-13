import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import * as stream from '../src/lib/tutor-stream.ts'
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
let voiceSlots = 0, speechCalls = 0, limit = false, missingSource = false, failingVoice = false
let lastPrompt = '', lastQuote = '', lastAnswer = ''
const chatModules = {
  '@/lib/study-language': language,
  '@/lib/tutor-stream': stream,
  '@/lib/learning-coaching': { reserveTutorVoice: async user => {
    assert.equal(user, 'test')
    voiceSlots++
    return { code: limit ? 'voice_daily_limit' : null, remaining: limit ? 0 : 2, limit: 3 }
  } },
  '@/lib/learning-speech': { speakLesson: async (text, voice, lang, signal, tutor, push) => {
    assert.equal(text, lastAnswer)
    assert.equal(voice, 'cedar')
    assert.equal(lang, 'French')
    assert.equal(tutor, true)
    assert(!signal.aborted)
    speechCalls++
    if (failingVoice) throw Error('Simulated outage')
    push('AQI=')
  } },
  'next/server': { NextResponse: Response },
  '@/lib/supabase/server': { createServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'test' } } }) } }) },
  '@/lib/document-context': { getDocumentContextWithStatus: async (_db, _owner, _id, original) => original && missingSource ? { content: null, code: 'source_unavailable' } : documentAllowed
    ? { content: '[[PAGE 1]] Compression isotherme. Gaz parfait. P1=1 atm, V1=8 L, V2=5 L. [[PAGE 2]] Compression isotherme. Exemple de détente.', code: null }
    : { content: null, code: 'subscription_expired' } },
  '@/lib/document-retrieval': retrieval, '@/lib/chat-tutor': tutor, '@/lib/chat-answer-format': formatting,
  '@/lib/openai': { createTextCompletion: async (task, _request, options) => {
    lastPrompt = _request.messages[0].content
    calls.push(task)
    assert.equal(options.maxRetries, 0)
    assert.ok(options.signal)
    if (allFail || (primaryFails && task !== 'fallback')) throw new Error('Synthetic service failure')
    return { choices: [{ message: { content: JSON.stringify({ answer: invalidFormat && task !== 'format' ? 'La formule $x' : lastAnswer || 'Le travail reçu vaut environ 381 J.', sourceQuote: lastQuote }) } }] }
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

allFail = false
invalidFormat = false
lastQuote = 'Compression isotherme.'
lastAnswer = 'La température reste constante.'
const oral = (overrides = {}) => new Request('http://localhost/api/chat', { method: 'POST',
  headers: { Accept: stream.tutorStreamType },
  body: JSON.stringify({ documentId: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', question: 'Explique cette page',
    language: 'fr', page: 2, spoken: true, synthesize: true, ...overrides }) })
const frames = []
const sink = { signal: new AbortController().signal, push: (frame, text) => frames.push([frame, text]) }
documentAllowed = false
assert.equal((await chatExports.POST(oral())).status, 403)
documentAllowed = true
missingSource = true
assert.equal((await chatExports.POST(oral())).status, 409)
missingSource = false
assert.equal(voiceSlots, 0)
assert.equal(calls.length, 0)
const device = await (await chatExports.POST(oral({ synthesize: false }))).json()
assert.equal(device.source.page, 2)
assert.match(lastPrompt, /natural spoken French/)
assert.match(lastPrompt, /selected page 2/)
await chatExports.POST(oral({ spoken: false }))
assert.equal(voiceSlots, 0)
const audio = await chatExports.POST(oral())
assert.match(audio.headers.get('content-type'), /ndjson/)
const reply = await stream.readTutorReply(audio, sink)
assert.deepEqual(frames, [['AQI=',lastAnswer]])
assert.equal(reply.source.page, 2)
assert.equal(reply.voiceRemaining, 2)
assert.equal(reply.pagesUsed, 0)
assert.equal(voiceSlots, 1)
limit = true
const fallback = await (await chatExports.POST(oral())).json()
assert.equal(fallback.fallback, 'limit')
assert.equal(fallback.answer, lastAnswer)
assert.equal(speechCalls, 1)
assert.equal(voiceSlots, 2)
limit = false
failingVoice = true
const outage = await stream.readTutorReply(await chatExports.POST(oral()), sink)
assert.equal(outage.fallback, 'unavailable')
assert.equal(outage.answer, lastAnswer)
lastAnswer = 'Texte long. '.repeat(60)
lastQuote = 'Extrait inventé par erreur.'
const long = await (await chatExports.POST(oral())).json()
assert.equal(long.fallback, 'unavailable')
assert.equal(long.source, null)
assert.equal(voiceSlots, 3)
assert.equal(speechCalls, 2)
const pages = '[[PAGE 1]] ' + 'Un fait. '.repeat(1500) + '[[PAGE 2]] La force est constante. [[PAGE 3]] ' + 'Fin. '.repeat(3000)
assert.match(retrieval.tutorDocumentContext(pages, 'ici', 2, 8000).slice(0, 300), /La force est constante/)
assert.ok(retrieval.tutorDocumentContext(pages, 'ici', 1, 8000).length <= 8000)
assert.match(retrieval.tutorDocumentContext(pages, 'ici', 4), /No usable excerpt/)
console.log('PDF tutor page selection, voice access, shared limits, stream and device fallback passed')
