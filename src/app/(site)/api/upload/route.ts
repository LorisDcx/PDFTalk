import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { extractTextFromPDF, prepareDocumentText, PDFExtractionError } from '@/lib/pdf'
import { generateStudySheet } from '@/lib/openai'
import { getPlanLimits } from '@/lib/plans'
import { isTrialExpired } from '@/lib/utils'
import { checkUserUsage, deductPages } from '@/lib/usage'
import { usageFailureResponse } from '@/lib/usage-response'
import { resolveStudyLanguage } from '@/lib/study-language'

export const maxDuration = 60

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient()

    // Get current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get user profile
    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 })
    }

    // Check access (trial or active subscription)
    const hasAccess = profile.subscription_status === 'active' || 
      (profile.subscription_status === 'trialing' && profile.trial_end_at && !isTrialExpired(profile.trial_end_at))

    if (!hasAccess) {
      return NextResponse.json({ error: 'Subscription required' }, { status: 403 })
    }

    // Check quota
    const planLimits = getPlanLimits(profile.current_plan)
    // Get uploaded file
    const formData = await request.formData()
    const file = formData.get('file') as File
    const language = resolveStudyLanguage(formData.get('language'))

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (file.type !== 'application/pdf') {
      return NextResponse.json({ error: 'Only PDF files are accepted' }, { status: 400 })
    }

    // Max file size: 20MB
    const maxSize = 20 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json({ error: 'File too large (max 20MB)' }, { status: 400 })
    }

    // Convert file to buffer and extract text
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    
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

    // Check if we got any usable text
    if (!pdfData.text || pdfData.text.trim().length === 0) {
      return NextResponse.json({ 
        error: 'No text could be extracted from this PDF. It may be a scanned document, contain only images, or be in an unsupported format. Please try a different file or a PDF with selectable text.',
        code: 'no_text_extracted'
      }, { status: 400 })
    }

    // Check page limit per document
    if (pdfData.numPages > planLimits.maxPagesPerDocument) {
      return NextResponse.json({ 
        error: `Document exceeds page limit (max ${planLimits.maxPagesPerDocument} pages for your plan)` 
      }, { status: 400 })
    }

    const usage = await checkUserUsage(supabase, user.id, pdfData.numPages)
    if (!usage.allowed) {
      return usageFailureResponse(usage)
    }

    // Warn about scanned documents but still proceed if some text was extracted
    const prepared = prepareDocumentText(pdfData)
    const pdfWarning = pdfData.warning || (prepared.sampled ? 'The document is long. The initial summary uses excerpts from every page; ask focused questions and verify the source.' : undefined)

    // Sanitize filename for storage (Supabase is very strict on patterns)
    const sanitizeFileName = (name: string): string => {
      // Get extension
      const ext = name.split('.').pop()?.toLowerCase() || 'pdf'
      const baseName = name.replace(/\.[^/.]+$/, '') // Remove extension
      
      const sanitized = baseName
        .normalize('NFD') // Decompose accents
        .replace(/[\u0300-\u036f]/g, '') // Remove accent marks
        .replace(/[^a-zA-Z0-9]/g, '_') // Only keep alphanumeric, replace rest with _
        .replace(/_+/g, '_') // Collapse multiple underscores
        .replace(/^_|_$/g, '') // Trim underscores
        .substring(0, 50) // Limit length
      
      return `${sanitized || 'document'}.${ext}`
    }
    
    // Upload file to storage
    const sanitizedName = sanitizeFileName(file.name)
    const fileName = `${user.id}/${Date.now()}-${sanitizedName}`
    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(fileName, buffer, {
        contentType: 'application/pdf',
      })

    if (uploadError) {
      console.error('Storage upload error:', uploadError)
      return NextResponse.json(
        { error: uploadError.message || 'Failed to upload file' },
        { status: (uploadError as any).statusCode || 500 }
      )
    }

    // Create document record
    const { data: document, error: docError } = await supabase
      .from('documents')
      .insert({
        user_id: user.id,
        file_name: file.name,
        file_path: fileName,
        file_size: file.size,
        pages_count: pdfData.numPages,
        status: 'processing',
      } as any)
      .select()
      .single()

    if (docError || !document) {
      console.error('Document creation error:', docError)
      await supabase.storage.from('documents').remove([fileName])
      return NextResponse.json({ error: 'Failed to create document record' }, { status: 500 })
    }

    // Track analytics
    await supabase.from('analytics_events').insert({
      user_id: user.id,
      event_type: 'document_uploaded',
      event_data: { 
        document_id: document.id,
        pages: pdfData.numPages,
        file_size: file.size 
      },
    } as any)

    let failureCode = 'ai_unavailable'
    // Process document with AI (async - but we'll wait for it)
    try {
      const sourceText = prepared.text
      
      // Generate digest and easy reading in parallel
      const { digest, easyReading, tokensUsed } = await generateStudySheet(sourceText, language)

      failureCode = 'save_failed'
      const { error: summaryError } = await supabase.from('summaries').insert({
        document_id: document.id,
        summary: digest.summary,
        key_clauses: digest.keyClauses,
        risks: digest.risks,
        questions: digest.questions,
        actions: digest.actions,
        easy_reading: easyReading,
        source_text: sourceText,
        tokens_used: tokensUsed,
      } as any)
      if (summaryError) throw summaryError

      failureCode = 'usage_charge_failed'
      const charge = await deductPages(supabase, user.id, pdfData.numPages, true)
      if (!charge.success) {
        failureCode = charge.code || failureCode
        throw new Error(charge.error)
      }

      // Update document status and type
      await supabase
        .from('documents')
        .update({ 
          status: 'completed',
          document_type: digest.documentType,
        } as any)
        .eq('id', document.id)

      // Update usage
    } catch (aiError) {
      const cause = aiError as { code?: string; status?: number }
      console.error('Document analysis failed', { stage: failureCode, code: cause?.code, status: cause?.status })
      
      // Mark document as failed
      await supabase
        .from('documents')
        .update({ status: 'failed' } as any)
        .eq('id', document.id)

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
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
