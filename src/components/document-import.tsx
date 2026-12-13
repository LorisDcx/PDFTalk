'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, Check, FileText, Loader2, UploadCloud } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { FileUpload } from '@/components/file-upload'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/use-toast'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n'
import { clearPendingDocument, hasPendingUpload, loadPendingDocument } from '@/lib/pending-document'
import { DocumentImportError, importStudyDocument, type ImportStage, type UploadReceipt } from '@/lib/document-import'
import { getPlanLimits } from '@/lib/plans'

const copy = {
  fr: { title: 'Importer un cours', description: 'Choisis un PDF pour créer ta fiche de révision.', action: 'Importer un PDF', close: 'Fermer l’import', checking: 'Vérification de ton accès', uploading: 'Transfert du PDF', processing: 'Préparation de ta synthèse', busy: 'Garde cette fenêtre ouverte. Les longs cours peuvent prendre une minute.', saved: 'Ton cours est prêt à réviser.', failed: 'L’import n’a pas abouti', retry: 'Ton fichier reste sélectionné. Tu peux réessayer.', service: 'Le service est temporairement indisponible. Réessaie dans un instant.', quota: 'Ton quota de pages est atteint. Ton fichier n’a pas été analysé.', expired: 'Ton essai ou ton abonnement a expiré.', reconnect: 'Reconnecte-toi pour importer ton cours.', storage: 'Le transfert a échoué. Vérifie ta connexion puis réessaie.', processingError: 'La préparation a échoué. Ton PDF est conservé dans tes documents pour reprendre.', denied: 'Ce PDF ne peut pas être traité avec ton accès actuel. Vérifie les limites de ton forfait.', account: 'Voir mon accès', open: 'Retrouver ce document', missing: 'Le PDF choisi avant ta connexion n’est plus disponible sur cet appareil. Choisis-le à nouveau.', pages: 'pages maximum par PDF', recovered: 'Ton PDF a été retrouvé. Lance sa préparation quand tu es prêt.' },
  en: { title: 'Import a course', description: 'Choose a PDF to create your study notes.', action: 'Import a PDF', close: 'Close import', checking: 'Checking your access', uploading: 'Uploading your PDF', processing: 'Preparing your summary', busy: 'Keep this window open. Long courses may take a minute.', saved: 'Your course is ready to study.', failed: 'Import could not finish', retry: 'Your file is still selected. You can try again.', service: 'The service is temporarily unavailable. Try again shortly.', quota: 'You have reached your page allowance. Your file has not been analysed.', expired: 'Your trial or subscription has expired.', reconnect: 'Sign in again to import your course.', storage: 'The upload failed. Check your connection and try again.', processingError: 'Preparation failed. Your PDF is saved in your documents so you can resume.', denied: 'This PDF cannot be processed with your current access. Check your plan limits.', account: 'View my access', open: 'Open this document', missing: 'The PDF selected before sign-in is no longer available on this device. Please choose it again.', pages: 'pages maximum per PDF', recovered: 'Your PDF has been restored. Start preparation when you are ready.' },
}

const ImportContext = createContext<{ openImport: (file?: File) => void; isImportOpen: boolean } | null>(null)
export function useDocumentImport() { return useContext(ImportContext) }

export function ImportDocumentButton({ children, className, variant = 'default', compact = false }: { children?: ReactNode; className?: string; variant?: 'default' | 'outline' | 'ghost'; compact?: boolean }) {
  const context = useDocumentImport()
  const { language } = useLanguage()
  const label = copy[language === 'fr' ? 'fr' : 'en'].action
  if (!context) return <DocumentImportProvider><ImportDocumentButton variant={variant} className={className} compact={compact}>{children}</ImportDocumentButton></DocumentImportProvider>
  return <Button type="button" variant={variant} className={`min-h-11 ${className || ''}`} onClick={() => context.openImport()}><UploadCloud className={`size-4 shrink-0 ${compact ? 'sm:me-2' : 'me-2'}`} aria-hidden="true" /><span className={compact ? 'sr-only sm:not-sr-only' : undefined}>{children || label}</span></Button>
}

