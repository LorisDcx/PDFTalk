import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { extractTextFromPDF, prepareDocumentText, PDFExtractionError } from '@/lib/pdf'
import { generateStudySheet } from '@/lib/openai'
import { getPlanLimits } from '@/lib/plans'
import { isTrialExpired } from '@/lib/utils'
import { checkUserUsage } from '@/lib/usage'
import { createAdminClient } from '@/lib/supabase/admin'
import { usageFailureResponse } from '@/lib/usage-response'
import { resolveStudyLanguage } from '@/lib/study-language'

export const maxDuration = 60

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()

    // Auth
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Body
    const { filePath, fileName, language: requestedLanguage, documentId: retryDocumentId } = await request.json()
    const language = resolveStudyLanguage(requestedLanguage)
    if (typeof filePath !== 'string' || !filePath || filePath.length > 300 ||
      typeof fileName !== 'string' || !fileName.trim() || fileName.length > 255 ||
      (retryDocumentId !== undefined && (typeof retryDocumentId !== 'string' || !/^[0-9a-f-]{36}$/i.test(retryDocumentId)))) {
      return NextResponse.json({ error: 'Missing filePath or fileName' }, { status: 400 })
    }

    // Optional safety: enforce user folder prefix
    if (!filePath.startsWith(`${user.id}/`)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // A repeat after a lost response must resolve to the original upload.
    const uploadId = filePath.slice(user.id.length + 1).match(/^([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})-/i)?.[1]
    const id = retryDocumentId || uploadId
    let previousStart: string | null = null
    if (id) {
      const { data: existing, error } = await supabase.from('documents')
        .select('id, file_path, status, processing_started_at').eq('id', id).eq('user_id', user.id).maybeSingle()
      if (error) return NextResponse.json({ code: 'service_unavailable' }, { status: 503 })
      if ((retryDocumentId && !existing) || (existing && existing.file_path !== filePath)) {
        return NextResponse.json({ code: 'document_unavailable' }, { status: 409 })
      }
      if (existing?.status === 'completed') return NextResponse.json({ documentId: id, success: true })
      if (existing?.status === 'processing' && retryDocumentId && existing.processing_started_at &&
          Date.parse(existing.processing_started_at) < Date.now() - 120000) previousStart = existing.processing_started_at
      if (existing && (!retryDocumentId || (existing.status !== 'failed' && !previousStart))) {
        return NextResponse.json({ documentId: id, code: existing.status === 'processing' ? 'processing_conflict' : 'processing_failed' }, { status: 409 })
      }
    }

    // Profile
    const { data: profile, error: profileError } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()

    if (profileError) return NextResponse.json({ code: 'service_unavailable' }, { status: 503 })
    if (!profile) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 })
    }

    // Access checks
    const hasAccess = profile.subscription_status === 'active' ||
      (profile.subscription_status === 'trialing' && profile.trial_end_at && !isTrialExpired(profile.trial_end_at))
    if (!hasAccess) {
      return NextResponse.json({ code: 'subscription_expired', error: 'Subscription required' }, { status: 403 })
    }

    const planLimits = getPlanLimits(profile.current_plan)
    // Download file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('documents')
      .download(filePath)

    if (downloadError || !fileData) {
      return NextResponse.json(
        { error: downloadError?.message || 'Failed to download file' },
        { status: (downloadError as any)?.statusCode || 500 }
      )
    }

    const arrayBuffer = await fileData.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Optional size check (align with client 20MB)
    const maxSize = 20 * 1024 * 1024
    if (buffer.byteLength > maxSize) {
      return NextResponse.json({ error: 'File too large (max 20MB)' }, { status: 400 })
    }

    // Extract text
    let pdfData
    try {
      pdfData = await extractTextFromPDF(buffer)
    } catch (pdfError) {
      console.error('PDF extraction error:', pdfError)
      const code = pdfError instanceof PDFExtractionError ? pdfError.code : 'pdf_processing_unavailable'
      return NextResponse.json({
        error: pdfError instanceof Error ? pdfError.message : 'PDF processing is temporarily unavailable.',
        code,
      }, { status: code === 'pdf_processing_unavailable' ? 503 : 400 })
    }

    if (!pdfData.text || pdfData.text.trim().length === 0) {
      return NextResponse.json({
        error: 'No text could be extracted from this PDF. It may be a scanned document, contain only images, or be in an unsupported format.',
        code: 'no_text_extracted'
      }, { status: 400 })
    }

    if (pdfData.numPages > planLimits.maxPagesPerDocument) {
      return NextResponse.json({
        code: 'document_too_long', error: `Document exceeds page limit (max ${planLimits.maxPagesPerDocument} pages for your plan)`
      }, { status: 400 })
    }

    const usage = await checkUserUsage(supabase, user.id, pdfData.numPages)
    if (!usage.allowed) {
      return usageFailureResponse(usage)
    }

    const prepared = prepareDocumentText(pdfData)
    const pdfWarning = pdfData.warning || (prepared.sampled ? 'The document is long. The initial summary uses excerpts from every page; ask focused questions and verify the source.' : undefined)

    const started = new Date().toISOString()
    const admin = createAdminClient()
    const fields = { status: 'processing', pages_count: pdfData.numPages, processing_started_at: started }
    const claim = retryDocumentId
      ? admin.from('documents').update(fields).eq('id', retryDocumentId).eq('user_id', user.id).eq('file_path', filePath)
      : null
    const record = claim
      ? await (previousStart ? claim.eq('status', 'processing').eq('processing_started_at', previousStart)
        : claim.eq('status', 'failed')).select('id').maybeSingle()
      : await admin.from('documents').insert({
          ...fields, ...(uploadId ? { id: uploadId } : {}), user_id: user.id,
          file_name: fileName, file_path: filePath, file_size: buffer.byteLength,
        }).select('id').single()
    const { data: document, error: docError } = record
    if (docError?.code === '23505' || (!docError && !document)) {
      return NextResponse.json({ code: 'processing_conflict', documentId: id }, { status: 409 })
    }
    if (docError || !document) return NextResponse.json({ code: 'service_unavailable' }, { status: 503 })

    let failureCode = 'ai_unavailable'
    try {
      const sourceText = prepared.text
      const { digest, easyReading, tokensUsed } = await generateStudySheet(sourceText, language)
      failureCode = 'save_failed'
      const { data: result, error } = await admin.rpc('finish_study_import', {
        p_user: user.id, p_document: document.id, p_started: started,
        p_sheet: { ...digest, easyReading, sourceText, tokensUsed },
      })
      if (error) throw error
      if (result !== 'completed') {
        failureCode = result || failureCode
        throw new Error(failureCode)
      }
    } catch (aiError) {
      const cause = aiError as { code?: string; status?: number }
      console.error('Document analysis failed', { stage: failureCode, code: cause?.code, status: cause?.status })

      await admin.from('documents').update({ status: 'failed', processing_started_at: null })
        .eq('id', document.id).eq('user_id', user.id).eq('status', 'processing').eq('processing_started_at', started)

      return NextResponse.json({
        error: 'Document analysis failed',
        code: failureCode,
        documentId: document.id
      }, { status: failureCode === 'quota_exceeded' ? 403 : 503 })
    }

    return NextResponse.json({
      success: true,
      documentId: document.id,
      warning: pdfWarning,
      sampled: prepared.sampled,
    })
  } catch (error) {
    console.error('Process document error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
