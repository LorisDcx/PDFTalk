import Link from 'next/link'
import type { ReactNode } from 'react'
import { WorkshopImport } from './workshop-import'
import { workshopCopy } from '@/lib/workshop-copy'
import { studyOffer } from '@/lib/study-offer-copy'
import { quizletPaths, guidesUpdated, generatorsPath, pdfCardsPath } from '@/lib/study-guides'
import { ArrowRight, ArrowLeft, ChevronDown } from 'lucide-react'
import { blogArticlePath, blogCopy, blogIndexPath, BLOG_IDS, type BlogArticleId } from '@/lib/blog-content'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'

export function BlogIndex({ locale }: { locale: StudyPdfLocale }) {
  const c = blogCopy[locale]
  return <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[var(--cd-paper)] text-[var(--cd-ink)]">
    <div className="mx-auto max-w-[1216px] px-4 py-12 sm:px-8 sm:py-16">
      <p className="text-sm font-semibold text-[var(--cd-brand-hover)]">{c.eyebrow}</p>
      <h1 className="font-editorial mt-4 max-w-4xl text-5xl leading-[1.06] text-balance sm:text-6xl">{c.indexTitle}</h1>
      <p className="mt-6 mb-12 max-w-2xl text-lg leading-8 text-[#5d4c53]">{c.indexDescription}</p>
      {(locale === 'en' || locale === 'fr') && <Link href={quizletPaths[locale]} className="group mb-8 grid items-center gap-6 rounded-[var(--cd-radius-panel)] bg-[#ffecdb] p-6 sm:grid-cols-[1fr_auto] sm:p-10">
        <div><p className="text-sm font-semibold">{locale === 'fr' ? 'Comparatif interactif · 2026' : 'Interactive comparison · 2026'}</p>
          <h2 className="font-editorial mt-3 text-4xl leading-tight group-hover:text-[var(--cd-brand-hover)]">
            {locale === 'fr' ? '5 alternatives à Quizlet pour réviser gratuitement' : '5 websites like Quizlet for studying in 2026'}
          </h2>
          <p className="mt-3">{locale === 'fr' ? 'Compare les options gratuites et essaie trois cartes sans compte.' : 'Compare free plans, try three cards and choose a tool for your next exam.'}</p>
        </div><ArrowRight className="size-7" />
      </Link>}
      {locale === 'en' && [
        { href: pdfCardsPath, title: 'How to turn a PDF into flashcards', description: 'Follow one chapter from upload to a short practice deck, then check a missed answer in the original PDF.' },
        { href: generatorsPath, title: 'Which AI flashcard generator fits your PDF?', description: 'Compare CramDesk, Knowt and RemNote. Try a three-question quality check before you study a generated deck.' },
      ].map(item => <Link key={item.href} href={item.href} className="group grid items-baseline gap-4 border-t border-[var(--cd-line)] py-8 md:grid-cols-[1fr_1.25fr_auto] md:gap-10">
        <h2 className="font-editorial text-3xl leading-tight group-hover:text-[var(--cd-brand-hover)]">{item.title}</h2>
        <p className="leading-7 text-[var(--cd-muted)]">{item.description}</p>
        <span className="inline-flex items-center gap-2 font-semibold text-[var(--cd-brand-hover)]">{c.read}<ArrowRight className="size-4" /></span>
      </Link>)}
      {BLOG_IDS.map(id => {
        const article = c.articles[id]
        return <article key={id} className="border-t border-[var(--cd-line)] py-8">
          <Link className="group grid items-baseline gap-4 md:grid-cols-[1fr_1.25fr_auto] md:gap-10" href={blogArticlePath(locale, id)}>
            <h2 className="font-editorial text-3xl leading-tight group-hover:text-[var(--cd-brand-hover)]">{article.title}</h2>
            <p className="leading-7 text-[#5d4c53]">{article.description}</p>
            <span className="inline-flex items-center gap-2 font-semibold text-[var(--cd-brand-hover)]">{c.read}<ArrowRight className="size-4 rtl:rotate-180" /></span>
          </Link>
        </article>
      })}
    </div>
  </main>
}

const workedExamples = {
  'study-pdf': {
    fr: ['Exercice sans les notes', 'Une carte dit seulement « membrane cellulaire ». Quelle question poser pour vérifier que tu as compris son rôle ?', 'Voir un exemple', '« Si la membrane régule les échanges, que se passe-t-il quand une substance entre dans la cellule ? » Compare ton explication avec le passage qui décrit ce qui peut traverser la membrane.'],
    en: ['Try it without notes', 'One card says “cell membrane”. What could you ask to check whether you understand its role?', 'See an example', '“How does the membrane control what enters the cell?” Read your answer aloud, then check the passage about which substances can cross it.'],
  },
  'check-summary': {
    fr: ['Trouve la nuance perdue', 'Le cours dit « 18 des 24 élèves interrogés ». Le résumé dit « 75 % des élèves du lycée ». Le chiffre est-il fiable ?', 'Vérifier mon raisonnement', '18 divisé par 24 donne bien 75 %. Le résumé élargit pourtant la conclusion à tout le lycée. Conserve « parmi les 24 élèves interrogés ».'],
    en: ['Spot the missing detail', 'Your PDF says “18 of the 24 students surveyed.” The summary says “75% of the school.” Is that accurate?', 'Check my reasoning', '18 divided by 24 is 75%. The summary silently expands the group to the whole school. Keep “of the 24 students surveyed” in your notes.'],
  },
}

