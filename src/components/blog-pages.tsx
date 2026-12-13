import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import { blogArticlePath, blogCopy, blogIndexPath, BLOG_IDS, type BlogArticleId } from '@/lib/blog-content'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'

export function BlogIndex({ locale }: { locale: StudyPdfLocale }) {
  const c = blogCopy[locale]
  return <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[var(--cd-paper)] text-[var(--cd-ink)]">
    <div className="mx-auto max-w-[1216px] px-4 py-12 sm:px-8 sm:py-16">
      <p className="text-sm font-semibold text-[var(--cd-brand-hover)]">{c.eyebrow}</p>
      <h1 className="font-editorial mt-4 max-w-4xl text-5xl leading-[1.06] text-balance sm:text-6xl">{c.indexTitle}</h1>
      <p className="mt-6 mb-12 max-w-2xl text-lg leading-8 text-[#5d4c53]">{c.indexDescription}</p>
      {locale === 'en' && <Link href="/blog/best-quizlet-alternatives-2025" className="group mb-8 grid items-center gap-6 rounded-3xl bg-[#ffecdb] p-6 sm:grid-cols-[1fr_auto] sm:p-10">
        <div><p className="text-sm font-semibold">Study tools · Interactive guide</p>
          <h2 className="font-editorial mt-3 text-4xl leading-tight group-hover:text-[var(--cd-brand-hover)]">5 Quizlet alternatives for the way you study</h2>
          <p className="mt-3">Compare free features, try three flashcards and find a tool for your next exam.</p>
        </div><ArrowRight className="size-7" />
      </Link>}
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

const trial: Record<StudyPdfLocale, string> = {
  fr: '7 jours gratuits · Sans carte bancaire', en: '7 days free · No credit card required',
  de: '7 Tage kostenlos · Keine Kreditkarte nötig', it: '7 giorni gratis · Senza carta di credito',
  es: '7 días gratis · Sin tarjeta de crédito', pt: '7 dias grátis · Sem cartão de crédito',
  ja: '7日間無料 · クレジットカード不要', zh: '免费试用 7 天 · 无需信用卡', ar: '٧ أيام مجانًا · دون بطاقة ائتمان',
}

type ArticleProps = {
  locale: StudyPdfLocale
  title: string
  lead: string
  sections: readonly { title: string; body: ReactNode }[]
  takeaway: ReactNode
  related: { title: string; href: string }
  children?: ReactNode
}

export function StudyArticle({ locale, title, lead, sections, takeaway, related, children }: ArticleProps) {
  const c = blogCopy[locale]
  return <main lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-[var(--cd-paper)] text-[var(--cd-ink)]">
    <article className="mx-auto max-w-[1160px] px-4 pt-8 pb-16 [overflow-wrap:anywhere] sm:px-8 sm:pt-12">
      <header className="border-b border-[var(--cd-line)] pb-10">
        <Link href={blogIndexPath(locale)} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--cd-brand-hover)] hover:underline"><ArrowLeft className="size-4 rtl:rotate-180" />{c.back}</Link>
        <h1 className="font-editorial mt-5 max-w-5xl text-[clamp(2.35rem,5vw,4.35rem)] leading-[1.1] tracking-[-.035em] text-balance rtl:tracking-normal">{title}</h1>
        <p className="mt-6 max-w-[68ch] text-lg leading-8 text-[#5d4c53]">{lead}</p>
      </header>
      <div className="grid items-start gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16 lg:py-12">
        <div className="max-w-[72ch]">
          {sections.map((section, index) => <section key={section.title} id={'part-' + index} className="mb-8 scroll-mt-24 border-b border-[var(--cd-line)] pb-8">
            <h2 className="font-editorial text-[2rem] leading-tight">{section.title}</h2>
            <div className="mt-4 text-[1.075rem] leading-8 text-[#514650]">{section.body}</div>
          </section>)}
          <aside className="border-s-[3px] border-[#ddaf76] bg-[#fff1dc] p-6 leading-7">{takeaway}</aside>
          {children}
        </div>
        <aside className="lg:sticky lg:top-28">
          <nav className="mb-6 hidden lg:block" aria-label={c.eyebrow}>
            {sections.map((section, index) => <a href={'#part-' + index} key={section.title} className="flex min-h-11 gap-3 border-b border-[var(--cd-line)] py-3 text-sm hover:underline"><span className="font-mono text-[var(--cd-muted)]">{String(index + 1).padStart(2, '0')}</span>{section.title.replace(/^\d+[.)、]\s*/u, '')}</a>)}
          </nav>
          <Link href={`/signup?lang=${locale}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--cd-brand)] px-6 py-3 text-center font-semibold text-white hover:bg-[var(--cd-brand-hover)]">{c.tryTool}<ArrowRight className="size-4 shrink-0 rtl:rotate-180" /></Link>
          <p className="mt-3 text-sm leading-6 text-[#5d4c53]">{trial[locale]}</p>
        </aside>
      </div>
      <Link href={related.href} className="inline-flex min-h-12 items-center gap-3 border-t border-[var(--cd-line)] pt-6 font-semibold text-[var(--cd-brand-hover)] hover:underline">{related.title}<ArrowRight className="size-4 shrink-0 rtl:rotate-180" /></Link>
    </article>
  </main>
}

export function BlogArticlePage({ locale, id }: { locale: StudyPdfLocale; id: BlogArticleId }) {
  const c = blogCopy[locale]
  const relatedId = BLOG_IDS.find(other => other !== id)!
  return <StudyArticle locale={locale} {...c.articles[id]} related={{ title: c.articles[relatedId].title, href: blogArticlePath(locale, relatedId) }} />
}
