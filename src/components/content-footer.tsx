'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { guideLocale } from '@/lib/study-guides'

export function ContentFooter() {
  const en = guideLocale(usePathname()) === 'en'
  return <footer className="border-t border-[var(--cd-line)] bg-[var(--cd-paper)] px-4 py-8 text-sm text-[var(--cd-muted)] sm:px-8" lang={en ? 'en' : 'fr'}>
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
      <Link href={en ? '/en' : '/'} className="font-editorial text-xl text-[var(--cd-ink)]">CramDesk<span className="text-[var(--cd-brand)]">.</span></Link>
      <nav className="flex flex-wrap gap-x-5 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a:hover]:underline" aria-label={en ? 'Footer links' : 'Liens du pied de page'}>
        <Link href={en ? '/en/free-flashcards' : '/flashcards-gratuites'}>{en ? 'Free flashcards' : 'Flashcards gratuites'}</Link>
        <Link href={en ? '/en/blog' : '/blog'}>{en ? 'Study guides' : 'Guides de révision'}</Link>
        <Link href="/privacy">{en ? 'Privacy' : 'Confidentialité'}</Link>
        <Link href="/contact">Contact</Link>
        <a href="https://www.3h36agency.fr/realisations/cramdesk">3h36 Agency</a>
      </nav>
    </div>
  </footer>
}
