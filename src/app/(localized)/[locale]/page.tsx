import { StudyPricing, TopicExample } from '@/components/study-offer'
import { studyOffer } from '@/lib/study-offer-copy'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { LocalePreference } from '@/components/locale-preference'
import { FAQJsonLd } from '@/components/json-ld'
import { WorkshopHero } from '@/components/workshop-hero'
import { WorkshopTools } from '@/components/workshop-tools'
import { workshopCopy } from '@/lib/workshop-copy'
import { PublicSiteHeader } from '@/components/public-site-header'
import { landingExperienceCopy } from '@/lib/landing-experience-locales'
import { localizedLandings, SEO_LOCALES, languageAlternates, type SeoLocale } from '@/lib/seo-locales'
import { studyPdfPath } from '@/lib/study-pdf-locales'
import { pdfHubPath } from '@/lib/pdf-tool-locales'
import { blogCopy, blogIndexPath } from '@/lib/blog-content'
import { curatedDeckCopy, freeFlashcardsPath } from '@/lib/curated-decks'

const baseUrl = 'https://www.cramdesk.com'
function isSeoLocale(value: string): value is SeoLocale { return SEO_LOCALES.includes(value as SeoLocale) }
export function generateStaticParams() { return SEO_LOCALES.map(locale => ({ locale })) }

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  if (!isSeoLocale(locale)) return {}
  const content = localizedLandings[locale]
  const path = `/${locale}`
  const openGraphLocale: Record<SeoLocale, string> = { en: 'en_US', es: 'es_ES', de: 'de_DE', it: 'it_IT', pt: 'pt_PT', zh: 'zh_CN', ja: 'ja_JP', ar: 'ar_SA' }
  return {
    title: content.title, description: content.description,
    alternates: { canonical: path, languages: languageAlternates },
    openGraph: { type: 'website', locale: openGraphLocale[locale], url: `${baseUrl}${path}`, siteName: 'CramDesk', title: content.title, description: content.description, images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'CramDesk study workspace' }] },
    twitter: { card: 'summary_large_image', title: content.title, description: content.description, images: ['/og-image.png'] },
    robots: { index: true, follow: true },
  }
}

export default async function LocalizedHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  if (!isSeoLocale(locale)) notFound()
  const content = localizedLandings[locale]
  const copy = landingExperienceCopy[locale]
  const rtl = locale === 'ar'
  const display = rtl ? 'font-semibold' : 'font-editorial'
  const faq = [...content.faqs, ...(locale === 'en' ? [
    { question: 'What does the free trial include?', answer: 'You get 7 days and an allowance of 200 pages per day. No credit card is required. Check the page cost before confirming an import.' },
    { question: 'Can I ask about one page of my PDF?', answer: studyOffer.en.tutor + ' Select a page using the CramDesk toolbar and ask for an explanation.' },
    { question: 'Where are my courses saved?', answer: 'Open Documents and select My courses. Lessons stay in this browser for your account and the language you used.' },
  ] : []), { question: copy.faq.cancelQuestion, answer: copy.faq.cancelAnswer }]
  const pdfHub = pdfHubPath(locale)

  return <>
    <LocalePreference locale={locale} />
    <FAQJsonLd faqs={faq} />
    <PublicSiteHeader locale={locale} />
    <main lang={locale} dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen overflow-hidden bg-[#fffaf5] text-[#33252b]">
      <WorkshopHero locale={locale} copy={workshopCopy(locale)} />
      <div id="how-it-works"><TopicExample locale={locale} /></div>
      <WorkshopTools locale={locale} />
      <StudyPricing locale={locale} />

      <section className="px-5 py-12 sm:px-8 lg:py-16" aria-labelledby="faq-title"><div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-20"><div><p className="mb-5 text-[11px] font-bold uppercase tracking-[.23em] text-[#b45438]">{content.faqTitle}</p><h2 id="faq-title" className={`${display} text-4xl leading-[1.08] tracking-[-.035em] sm:text-5xl`}>{copy.faq.first} <span className="italic text-[#c25334]">{copy.faq.accent}</span></h2></div><div className="space-y-3">{faq.map(item => <details key={item.question} className="group rounded-[1.2rem] border border-[#ebe2e9] bg-white p-5 sm:p-6"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[var(--cd-ink)] marker:hidden sm:text-base">{item.question}<span aria-hidden="true" className="text-2xl font-light text-[#c25334] transition group-open:rotate-45">+</span></summary><p className="mt-4 max-w-xl text-base leading-7 text-[var(--cd-muted)]">{item.answer}</p></details>)}</div></div></section>
    </main>
    <footer lang={locale} dir={rtl ? 'rtl' : 'ltr'} className="border-t border-[#f0dfd5] bg-white px-5 py-12 text-sm text-[#807581] sm:px-8"><div className="mx-auto grid max-w-6xl gap-9 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]"><div><Link href={`/${locale}`} dir="ltr" className="font-editorial text-3xl text-[#33252b]">CramDesk<span className="text-[#d05a39]">.</span></Link><p className="mt-3 max-w-sm leading-6">{copy.footer.description}</p></div><div><p className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-[#493b3e]">{copy.footer.explore}</p><nav className="flex flex-col gap-2"><Link href="#studio" className="hover:text-[#b84432]">{copy.footer.studio}</Link><Link href={pdfHub} className="hover:text-[#b84432]">{copy.footer.tools}</Link><Link href={blogIndexPath(locale)} className="hover:text-[#b84432]">{blogCopy[locale].eyebrow}</Link><Link href={freeFlashcardsPath(locale)} className="hover:text-[#b84432]">{curatedDeckCopy[locale].title}</Link><Link href={studyPdfPath(locale)} className="hover:text-[#b84432]">{copy.footer.inspect}</Link><Link href="#pricing" className="hover:text-[#b84432]">{copy.footer.pricing}</Link></nav></div><div><p className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-[#493b3e]">CramDesk</p><nav className="flex flex-col gap-2"><Link href="/privacy" className="hover:text-[#b84432]">{copy.footer.privacy}</Link><Link href="/terms" className="hover:text-[#b84432]">{copy.footer.terms}</Link><Link href="/contact" className="hover:text-[#b84432]">{copy.footer.contact}</Link><a href="https://www.3h36agency.fr/realisations/cramdesk" target="_blank" rel="noopener noreferrer" className="hover:text-[#b84432]">3h36 Agency</a></nav></div></div><div className="mx-auto mt-10 max-w-6xl border-t border-[#f3e3da] pt-6 text-xs">© {new Date().getFullYear()} CramDesk</div></footer>
  </>
}
