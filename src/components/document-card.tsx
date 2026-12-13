'use client'

import Link from 'next/link'
import { AlertTriangle, ArrowRight, CheckCircle2, Clock3, Loader2, Trash2 } from 'lucide-react'
import { useLanguage } from '@/lib/i18n'
import type { Document } from '@/types/database'
import { documentTitle } from '@/lib/learning-presentation'
import { CourseCover } from './study-art'

interface DocumentCardProps {
  document: Document
  onDelete?: (id: string) => void
}

const cardLabels = {
  fr: { processing: 'En cours', completed: 'Prêt', failed: 'Échec', pages: 'pages', delete: 'Supprimer le document' },
  en: { processing: 'Processing', completed: 'Ready', failed: 'Failed', pages: 'pages', delete: 'Delete document' },
  es: { processing: 'En curso', completed: 'Listo', failed: 'Error', pages: 'páginas', delete: 'Eliminar documento' },
  de: { processing: 'In Bearbeitung', completed: 'Bereit', failed: 'Fehler', pages: 'Seiten', delete: 'Dokument löschen' },
  it: { processing: 'In corso', completed: 'Pronto', failed: 'Errore', pages: 'pagine', delete: 'Elimina documento' },
  pt: { processing: 'Em curso', completed: 'Pronto', failed: 'Erro', pages: 'páginas', delete: 'Excluir documento' },
  zh: { processing: '处理中', completed: '已就绪', failed: '失败', pages: '页', delete: '删除文档' },
  ja: { processing: '処理中', completed: '準備完了', failed: '失敗', pages: 'ページ', delete: '文書を削除' },
  ar: { processing: 'قيد المعالجة', completed: 'جاهز', failed: 'فشل', pages: 'صفحات', delete: 'حذف المستند' },
} as const

export function DocumentCard({ document, onDelete }: DocumentCardProps) {
  const { language } = useLanguage()
  const labels = cardLabels[language]
  const { status, id, file_name, pages_count } = document
  const StatusIcon = status === 'completed' ? CheckCircle2 : status === 'failed' ? AlertTriangle : Loader2
  const statusColor = status === 'completed' ? 'text-[#396948]' : status === 'failed' ? 'text-red-800' : 'text-[#865021]'
  const date = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(document.created_at))
  return (
    <article className="cd-book">
      <div className="flex items-start justify-between gap-3">
        <CourseCover id={id} />
        <span data-pending={status !== 'completed' || undefined} className={`mt-1 inline-flex items-center gap-1.5 text-sm font-medium ${statusColor}`}>
          <StatusIcon className={`size-4 ${status === 'processing' ? 'animate-spin' : ''}`} aria-hidden />
          {labels[status]}
        </span>
      </div>
      <h3 className="mt-4 flex-1">
        <Link href={`/documents/${id}`} className="cd-book-title" title={file_name}>
          <span className="line-clamp-2">{documentTitle(file_name)}</span>
        </Link>
      </h3>
      <footer>
        <span className="cd-meta flex min-h-11 flex-wrap items-center gap-2">
          {new Intl.NumberFormat(language).format(pages_count)} {pages_count === 1 && (language === 'fr' || language === 'en') ? 'page' : labels.pages}
          <span aria-hidden>·</span><Clock3 className="size-3.5" aria-hidden />{date}
        </span>
        {onDelete ? <button type="button" onClick={() => onDelete(id)} aria-label={`${labels.delete} · ${file_name}`}
          className="relative -me-2 grid size-11 shrink-0 place-items-center rounded-xl text-[var(--cd-muted)] hover:bg-red-50 hover:text-red-800">
          <Trash2 className="size-4" aria-hidden />
        </button> : <ArrowRight aria-hidden className="size-5 text-[var(--cd-muted)]" />}
      </footer>
    </article>
  )
}
