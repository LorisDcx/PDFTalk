import assert from 'node:assert/strict'
import { learningProfileSchema, buildLearningPrompt } from '../src/lib/learning.ts'
import { teachingAnchor, frenchMathCourse } from '../src/lib/lesson-focus.ts'
import { wholeCourseContext, verifySourceQuote } from '../src/lib/document-retrieval.ts'
import { generateStudySet, parseGeneratedCards, parseGeneratedQuiz } from '../src/lib/study-generation.ts'
import { usableQuizCards } from '../src/lib/study-quiz.ts'
import { quizDraftKey, resumeQuiz } from '../src/lib/quiz-resume.ts'
import { signupEvent } from '../src/lib/signup-attribution.ts'
import { importStudyDocument } from '../src/lib/document-import.ts'

import { documentTitle, stepTitle } from '../src/lib/learning-presentation.ts'
import { courseHref, courseKey } from '../src/lib/learning-history.ts'

const pdfId = '55555555-5555-4555-8555-555555555555'
const sessionId = '66666666-6666-4666-8666-666666666666'
assert.equal(documentTitle('chap2022_01_Generalites_Fonctions_WEB.PDF'), 'chap2022 01 Generalites Fonctions WEB')
assert.equal(documentTitle('Analyse 2.1.pdf'), 'Analyse 2.1')
assert.equal(stepTitle('1. La structure de l’atome'), 'La structure de l’atome')
assert.equal(stepTitle('2,5 et les décimaux'), '2,5 et les décimaux')
assert.equal(courseHref({ key: courseKey('me', null, 'fr'), documentId: null }), '/apprendre?resume=original')
assert.equal(courseHref({ key: courseKey('me', pdfId, 'fr') + ':' + sessionId, documentId: pdfId }), '/apprendre?resume=' + sessionId + '&document=' + pdfId)

const profile = learningProfileSchema.parse({ level: 'beginner', curriculum: frenchMathCourse, topic: 'Les fonctions affines', goal: 'Lire une pente', knowledge: '', purpose: 'practice' })
assert.match(teachingAnchor(profile), /slope/)
assert.equal(teachingAnchor({ ...profile, curriculum: 'Québec, secondaire' }), undefined)
assert.equal(teachingAnchor({ ...profile, topic: 'Littérature' }), undefined)
assert.equal(teachingAnchor({ ...profile, curriculum: 'France, seconde professionnelle' }), undefined)
const prompt = (purpose, pdf) => buildLearningPrompt({ action: 'plan', profile: { ...profile, purpose } }, 'French', pdf)
assert.match(prompt('practice'), /independent exercises/)
assert.match(prompt('review'), /active recall/)
assert.match(prompt('understand'), /intuition/)
assert.doesNotMatch(prompt('practice', 'Chapter one'), /French seconde GT/)
const sample = '[[PAGE 1]] Alpha\n[[PAGE 2]] Beta\n[[PAGE 3]] Gamma'
assert.equal(wholeCourseContext(sample, [1,2,3].map(endPage => ({ endPage })), 1).trim(), '[[PAGE 2]] Beta')

const sourceQuote = 'A constant function has zero slope.'
const source = '[[PAGE 2]] ' + (sourceQuote + ' ').repeat(50) + '[[PAGE 4]] ' + ('The slope is the rate of change. ').repeat(50)
assert.equal(verifySourceQuote(source + '\n[[PAGE 7]] ' + sourceQuote, sourceQuote, 7).page, 7)
const card = { question: 'What slope does a constant function have?', answer: '0', sourceQuote }
assert.equal(parseGeneratedCards(JSON.stringify({ flashcards: [card, { ...card, question: card.question.slice(0,-1) }] })).length, 1)
assert.equal(parseGeneratedQuiz(JSON.stringify({ questions: [{ ...card, correctAnswer:'0', options:['0','0.0','1','2'] }] })).length, 0)
assert.equal(usableQuizCards([card, { ...card, answer: '2' }]).length, 0)
const calls = []
const set = await generateStudySet(source, 2, 1, async (excerpt, size, avoid) => {
  calls.push({ excerpt, size, avoid })
  if (avoid.length) return [{ ...card, question:'What does slope express?', sourceQuote:'The slope is the rate of change.' }]
  return [card, { ...card, question:'What is fiction?', sourceQuote:'A sentence the model invented.' }]
}, new AbortController().signal)
assert.equal(calls.length, 3)
assert.notEqual(calls[0].excerpt, calls[1].excerpt)
assert.equal(set.length, 2)
assert.equal(set[1].question, 'What does slope express?')
assert.equal((await generateStudySet(source, 1, 1, async () => [{ ...card, sourceQuote: '' }], new AbortController().signal)).length, 0)

const q = { id:'1', cardId:'a', question:'Value?', options:['1','2','3','4'], correctAnswer:'2' }
const record = JSON.stringify({ questions:[q], currentIndex:0, selectedAnswer:'1', isAnswered:true, wrongQuestions:['1'], updated:10, elapsed:80 })
assert.deepEqual(resumeQuiz(record, new Set(['a'])).score, { correct:0, wrong:1 })
assert.equal(resumeQuiz(record, new Set(['b'])), null)
assert.equal(resumeQuiz('{', new Set()), null)
assert.notEqual(quizDraftKey('a','d','fr'), quizDraftKey('b','d','fr'))
assert.notEqual(quizDraftKey('a','d','fr'), quizDraftKey('a','d','en'))
const metadata = { signup_tracking: 2, signup_source:'quizlet-guide', signup_placement:'demo', signup_with_pdf:true }
assert.equal(signupEvent('a',{}),null)
assert.equal(signupEvent('a',metadata).id,signupEvent('a',metadata).id)
assert.deepEqual(signupEvent('a',metadata).event_data,{source:'quizlet-guide',placement:'demo',with_pdf:true})
assert.deepEqual(signupEvent('a',{ ...metadata,signup_source:'untrusted' }).event_data,{source:'web',with_pdf:true})

let uploads = 0
const paths = []
const file = new File(['mock'], 'lesson.pdf')
const options = { userId:'owner',language:'en',receipt:{},onStage(){},
  storage:{ upload: async () => { uploads++;return {error:null} },remove:async()=>assert.fail() },
  fetcher:async(url, init) => {
    if(url.endsWith('usage-readiness'))return Response.json({ready:true})
    paths.push(JSON.parse(init.body).filePath)
    if(paths.length === 1)throw new TypeError('Connection interrupted')
    return Response.json({documentId:'11111111-1111-4111-8111-111111111111'})
  },
}
await assert.rejects(importStudyDocument(file,options))
await importStudyDocument(file,options)
assert.equal(uploads,1)
assert.equal(paths[0],paths[1])
assert.equal(options.receipt.path,undefined)
console.log('Study guidance, PDF boundaries, citations, repairs, quiz restore, attribution and safe retry passed')
