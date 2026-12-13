'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { LearningLibrary } from '@/components/learning-library'
import { learningControls } from '@/lib/learning-controls'
import { coursesHref, createCourseHref, workspaceLabels } from '@/lib/workspace-navigation'
import { Suspense, useDeferredValue, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Plus, FileText, Loader2, Search, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/auth-provider'
import { useLanguage } from '@/lib/i18n'
import { DocumentCard } from '@/components/document-card'
import { ImportDocumentButton } from '@/components/document-import'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/use-toast'
import type { Document } from '@/types/database'

const PAGE_SIZE = 18

const libraryLabels = {
  fr: { search: 'Rechercher un document', noResults: 'Aucun document trouvé', clear: 'Effacer la recherche', previous: 'Page précédente', next: 'Page suivante', page: 'Page' },
  en: { search: 'Search documents', noResults: 'No documents found', clear: 'Clear search', previous: 'Previous page', next: 'Next page', page: 'Page' },
  es: { search: 'Buscar documentos', noResults: 'No se encontraron documentos', clear: 'Borrar búsqueda', previous: 'Página anterior', next: 'Página siguiente', page: 'Página' },
  de: { search: 'Dokumente suchen', noResults: 'Keine Dokumente gefunden', clear: 'Suche löschen', previous: 'Vorherige Seite', next: 'Nächste Seite', page: 'Seite' },
  it: { search: 'Cerca documenti', noResults: 'Nessun documento trovato', clear: 'Cancella ricerca', previous: 'Pagina precedente', next: 'Pagina successiva', page: 'Pagina' },
  pt: { search: 'Buscar documentos', noResults: 'Nenhum documento encontrado', clear: 'Limpar busca', previous: 'Página anterior', next: 'Próxima página', page: 'Página' },
  zh: { search: '搜索文档', noResults: '未找到文档', clear: '清除搜索', previous: '上一页', next: '下一页', page: '第' },
  ja: { search: '文書を検索', noResults: '文書が見つかりません', clear: '検索をクリア', previous: '前のページ', next: '次のページ', page: 'ページ' },
  ar: { search: 'البحث في المستندات', noResults: 'لم يتم العثور على مستندات', clear: 'مسح البحث', previous: 'الصفحة السابقة', next: 'الصفحة التالية', page: 'صفحة' },
} as const

export default function DocumentsPage() {
  return <Suspense fallback={<div className="cd-page"><Skeleton className="h-40 rounded-2xl" /></div>}><DocumentsLibrary /></Suspense>
}

function DocumentsLibrary() {
  const courses = useSearchParams().get('tab') === 'courses'
  const { user, isLoading: authLoading } = useAuth()
  const { language, t } = useLanguage()
  const labels = libraryLabels[language]
  const nav = workspaceLabels[language]
  const { toast } = useToast()
  const [supabase] = useState(() => createClient())
  const [documents, setDocuments] = useState<Document[]>([])
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [pendingDelete, setPendingDelete] = useState<Document | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailed, setDeleteFailed] = useState(false)
  const fr = language === 'fr'

  useEffect(() => {
    if (!user || courses) return
    let cancelled = false
    let request = supabase.from('documents').select('*').eq('user_id', user.id)
    if (deferredQuery.trim()) request = request.ilike('file_name', `%${deferredQuery.trim()}%`)
    Promise.resolve(request.order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE))
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setLoadError(true)
        } else {
          setLoadError(false)
          setDocuments(data?.slice(0, PAGE_SIZE) || [])
          setHasMore((data?.length || 0) > PAGE_SIZE)
        }
        setLoading(false)
      })
      .catch(() => { if (!cancelled) { setLoadError(true); setLoading(false) } })
    return () => { cancelled = true }
  }, [user, page, deferredQuery, supabase, attempt, courses])

  const handleDelete = async () => {
    if (!pendingDelete || deleting || !user) return
    setDeleting(true)
    setDeleteFailed(false)
    try {
      const { error } = await supabase.from('documents').delete().eq('id', pendingDelete.id).eq('user_id', user.id)
      if (error) throw error
      let storageFailed = false
      if (pendingDelete.file_path) {
        try {
          const { error: storageError } = await supabase.storage.from('documents').remove([pendingDelete.file_path])
          if (storageError) throw storageError
        } catch {
          storageFailed = true
          toast({ title: fr ? 'Le document a été retiré de ta bibliothèque, mais le PDF n’a pas pu être effacé du stockage.' : 'Removed from your library, but the PDF could not be deleted from storage.', variant: 'destructive' })
        }
      }
      setLoading(true)
      if (documents.length === 1 && page > 0) setPage(value => value - 1)
      else setAttempt(value => value + 1)
      setPendingDelete(null)
      if (!storageFailed) toast({ title: t('documentDeleted') })
    } catch { setDeleteFailed(true) }
    finally { setDeleting(false) }
  }

  if (authLoading || !user) return <div className="flex min-h-[50vh] items-center justify-center bg-[#faf7f5]"><Loader2 className="h-7 w-7 animate-spin text-[#b84432]" aria-label={t('myDocuments')} /></div>

  return (
    <div className="cd-page">
      <div>
        <header className="cd-page-heading">
          <h1 className="cd-title">{t('documents')}</h1>
          {courses ? <Link className="cd-action cd-import" href={createCourseHref} aria-label={nav.create} title={nav.create}>
            <Plus aria-hidden /><span className="hidden sm:inline">{nav.create}</span>
          </Link> : (documents.length > 0 || query || page > 0 || loadError) && <ImportDocumentButton compact className="cd-action cd-import" />}
        </header>
        <nav className="cd-library-tabs" aria-label={t('myDocuments')}>
          <Link href="/documents" aria-current={!courses ? 'page' : undefined}><FileText aria-hidden />{nav.pdf}</Link>
          <Link href={coursesHref} aria-current={courses ? 'page' : undefined}><BookOpen aria-hidden />{learningControls[language].library}</Link>
        </nav>

        {courses ? <LearningLibrary key={`${user.id}:${language}`} userId={user.id} /> : <>
        <div className={(!loading && !query && !documents.length && !page) ? 'hidden' : ''}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-[#9a8796]" aria-hidden="true" />
            <Input
              type="search"
              aria-label={labels.search}
              value={query}
              onChange={event => { setLoading(true); setQuery(event.target.value); setPage(0) }}
              placeholder={labels.search}
              className="h-12 rounded-xl border-[var(--cd-line)] bg-white pl-11 pr-11 text-base text-[var(--cd-ink)] placeholder:text-[var(--cd-muted)] [&::-webkit-search-cancel-button]:hidden focus-visible:ring-[#b84432]"
            />
            {query && (
              <button type="button" aria-label={labels.clear} onClick={() => { setLoading(true); setQuery(''); setPage(0) }} className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-[#877786] hover:bg-[#f2e8ef] hover:text-[#b84432] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b84432]">
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <section aria-label={t('myDocuments')} aria-live="polite" className="mt-6">
          {loading ? (
            <div className="cd-shelf">
              {Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-[194px] rounded-[24px]" />)}
            </div>
          ) : loadError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-base text-red-900">
              <p>{language === 'fr' ? 'Impossible de charger tes documents. Ta bibliothèque n’a pas été supprimée.' : 'Could not load your documents. Your library has not been deleted.'}</p>
              <Button variant="outline" className="mt-3 min-h-11 bg-white" onClick={() => { setLoading(true); setAttempt(value => value + 1) }}>{language === 'fr' ? 'Réessayer' : 'Try again'}</Button>
            </div>
          ) : documents.length ? (
            <div className="cd-shelf">{documents.map(doc => <DocumentCard key={doc.id} document={doc} onDelete={() => { setDeleteFailed(false); setPendingDelete(doc) }} />)}</div>
          ) : (
            <div className="flex flex-col items-center rounded-[28px] border border-dashed border-[#e3cbbf] bg-white px-5 py-16 text-center">
              <span className="mb-5 flex size-16 items-center justify-center rounded-[22px] bg-[#f3eaf0] text-[#b84432]"><FileText className="size-7" strokeWidth={1.5} aria-hidden="true" /></span>
              <h2 className="font-editorial text-2xl">{query ? labels.noResults : t('noDocuments')}</h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[#786d77]">{query ? labels.search : t('uploadFirstPdf')}</p>
              {query ? (
                <Button variant="outline" onClick={() => { setLoading(true); setQuery(''); setPage(0) }} className="mt-5 rounded-full border-[#e3cbbf] text-[#b84432]">{labels.clear}</Button>
              ) : (
                <ImportDocumentButton className="cd-action mt-5" />
              )}
            </div>
          )}
        </section>

        <Dialog open={!!pendingDelete} onOpenChange={open => { if (!open && !deleting) setPendingDelete(null) }}>
          <DialogContent closeLabel={fr ? 'Fermer' : 'Close'} className="w-[calc(100%-32px)] rounded-2xl sm:rounded-2xl">
            <DialogHeader className="pe-8 text-start">
              <DialogTitle className="cd-heading">{fr ? 'Supprimer ce PDF ?' : 'Delete this PDF?'}</DialogTitle>
              <DialogDescription className="break-words pt-2 text-base">
                {pendingDelete?.file_name} {fr ? 'et ses contenus de révision seront supprimés définitivement.' : 'and its study materials will be permanently deleted.'}
              </DialogDescription>
            </DialogHeader>
            {deleteFailed && <p role="alert" className="cd-alert">{fr ? 'Suppression impossible. Réessaie dans un instant.' : 'Unable to delete. Please try again.'}</p>}
            <DialogFooter className="gap-2">
              <button type="button" className="cd-outline" disabled={deleting} onClick={() => setPendingDelete(null)}>{t('cancel')}</button>
              <button type="button" className="cd-action" disabled={deleting} onClick={handleDelete}>
                {deleting && <Loader2 className="animate-spin" />}{fr ? 'Supprimer' : 'Delete'}
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {(page > 0 || hasMore) && (
          <nav aria-label={t('myDocuments')} className="mt-9 flex items-center justify-center gap-4">
            <Button variant="outline" size="icon" aria-label={labels.previous} disabled={page === 0 || loading} onClick={() => { setLoading(true); setPage(page - 1) }} className="size-11 rounded-xl border-[#e7d3c8] bg-white text-[#b84432]"><ArrowLeft className="size-4" aria-hidden="true" /></Button>
            <span className="text-sm font-medium text-[#766b75]">{labels.page} {new Intl.NumberFormat(language).format(page + 1)}</span>
            <Button variant="outline" size="icon" aria-label={labels.next} disabled={!hasMore || loading} onClick={() => { setLoading(true); setPage(page + 1) }} className="size-11 rounded-xl border-[#e7d3c8] bg-white text-[#b84432]"><ArrowRight className="size-4" aria-hidden="true" /></Button>
          </nav>
        )}
        </>}
      </div>
    </div>
  )
}
