'use client'

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, ExternalLink, Eye, FileText, GripVertical, Loader2, X } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import type { Document } from '@/types/database'

const pdfLabels = {
  fr: { study: 'Espace de travail', pdf: 'Document PDF', close: 'Fermer le PDF', previous: 'Page précédente', next: 'Page suivante', page: 'Page', of: 'sur', open: 'Ouvrir dans un onglet', resize: 'Redimensionner le panneau PDF', unavailable: 'Impossible de charger ce PDF. Réessaie sans perdre ton travail.', retry: 'Réessayer', views: 'Choisir une vue' },
  en: { study: 'Workspace', pdf: 'PDF document', close: 'Close PDF', previous: 'Previous page', next: 'Next page', page: 'Page', of: 'of', open: 'Open in a new tab', resize: 'Resize PDF panel', unavailable: 'Could not load this PDF. Try again without losing your work.', retry: 'Try again', views: 'Choose a view' },
  es: { study: 'Espacio de trabajo', pdf: 'Documento PDF', close: 'Cerrar PDF', previous: 'Página anterior', next: 'Página siguiente', page: 'Página', of: 'de', open: 'Abrir en otra pestaña', resize: 'Cambiar tamaño del panel PDF', unavailable: 'No se pudo cargar el PDF. Vuelve a intentarlo sin perder tu trabajo.', retry: 'Reintentar', views: 'Elegir una vista' },
  de: { study: 'Arbeitsbereich', pdf: 'PDF-Dokument', close: 'PDF schließen', previous: 'Vorherige Seite', next: 'Nächste Seite', page: 'Seite', of: 'von', open: 'In neuem Tab öffnen', resize: 'PDF-Bereich vergrößern', unavailable: 'Das PDF konnte nicht geladen werden. Versuche es erneut, ohne deine Arbeit zu verlieren.', retry: 'Erneut versuchen', views: 'Ansicht auswählen' },
  it: { study: 'Area di lavoro', pdf: 'Documento PDF', close: 'Chiudi PDF', previous: 'Pagina precedente', next: 'Pagina successiva', page: 'Pagina', of: 'di', open: 'Apri in una nuova scheda', resize: 'Ridimensiona il pannello PDF', unavailable: 'Impossibile caricare il PDF. Riprova senza perdere il tuo lavoro.', retry: 'Riprova', views: 'Scegli una vista' },
  pt: { study: 'Área de trabalho', pdf: 'Documento PDF', close: 'Fechar PDF', previous: 'Página anterior', next: 'Próxima página', page: 'Página', of: 'de', open: 'Abrir em outra aba', resize: 'Redimensionar painel PDF', unavailable: 'Não foi possível carregar o PDF. Tente novamente sem perder seu trabalho.', retry: 'Tentar novamente', views: 'Escolher visualização' },
  zh: { study: '学习空间', pdf: 'PDF 文档', close: '关闭 PDF', previous: '上一页', next: '下一页', page: '第', of: '页，共', open: '在新标签页打开', resize: '调整 PDF 面板大小', unavailable: '无法加载此 PDF。请重试，你的工作不会丢失。', retry: '重试', views: '选择视图' },
  ja: { study: '学習スペース', pdf: 'PDF 文書', close: 'PDF を閉じる', previous: '前のページ', next: '次のページ', page: 'ページ', of: '/', open: '新しいタブで開く', resize: 'PDF パネルの幅を変更', unavailable: 'PDF を読み込めませんでした。作業内容はそのままに再試行できます。', retry: '再試行', views: '表示を選択' },
  ar: { study: 'مساحة العمل', pdf: 'مستند PDF', close: 'إغلاق PDF', previous: 'الصفحة السابقة', next: 'الصفحة التالية', page: 'الصفحة', of: 'من', open: 'فتح في تبويب جديد', resize: 'تغيير حجم لوحة PDF', unavailable: 'تعذر تحميل ملف PDF. أعد المحاولة دون فقدان عملك.', retry: 'إعادة المحاولة', views: 'اختيار طريقة العرض' },
} as const

export type PdfSource = Pick<Document, 'id' | 'file_name' | 'file_path' | 'pages_count'>

