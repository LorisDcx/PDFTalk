import type { Metadata } from 'next'
import Link from 'next/link'
import { StudyArticle } from '@/components/blog-pages'
import { LocalePreference } from '@/components/locale-preference'
import { ArticleJsonLd } from '@/components/json-ld'
import { generatorsPath, pdfCardsPath, guidesUpdated, quizletPaths } from '@/lib/study-guides'

const title = 'AI flashcard generators for PDFs in 2026: 3 tools compared'
const description = 'Compare CramDesk, Knowt and RemNote for PDF study. See how each handles your notes and try three checks for inaccurate AI flashcards.'
const url = 'https://www.cramdesk.com' + generatorsPath

export const metadata: Metadata = {
  title, description, robots: { index: true, follow: true },
  alternates: { canonical: url },
  openGraph: { type: 'article', title, description, url, locale: 'en_US', modifiedTime: guidesUpdated, images: ['/og-image.png'] },
  twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
}

const link = 'font-semibold text-[var(--cd-brand-hover)] underline underline-offset-4'
const sections = [
  { title: 'What does a useful AI flashcard look like?', body: <>
    <p>Suppose your notes say, “Of the 40 students who returned the survey, 30 took the bus.” A generator might give you a convincing question with a misleading answer.</p>
    <div className="mt-5 rounded-2xl border border-[var(--cd-line)] bg-white p-5">
      <p className="font-semibold">What percentage of the school takes the bus?</p>
      <p className="mt-1">75%.</p>
      <details className="mt-3"><summary className={'min-h-11 cursor-pointer py-2 ' + link}>Can you spot the mistake?</summary>
        <p>Only the 40 respondents are represented. Ask “What fraction of survey respondents took the bus?” The answer is 30 out of 40, or 75%. The total school population is unknown.</p>
      </details>
    </div>
    <p className="mt-5">Check three things before you keep a card. Does it ask one question? Can you point to evidence on the page? Did the answer preserve the original units, group and conditions?</p>
  </> },
  { title: 'CramDesk for checking a card against the PDF', body: <>
    <p>We build CramDesk. This comparison uses published features and limits. It does not rank the tools by accuracy or speed.</p>
    <p className="mt-3">Import a chapter with selectable text and open Flashcards in your document. Generate a small deck. If a number looks suspicious, open the PDF, select the page in the CramDesk toolbar and ask the tutor which group the number refers to. On a wide screen you can read the original beside the answer.</p>
    <p className="mt-3">PDF generation uses a page allowance during the seven-day trial. No card is required to sign up. <Link className={link} href={pdfCardsPath}>Follow the PDF walkthrough</Link>.</p>
  </> },
  { title: 'Knowt for turning files into a practice test', body: <>
    <p>Knowt’s AI Summarizers can create flashcards or notes from a file. If you already have cards, you can practise with a test on your own set for free. AI generation has separate limits, so check the remaining allowance before uploading every chapter.</p>
    <p className="mt-3"><a className={link} href="https://help.knowt.com/en/articles/10305785-how-do-i-use-the-ai-summarizers">Knowt file guide</a> · <a className={link} href="https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students">Free plan limits</a></p>
  </> },
  { title: 'RemNote for learning a chapter section by section', body: <>
    <p>RemNote’s tutor can take you through the sections of a PDF. Use the flashcards for a single section when you want to check one topic before moving on. If you mainly want a notebook, the free plan includes unlimited notes and cards and three annotated PDFs. Check AI credits separately.</p>
    <p className="mt-3"><a className={link} href="https://help.remnote.com/en/articles/15724936-tutoring-sessions-with-remy">RemNote tutoring guide</a> · <a className={link} href="https://www.remnote.com/pricing">Plan details</a></p>
  </> },
]

export default function AiFlashcards() {
  return <>
    <LocalePreference locale="en" />
    <ArticleJsonLd headline={title} description={description} authorName="CramDesk" authorType="Organization" dateModified={guidesUpdated} url={url} image="https://www.cramdesk.com/og-image.png" />
    <StudyArticle source="ai-flashcards" locale="en" title={title}
      lead="A generator can get the arithmetic right and still teach you the wrong answer. Try this one-card check, then choose a tool for checking sources, taking practice tests or working through a chapter."
      sections={sections} takeaway="Compare tools with the same two pages. Keep the one that makes it easiest to find and fix a misleading question before you memorise it."
      related={{ title: 'Compare five free and trial-based Quizlet alternatives', href: quizletPaths.en }} />
  </>
}
