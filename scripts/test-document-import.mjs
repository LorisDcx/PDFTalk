import assert from 'node:assert/strict'
import { importStudyDocument, DocumentImportError } from '../src/lib/document-import.ts'

const id = '11111111-1111-4111-8111-111111111111'
const file = new File(['%PDF-1.4 synthetic fixture'], 'Mécanique du solide.pdf', { type: 'application/pdf' })
function setup({ ready = 200, processStatus = 200, code, documentId = id, networkFailure = false, storageFailure = false } = {}) {
  const stages = [], uploads = [], removals = [], requests = []
  const options = { userId: 'user', language: 'fr', onStage: stage => stages.push(stage), storage: {
    upload: async (...args) => { uploads.push(args); return { error: storageFailure ? {} : null } },
    remove: async paths => { removals.push(paths); return { error: null } },
  }, fetcher: async (url, init) => {
    requests.push({ url, init })
    if (url.endsWith('usage-readiness')) return Response.json({ code }, { status: ready })
    if (networkFailure) throw new TypeError('Network interrupted')
    return Response.json({ code, documentId }, { status: processStatus })
  } }
  return { options, stages, uploads, removals, requests }
}
let f = setup()
assert.equal(await importStudyDocument(file, f.options), id)
assert.deepEqual(f.stages, ['checking', 'uploading', 'processing'])
assert.match(f.uploads[0][0], /^user\/[0-9a-f-]{36}-Mecanique_du_solide\.pdf$/)
assert.equal(JSON.parse(f.requests[1].init.body).fileName, file.name)
assert.equal(f.removals.length, 0)
for (const code of ['daily_limit_reached', 'subscription_expired', 'database_schema_missing']) {
  f = setup({ ready: code === 'database_schema_missing' ? 503 : 403, code })
  await assert.rejects(() => importStudyDocument(file, f.options), error => error instanceof DocumentImportError && error.code === code)
  assert.equal(f.uploads.length, 0, 'Preflight must block transfer')
}
f = setup()
f.options.fetcher = async url => url.endsWith('usage-readiness') ? Response.json({}) :
  Response.json({ code: 'insufficient_pages', pagesRequired: 12, pagesRemaining: 3 }, { status: 403 })
await assert.rejects(() => importStudyDocument(file, f.options), error =>
  error.code === 'insufficient_pages' && error.pagesRequired === 12 && error.pagesRemaining === 3)
assert.equal(f.removals.length, 1)
f = setup({ processStatus: 400, code: 'pdf_password_protected', documentId: undefined })
// Explicitly override the default successful ID for a rejection without a record.
f.options.fetcher = async url => url.endsWith('usage-readiness') ? Response.json({}) : Response.json({ code: 'pdf_password_protected' }, { status: 400 })
await assert.rejects(() => importStudyDocument(file, f.options), error => error.code === 'pdf_password_protected')
assert.equal(f.removals.length, 1)
f = setup({ processStatus: 500, documentId: id })
await assert.rejects(() => importStudyDocument(file, f.options), error => error.documentId === id)
assert.equal(f.removals.length, 0, 'Keep document storage for retry')
f = setup()
f.options.fetcher = async url => url.endsWith('usage-readiness') ? Response.json({}) : new Response('Gateway unavailable', { status: 502 })
await assert.rejects(() => importStudyDocument(file, f.options))
assert.equal(f.removals.length, 0, 'Do not remove a possibly created document after a gateway failure')
f = setup({ networkFailure: true })
await assert.rejects(() => importStudyDocument(file, f.options))
assert.equal(f.removals.length, 0, 'Do not remove storage when server state is unknown')
f = setup({ storageFailure: true })
await assert.rejects(() => importStudyDocument(file, f.options), error => error.code === 'storage_unavailable')
assert.deepEqual(f.stages, ['checking', 'uploading'])
f = setup()
await assert.rejects(() => importStudyDocument(new File(['hello'], 'course.txt'), f.options), error => error.code === 'pdf_invalid')
assert.equal(f.requests.length, 0)
console.log('Document import checks passed')