type ArticleProps = {
  source: BlogArticleId | 'pdf-flashcards' | 'ai-flashcards'
  locale: StudyPdfLocale
  title: string
  lead: string
  sections: readonly { title: string; body: ReactNode }[]
  takeaway: ReactNode
  related: { title: string; href: string }
  children?: ReactNode
}

export function StudyArticle({ source, locale, title, lead, sections, takeaway, related, children }: ArticleProps) {
  const c = blogCopy[locale]
  const example = (locale === 'fr' || locale === 'en') && (source === 'study-pdf' || source === 'check-summary') ? workedExamples[source][locale] : null
  const action = <div>
    <WorkshopImport locale={locale} label={studyOffer[locale].upload} source={source} placement="article"
      close={workshopCopy(locale).close} />
    <p className="mt-2 text-sm leading-6 text-[var(--cd-muted)]">{studyOffer[locale].trial}</p>
  </div>
  return <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[var(--cd-paper)] text-[var(--cd-ink)]">
    <article className="mx-auto max-w-[1160px] px-4 pt-8 pb-16 [overflow-wrap:anywhere] sm:px-8 sm:pt-12">
      <header className="border-b border-[var(--cd-line)] pb-10">
        <Link href={blogIndexPath(locale)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--cd-brand-hover)] hover:underline"><ArrowLeft className="size-4 rtl:rotate-180" />{c.back}</Link>
        <h1 className="font-editorial mt-5 max-w-5xl text-[clamp(2.35rem,5vw,4.35rem)] leading-[1.1] tracking-[-.035em] text-balance rtl:tracking-normal">{title}</h1>
        <p className="mt-6 max-w-[68ch] text-lg leading-8 text-[#5d4c53]">{lead}</p>
        {(locale === 'fr' || locale === 'en') && <div className="mt-5 text-sm text-[var(--cd-muted)]">
          {locale === 'fr' ? 'Équipe CramDesk · Mis à jour le ' : 'CramDesk team · Updated '}<time dateTime={guidesUpdated}>{locale === 'fr' ? '14 décembre 2026' : 'December 14, 2026'}</time>
        </div>}
      </header>
      <div className="grid items-start gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16 lg:py-12">
        <div className="max-w-[72ch]">
          {sections.map((section, index) => <section key={section.title} id={'part-' + index} className="mb-8 scroll-mt-24 border-b border-[var(--cd-line)] pb-8">
            <h2 className="font-editorial text-[2rem] leading-tight">{section.title}</h2>
            <div className="mt-4 text-[1.075rem] leading-8 text-[#514650]">{section.body}</div>
            {index === 0 && example && <aside className="mt-6 rounded-2xl border border-[var(--cd-line)] bg-white p-5 leading-7 sm:p-6">
              <strong>{example[0]}</strong><p className="mt-2">{example[1]}</p>
              <details className="group mt-2"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-[var(--cd-brand-hover)]">{example[2]}<ChevronDown className="size-4 group-open:rotate-180" /></summary>
                <p className="border-t border-[var(--cd-line)] pt-3">{example[3]}</p>
              </details>
            </aside>}
            {index === 0 && <div className="mt-5 lg:hidden">{action}</div>}
          </section>)}
          <aside className="border-s-[3px] border-[#ddaf76] bg-[#fff1dc] p-6 leading-7">{takeaway}</aside>
          {children}
        </div>
        <aside className="hidden lg:sticky lg:top-28 lg:block">
          <nav className="mb-6 hidden lg:block" aria-label={c.eyebrow}>
            {sections.map((section, index) => <a href={'#part-' + index} key={section.title} className="flex min-h-11 gap-3 border-b border-[var(--cd-line)] py-3 text-sm hover:underline"><span className="font-mono text-[var(--cd-muted)]">{String(index + 1).padStart(2, '0')}</span>{section.title.replace(/^\d+[.)、]\s*/u, '')}</a>)}
          </nav>
          <div className="hidden lg:block">{action}</div>
        </aside>
      </div>
      <div className="mb-6 lg:hidden">{action}</div>
      <Link href={related.href} className="inline-flex min-h-12 items-center gap-3 border-t border-[var(--cd-line)] pt-6 font-semibold text-[var(--cd-brand-hover)] hover:underline">{related.title}<ArrowRight className="size-4 shrink-0 rtl:rotate-180" /></Link>
    </article>
  </main>
}

export function BlogArticlePage({ locale, id }: { locale: StudyPdfLocale; id: BlogArticleId }) {
  const c = blogCopy[locale]
  const relatedId = BLOG_IDS.find(other => other !== id)!
  return <StudyArticle source={id} locale={locale} {...c.articles[id]} related={{ title: c.articles[relatedId].title, href: blogArticlePath(locale, relatedId) }} />
}
