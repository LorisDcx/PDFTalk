export type ImportStage = 'checking' | 'uploading' | 'processing'
export class DocumentImportError extends Error {
  code: string
  documentId?: string
  pagesRequired?: number
  pagesRemaining?: number

  constructor(code: string, documentId?: string, usage?: { pagesRequired?: number; pagesRemaining?: number }) {
    super(code)
    this.code = code
    this.documentId = documentId
    this.pagesRequired = usage?.pagesRequired
    this.pagesRemaining = usage?.pagesRemaining
  }
}

type Storage = {
  upload: (path: string, file: File, options: { contentType: string }) => Promise<{ error: unknown }>
  remove: (paths: string[]) => Promise<{ error: unknown }>
}

/** One import pipeline for every entry point. A failed import keeps the selected file. */
export async function importStudyDocument(file: File, options: {
  userId: string; language: string; storage: Storage; onStage: (stage: ImportStage) => void
  fetcher?: typeof fetch
}) {
  const { storage, onStage, userId, language, fetcher = fetch } = options
  if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) throw new DocumentImportError('pdf_invalid')
  if (file.size > 20 * 1024 * 1024) throw new DocumentImportError('file_too_large')
  if (file.size === 0) throw new DocumentImportError('pdf_invalid')
  onStage('checking')
  const readiness = await fetcher('/api/usage-readiness', { cache: 'no-store' })
  if (!readiness.ok) {
    const body = await readiness.json().catch(() => ({}))
    throw new DocumentImportError(body.code || (readiness.status === 401 ? 'unauthorized' : 'service_unavailable'), undefined, body)
  }
  const name = file.name.replace(/\.pdf$/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').slice(0, 50) || 'document'
  const filePath = `${userId}/${crypto.randomUUID()}-${name}.pdf`
  onStage('uploading')
  const { error } = await storage.upload(filePath, file, { contentType: 'application/pdf' })
  if (error) throw new DocumentImportError('storage_unavailable')
  onStage('processing')
  // A network failure here is ambiguous: the server may have created the document.
  // Only remove storage after an explicit rejection without a document record.
  const response = await fetcher('/api/process-document', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filePath, fileName: file.name, fileSize: file.size, language }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (!result.documentId && response.status >= 400 && response.status < 500 && response.status !== 408) {
      try { await storage.remove([filePath]) } catch { /* Cleanup must not hide the original error. */ }
    }
    throw new DocumentImportError(result.code || (response.status === 403 ? 'access_denied' : 'processing_failed'), result.documentId, result)
  }
  if (typeof result.documentId !== 'string' || !/^[0-9a-f-]{36}$/i.test(result.documentId)) throw new DocumentImportError('processing_failed')
  return result.documentId as string
}