export function DocumentImportProvider({ children }: { children: ReactNode }) {
  const { user, profile, refreshProfile } = useAuth()
  const { language, t } = useLanguage()
  const c = copy[language === 'fr' ? 'fr' : 'en']
  const router = useRouter()
  const { toast } = useToast()
  const [supabase] = useState(() => createClient())
  const [open, setOpen] = useState(false)
  const [initialFile, setInitialFile] = useState<File>()
  const [stage, setStage] = useState<ImportStage | null>(null)
  const [failure, setFailure] = useState<DocumentImportError | null>(null)
  const [recovered, setRecovered] = useState(false)
  const receipt = useRef<UploadReceipt>({})
  const recovering = useRef(false)
  const busy = useRef(false)
  const owner = useRef<string | undefined>(undefined)
  const openImport = useCallback((file?: File) => {
    if (busy.current) { setOpen(true); return }
    if (file) setInitialFile(file)
    setFailure(null); setRecovered(false); setOpen(true)
  }, [])

  useEffect(() => {
    if (owner.current !== user?.id) {
      owner.current = user?.id
      receipt.current = {}
      recovering.current = false
      queueMicrotask(() => { if (owner.current !== user?.id) return; if (!user) setOpen(false); setInitialFile(undefined); setFailure(null); setRecovered(false) })
    }
    if (!user || recovering.current) return
    if (window.location.hash === '#upload-panel' || new URLSearchParams(window.location.search).get('import') === '1') {
      queueMicrotask(() => { if (owner.current === user.id) openImport() })
    }
    if (!hasPendingUpload(user.id)) return
    recovering.current = true
    loadPendingDocument().then(file => {
      if (owner.current !== user.id) return
      openImport(file)
      setRecovered(!!file)
      if (!file) setFailure(new DocumentImportError('pending_missing'))
      try { sessionStorage.removeItem('processPendingDocument') } catch { /* Optional storage */ }
    }).catch(() => {
      if (owner.current !== user.id) return
      openImport()
      setFailure(new DocumentImportError('pending_missing'))
    })
  }, [user, openImport])

  const upload = async (file: File) => {
    if (!user || busy.current) return false
    busy.current = true; setFailure(null)
    try {
      const id = await importStudyDocument(file, { userId: user.id, language, receipt: receipt.current, storage: supabase.storage.from('documents'), onStage: setStage })
      if (owner.current !== user.id) return false
      try { await clearPendingDocument(); sessionStorage.removeItem('pendingDocument'); sessionStorage.removeItem('processPendingDocument') } catch { /* Import already succeeded. */ }
      try { await refreshProfile() } catch { /* Do not turn a completed import into a failure. */ }
      toast({ title: t('documentUploaded'), description: c.saved })
      setOpen(false)
      setInitialFile(undefined)
      const marker = `cramdesk-guide-first-import:${user.id}`
      let fromGuide = user.user_metadata.signup_source === 'quizlet-guide'
      try {
        if (fromGuide && !localStorage.getItem(marker)) localStorage.setItem(marker, '1')
        else fromGuide = false
      } catch { /* Optional navigation preference */ }
      router.push(`/documents/${id}${fromGuide ? '?view=cards' : ''}`)
      return true
    } catch (error) {
      if (owner.current !== user.id) return false
      // After a receipt the server owns the retry. Don't offer a second upload on the next visit.
      if (error instanceof DocumentImportError && error.documentId) {
        if (recovered && hasPendingUpload(user.id)) {
          try { await clearPendingDocument(); sessionStorage.removeItem('pendingDocument'); sessionStorage.removeItem('processPendingDocument') } catch {}
        }
        if (owner.current !== user.id) return false
        setRecovered(false)
        setInitialFile(undefined)
        receipt.current = {}
      }
      setFailure(error instanceof DocumentImportError ? error : new DocumentImportError('service_unavailable'))
      return false
    } finally { busy.current = false; setStage(null) }
  }
  const quota = failure && ['insufficient_pages', 'daily_limit_reached', 'monthly_limit_reached', 'quota_exceeded'].includes(failure.code)
  const expired = failure?.code === 'subscription_expired'
  const quotaMessage = failure && typeof failure.pagesRequired === 'number' && typeof failure.pagesRemaining === 'number' && failure.pagesRemaining > 0
    ? language === 'fr'
      ? `Ce PDF demande ${failure.pagesRequired} pages de quota. Il t’en reste ${failure.pagesRemaining}.`
      : `This PDF needs ${failure.pagesRequired} quota pages. You have ${failure.pagesRemaining} left.`
    : c.quota
  const pageLimit = getPlanLimits(profile?.current_plan ?? null).maxPagesPerDocument
  const message = failure ? ({ document_too_long: language === 'fr' ? `Ton forfait accepte jusqu’à ${pageLimit} pages par PDF. Choisis une partie du cours.` : `Your plan supports PDFs up to ${pageLimit} pages. Choose a section of the course.`, processing_conflict: language === 'fr' ? 'Ce PDF est déjà en préparation. Suis son avancement dans tes documents.' : 'This PDF is already being prepared. Check progress in Documents.', pdf_invalid: t('pdfInvalid'), pdf_password_protected: t('pdfPasswordProtected'), pdf_too_complex: t('pdfTooComplex'), no_text_extracted: t('pdfNoText'), file_too_large: t('fileTooLarge').replace('{size}', '20 MB'), unauthorized: c.reconnect, profile_not_found: c.reconnect, pending_missing: c.missing, storage_unavailable: c.storage, access_denied: c.denied } as Record<string, string>)[failure.code] || (quota ? quotaMessage : expired ? c.expired : failure.documentId ? c.processingError : c.service) : null

  return <ImportContext.Provider value={{ openImport, isImportOpen: open }}>{children}
    <Dialog open={open} onOpenChange={value => { if (!busy.current) setOpen(value) }}>
      <DialogContent closeLabel={c.close} aria-busy={!!stage} className={`max-h-[90dvh] w-[calc(100%-32px)] max-w-xl overflow-y-auto rounded-[var(--cd-radius-panel)] border-[var(--cd-line)] bg-[var(--cd-paper)] p-5 text-[var(--cd-ink)] sm:p-8 ${stage ? '[&>button:last-child]:hidden' : ''}`}>
        <DialogHeader className="pe-7 text-start"><DialogTitle className="font-editorial text-3xl">{c.title}</DialogTitle><DialogDescription className="mt-2 text-base leading-7 text-[var(--cd-muted)]">{c.description}</DialogDescription></DialogHeader>
        {recovered && !stage && <p role="status" className="text-base text-[var(--cd-muted)]">{c.recovered}</p>}
        {failure && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-base text-red-900"><p className="flex items-center gap-2 font-semibold"><AlertCircle className="size-5 shrink-0" aria-hidden="true" />{c.failed}</p><p className="mt-2 leading-7">{message}</p>{initialFile && !quota && !expired && !failure.documentId && <p className="mt-1 leading-7">{c.retry}</p>}{failure.documentId && <Link href={`/documents/${failure.documentId}`} onClick={() => setOpen(false)} className="mt-2 inline-flex min-h-11 items-center font-semibold underline">{c.open}</Link>}{(quota || expired || failure.code === 'access_denied') && <Link href="/billing" onClick={() => setOpen(false)} className="mt-2 inline-flex min-h-11 items-center font-semibold underline">{c.account}</Link>}</div>}
        {failure?.documentId ? <button type="button" className="cd-link min-h-11" onClick={() => { setInitialFile(undefined); setFailure(null); setRecovered(false); receipt.current = {} }}>{language === 'fr' ? 'Choisir un autre PDF' : 'Choose another PDF'}</button> : !user ? <Button asChild className="min-h-11"><Link href="/login">{c.reconnect}</Link></Button> : <FileUpload key={initialFile ? `${initialFile.name}-${initialFile.lastModified}` : 'new'} initialFile={initialFile} onFileChange={file => { if (receipt.current.file !== file) receipt.current = {}; setInitialFile(file); setFailure(null); setRecovered(false) }} onUpload={upload} busyLabel={stage ? c[stage] : undefined} />}
        {stage && <div role="status" aria-live="polite"><ol className="space-y-3">{(['checking', 'uploading', 'processing'] as const).map((step, index) => { const current = ['checking', 'uploading', 'processing'].indexOf(stage); return <li key={step} className={`flex items-center gap-3 text-base ${index > current ? 'text-[var(--cd-muted)]' : 'font-semibold text-[var(--cd-ink)]'}`}>{index < current ? <Check className="size-5 text-green-700" aria-hidden="true" /> : index === current ? <Loader2 className="size-5 animate-spin text-[var(--cd-brand)]" aria-hidden="true" /> : <FileText className="size-5" aria-hidden="true" />}{c[step]}</li> })}</ol><p className="mt-4 text-sm leading-6 text-[var(--cd-muted)]">{c.busy}</p></div>}
        {profile && <p className="text-sm text-[var(--cd-muted)]">PDF · 20 {language === 'fr' ? 'Mo' : 'MB'} · {getPlanLimits(profile.current_plan).maxPagesPerDocument} {c.pages}</p>}
      </DialogContent>
    </Dialog>
  </ImportContext.Provider>
}
