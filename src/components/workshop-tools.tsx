import Link from 'next/link'
import { ArrowUpRight, CalendarDays, Files, Layers, Calculator, TextSearch, ListOrdered } from 'lucide-react'
import { freeFlashcardsPath, curatedDeckCopy } from '@/lib/curated-decks'
import { pdfHubPath } from '@/lib/pdf-tool-locales'
import { studyPdfPath, type StudyPdfLocale } from '@/lib/study-pdf-locales'
import { landingExperienceCopy } from '@/lib/landing-experience-locales'
import styles from './workshop.module.css'

export function WorkshopTools({ locale }: { locale: StudyPdfLocale }) {
  const fr = locale === 'fr'
  const copy = fr ? null : landingExperienceCopy[locale]
  const hub = pdfHubPath(locale)
  const items = [
    { title: fr ? 'Réviser des flashcards' : curatedDeckCopy[locale].title, href: freeFlashcardsPath(locale), icon: Layers, art: 'cards' },
    { title: fr ? 'Préparer un PDF' : copy!.footer.tools, href: hub, icon: Files, art: 'pdf' },
    fr ? { title: 'Planifier mes révisions', href: '/planificateur-revisions', icon: CalendarDays, art: 'calendar' }
      : { title: copy!.tools.textAction, href: studyPdfPath(locale), icon: TextSearch, art: 'extract' },
    fr ? { title: 'Calculer ma moyenne', href: '/calculateur-moyenne', icon: Calculator, art: 'grade' }
      : { title: copy!.tools.organizeAction, href: locale === 'en' ? '/en/pdf-tools/reorder-pdf-pages' : hub + '?tool=organize#outil', icon: ListOrdered, art: 'order' },
  ]
  return <section id={fr ? 'outils-gratuits' : 'free-tools'} className={styles.toolSection}>
    <div className={styles.tools} id="features">
      <h2>{fr ? 'Les outils gratuits' : copy!.tools.eyebrow}</h2>
      {fr && <p>Choisis ton outil et commence sans compte.</p>}
      <div className={styles.toolGrid}>
        {items.map(({ title, href, art, icon: Icon }) => <Link key={href} href={href} className={styles.tile} data-art={art}>
          <div aria-hidden="true" className={styles.toolArt}><div className={styles.object}>
            <Icon size={32} strokeWidth={1.45} />
          </div></div>
          <div className={styles.tileTitle}>{title}<ArrowUpRight size={17} aria-hidden="true" /></div>
        </Link>)}
      </div>
    </div>
  </section>
}
