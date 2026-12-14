'use client'

import Link from 'next/link'
import { signupLink, type SignupSource } from '@/lib/signup-attribution'
import { studyOffer } from '@/lib/study-offer-copy'
import { useState } from 'react'
import { ArrowUpFromLine } from 'lucide-react'
import { useAuth } from './auth-provider'
import { DemoUpload } from './demo-upload'
import { useDocumentImport } from './document-import'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './ui/dialog'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'
import styles from './workshop.module.css'

export function WorkshopImport({ locale, label, close, source, placement, compact }: {
  locale: StudyPdfLocale; label: string; close: string; source?: SignupSource; placement?: string; compact?: boolean
}) {
  const { user, isLoading } = useAuth()
  const importer = useDocumentImport()
  const [open, setOpen] = useState(false)
  return <Dialog open={open} onOpenChange={next => {
    if (next && user && importer) importer.openImport()
    else setOpen(next)
  }}>
    <DialogTrigger asChild><button type="button" className={compact ? styles.inlineAction : styles.primary} disabled={isLoading}>
      <ArrowUpFromLine size={17} aria-hidden="true" />{label}
    </button></DialogTrigger>
    <DialogContent lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} closeLabel={close} aria-describedby={undefined}
      className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-3xl bg-[var(--cd-paper)] p-5 sm:rounded-3xl sm:p-8">
      <DialogTitle className="pe-10 font-editorial text-3xl font-normal">{label}</DialogTitle>
      <DemoUpload locale={locale} source={source} placement={placement} />
      {!user && <div className="text-center text-sm text-[var(--cd-muted)]">
        <p>{studyOffer[locale].trial}</p>
        <Link className="inline-flex min-h-11 items-center font-semibold text-[var(--cd-brand-hover)] underline underline-offset-4"
          href={signupLink(locale, source || 'home', placement || 'hero')}>{studyOffer[locale].start}</Link>
      </div>}
    </DialogContent>
  </Dialog>
}