export function usePdfPanel(document: PdfSource | null, layout: 'document' | 'lesson' = 'lesson') {
  const followPage = layout === 'document'
  const { t, language } = useLanguage()
  const [supabase] = useState(() => createClient())
  const [visibleFor, setVisibleFor] = useState<string>()
  const pdfVisible = !!document && visibleFor === document.id
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [pdfError, setPdfError] = useState(false)
  const [pdfPage, setPdfPage] = useState(1)
  const [pdfPaneWidth, setPdfPaneWidth] = useState(600)
  const [workspaceWidth, setWorkspaceWidth] = useState(960)
  const [mobilePane, setMobilePane] = useState<'study' | 'pdf'>('study')
  const [resizingPdf, setResizingPdf] = useState(false)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const requestId = useRef(0)
  const pdfSignedAt = useRef(0)
  const pdfSignedFor = useRef<string | null>(null)
  const initialSourceOpened = useRef(false)

  useEffect(() => {
    let stored = 0
    try { stored = Number(window.localStorage.getItem('cramdesk-pdf-panel-width')) } catch { return }
    if (Number.isFinite(stored) && stored >= 320 && stored <= 1200) queueMicrotask(() => setPdfPaneWidth(stored))
  }, [])

  useEffect(() => {
    if (!pdfVisible || !workspaceRef.current) return
    const observer = new ResizeObserver(entries => setWorkspaceWidth(entries[0].contentRect.width))
    observer.observe(workspaceRef.current)
    return () => observer.disconnect()
  }, [pdfVisible])

  // Match the document grid. Keep the reading and tutor columns usable during drag.
  const threeColumns = followPage && workspaceWidth >= 1080
  const gap = 16
  const tutorWidth = Math.min(400, Math.max(300, Math.round(workspaceWidth * .25)))
  const railWidth = workspaceWidth >= 1600 ? 220 + gap : 0
  const reserved = threeColumns ? 380 + railWidth + 2 * gap + tutorWidth : 360
  const maxWidth = Math.max(320, Math.min(1200, Math.floor(workspaceWidth - reserved)))
  const actualWidth = Math.min(pdfPaneWidth, maxWidth)
  const updatePdfWidth = (width: number) => {
    const next = Math.round(Math.min(Math.max(width, 320), maxWidth))
    setPdfPaneWidth(next)
    try { window.localStorage.setItem('cramdesk-pdf-panel-width', String(next)) } catch { /* Optional preference */ }
  }

  const openPdf = useCallback(async (page?: number) => {
    if (!document) return
    if (window.innerWidth < (followPage ? 1130 : 768)) window.scrollTo({ top: 0 })
    setVisibleFor(document.id)
    setMobilePane('pdf')
    setPdfError(false)
    if (page && Number.isInteger(page) && page > 0) setPdfPage(Math.min(page, Math.max(document.pages_count || page, 1)))
    else if (pdfSignedFor.current !== document.id) setPdfPage(1)
    if (pdfUrl && pdfSignedFor.current === document.id && Date.now() - pdfSignedAt.current < 50 * 60 * 1000) return
    const request = ++requestId.current
    setPdfLoading(true)
    setPdfUrl(null)
    pdfSignedFor.current = null
    try {
      const { data, error } = await supabase.storage.from('documents').createSignedUrl(document.file_path, 3600)
      if (request !== requestId.current) return
      if (error || !data?.signedUrl) throw error || new Error('PDF unavailable')
      setPdfUrl(data.signedUrl)
      pdfSignedAt.current = Date.now()
      pdfSignedFor.current = document.id
    } catch {
      if (request === requestId.current) setPdfError(true)
    } finally {
      if (request === requestId.current) setPdfLoading(false)
    }
  }, [document, pdfUrl, supabase, followPage])

  useEffect(() => {
    if (!followPage || !document || initialSourceOpened.current) return
    const page = Number(new URLSearchParams(window.location.search).get('page'))
    if (!Number.isInteger(page) || page < 1) return
    initialSourceOpened.current = true
    queueMicrotask(() => void openPdf(page))
  }, [document, openPdf, followPage])

  function closePdf() {
    requestId.current++
    setPdfLoading(false)
    setVisibleFor(undefined)
    if (followPage) {
      const url = new URL(window.location.href)
      url.searchParams.delete('page')
      window.history.replaceState(null, '', url)
    }
  }

  const togglePdf = async () => {
    if (pdfVisible) { closePdf(); return }
    await openPdf()
  }

  const pdfCopy = pdfLabels[language]
  const pdfSourceUrl = pdfUrl ? `${pdfUrl}#page=${pdfPage}&toolbar=1&navpanes=0` : null

  const toggle = (
              <button type="button" className="cd-outline cd-pdf-toggle" onClick={togglePdf} aria-pressed={pdfVisible} disabled={pdfLoading}>
                {pdfLoading ? <Loader2 className="animate-spin" /> : pdfVisible ? <X /> : <Eye />}
                {pdfVisible ? pdfCopy.close : t('viewPdf')}
              </button>

  )
  const tabs = (
          <div className={!pdfVisible ? 'hidden' : followPage ? 'cd-reader-tabs' : 'border-b border-[var(--cd-line)] px-4 py-2 md:hidden'}>
            <div className="flex rounded-xl bg-[#eee9e4] p-1" role="group" aria-label={pdfCopy.views}>
              <button type="button" onClick={() => setMobilePane('study')} aria-pressed={mobilePane === 'study'} className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold ${mobilePane === 'study' ? 'bg-white text-[var(--cd-ink)] shadow-sm' : 'text-[var(--cd-muted)]'}`}>{pdfCopy.study}</button>
              <button type="button" onClick={() => setMobilePane('pdf')} aria-pressed={mobilePane === 'pdf'} className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-semibold ${mobilePane === 'pdf' ? 'bg-white text-[var(--cd-ink)] shadow-sm' : 'text-[var(--cd-muted)]'}`}>{pdfCopy.pdf}</button>
            </div>
          </div>

  )
  const pane = document && pdfVisible && (
            <aside aria-label={pdfCopy.pdf} className={`${!followPage && mobilePane === 'study' ? 'hidden md:flex' : 'flex'} document-pdf-pane relative min-w-0 flex-col border-l border-[var(--cd-line)] bg-white md:sticky md:top-[74px] md:h-[calc(100dvh-74px)]`}>
              <div
                role="separator"
                aria-label={pdfCopy.resize}
                aria-orientation="vertical"
                aria-valuemin={320}
                aria-valuemax={maxWidth}
                aria-valuenow={actualWidth}
                tabIndex={0}
                className="absolute -left-[22px] top-0 z-10 hidden h-full w-11 cursor-col-resize touch-none items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--cd-brand)] md:flex"
                onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); setResizingPdf(true) }}
                onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) updatePdfWidth((event.currentTarget.parentElement?.getBoundingClientRect().right || window.innerWidth) - event.clientX) }}
                onPointerUp={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); setResizingPdf(false) }}
                onPointerCancel={() => setResizingPdf(false)}
                onKeyDown={event => {
                  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); updatePdfWidth(actualWidth + (event.key === 'ArrowLeft' ? 32 : -32)) }
                  if (event.key === 'Home') { event.preventDefault(); updatePdfWidth(320) }
                  if (event.key === 'End') { event.preventDefault(); updatePdfWidth(1200) }
                }}
              ><span className="rounded-full border border-[var(--cd-line)] bg-white p-0.5 text-[var(--cd-muted)] shadow-sm"><GripVertical className="size-4" /></span></div>
              <div className="flex min-h-14 items-center gap-2 border-b border-[var(--cd-line)] px-3 sm:px-4">
                <FileText className="size-4 shrink-0 text-[var(--cd-brand)]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--cd-ink)]" title={document.file_name}>{document.file_name}</span>
                {pdfSourceUrl && <a href={pdfSourceUrl} target="_blank" rel="noopener noreferrer" aria-label={pdfCopy.open} title={pdfCopy.open} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--cd-muted)] hover:bg-[var(--cd-paper)] focus-visible:outline-2 focus-visible:outline-[var(--cd-brand)]"><ExternalLink className="size-4" /></a>}
                <button type="button" onClick={() => closePdf()} aria-label={pdfCopy.close} title={pdfCopy.close} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--cd-muted)] hover:bg-[var(--cd-paper)] focus-visible:outline-2 focus-visible:outline-[var(--cd-brand)]"><X className="size-4" /></button>
              </div>
              <div className="flex min-h-14 items-center justify-center gap-2 border-b border-[var(--cd-line)] px-3" role="group" aria-label={pdfCopy.page}>
                <button type="button" onClick={() => setPdfPage(value => Math.max(1, value - 1))} disabled={pdfPage <= 1 || !pdfUrl} aria-label={pdfCopy.previous} className="flex size-11 items-center justify-center rounded-lg hover:bg-[var(--cd-paper)] focus-visible:outline-2 focus-visible:outline-[var(--cd-brand)] disabled:opacity-40"><ChevronLeft className="size-4" /></button>
                <label className="flex items-center gap-2 text-sm text-[var(--cd-muted)]">{pdfCopy.page}<input key={pdfPage} type="number" min={1} max={Math.max(document.pages_count || 1, 1)} defaultValue={pdfPage} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} onBlur={event => { const value = Number(event.currentTarget.value); if (Number.isInteger(value) && value >= 1 && value <= Math.max(document.pages_count || 1, 1)) setPdfPage(value); else event.currentTarget.value = String(pdfPage) }} className="h-9 w-14 rounded-lg border border-[var(--cd-line)] bg-white text-center font-semibold tabular-nums text-[var(--cd-ink)] focus-visible:outline-2 focus-visible:outline-[var(--cd-brand)]" />{pdfCopy.of} {document.pages_count || 1}</label>
                <button type="button" onClick={() => setPdfPage(value => Math.min(Math.max(document.pages_count || 1, 1), value + 1))} disabled={pdfPage >= Math.max(document.pages_count || 1, 1) || !pdfUrl} aria-label={pdfCopy.next} className="flex size-11 items-center justify-center rounded-lg hover:bg-[var(--cd-paper)] focus-visible:outline-2 focus-visible:outline-[var(--cd-brand)] disabled:opacity-40"><ChevronRight className="size-4" /></button>
              </div>
              {pdfLoading ? <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-[var(--cd-muted)]"><Loader2 className="size-6 animate-spin text-[var(--cd-brand)]" /><span>{t('processing')}</span></div>
                : pdfError ? <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"><AlertCircle className="size-7 text-[var(--cd-brand)]" /><p className="max-w-sm text-base leading-6 text-[var(--cd-ink)]">{pdfCopy.unavailable}</p><Button variant="outline" onClick={() => { pdfSignedAt.current = 0; void openPdf(pdfPage) }}>{pdfCopy.retry}</Button></div>
                  : pdfSourceUrl ? <iframe src={pdfSourceUrl} title={pdfCopy.pdf} className={`min-h-0 w-full flex-1 border-0 bg-white ${resizingPdf ? 'pointer-events-none' : ''}`} /> : null}
            </aside>

  )
  return { tabs, toggle, pane, openPdf, workspaceRef, pdfVisible, pdfPaneWidth: actualWidth, mobilePane,
    selectedPage: pdfVisible && pdfSourceUrl ? pdfPage : undefined, tutorWidth }
}

export function PdfSplit({ panel, children }: { panel: ReturnType<typeof usePdfPanel>; children: ReactNode }) {
  const { tabs, pane, workspaceRef, pdfVisible, pdfPaneWidth, mobilePane } = panel
  return <>
    {tabs}
    <div ref={workspaceRef} className={pdfVisible ? 'flex w-full min-w-0 items-start' : 'mx-auto w-full min-w-0 max-w-[1800px]'}
      style={{ '--document-pdf-width': `${pdfPaneWidth}px` } as React.CSSProperties}>
      <div className={`min-w-0 flex-1 ${pdfVisible && mobilePane === 'pdf' ? 'hidden md:block' : 'block'}`}>
        {children}
      </div>
      {pane}
    </div>
  </>
}
