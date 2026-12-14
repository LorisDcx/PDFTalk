import type { Metadata } from 'next'
import { StudyArticle } from '@/components/blog-pages'
import { LocalePreference } from '@/components/locale-preference'
import { ArticleJsonLd } from '@/components/json-ld'
import { pdfCardsPath, generatorsPath, guidesUpdated } from '@/lib/study-guides'

const title = 'How to turn a PDF into flashcards and check your answers'
const description = 'Make a five-card practice deck from one chapter. Find the original passage, correct a weak question and turn your cards into a quiz in CramDesk.'
const url = 'https://www.cramdesk.com' + pdfCardsPath
export const metadata: Metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { type: 'article', title, description, url, locale: 'en_US', modifiedTime: guidesUpdated, images: ['/og-image.png'] },
  twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
}

const sections = [
  { title: 'Start with one readable chapter', body: <>
    <p>Try selecting a sentence in the PDF and pasting it into a blank note. If the words disappear or come out in the wrong order, use a text export or run optical character recognition on the scan first.</p>
    <p className="mt-3">Choose a PDF up to 20 MB. If you are new to CramDesk, create an account to start the seven-day trial without a credit card. Check the page cost before confirming your import.</p>
  </> },
  { title: 'Open Flashcards inside the document', body: <>
    <p>Open Documents, choose My PDFs and select your chapter. Check the study notes against the original. Open Flashcards, choose a small set and review the cost before you generate it. For your first pass, aim for five questions about concepts you often confuse.</p>
    <blockquote className="mt-5 border-s-2 border-[var(--cd-brand)] ps-5 italic">“A straight line has equation y = 2x + 3. What does 2 tell you?”</blockquote>
    <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-[var(--cd-brand-hover)]">Reveal the example answer</summary>
      <p>When x increases by one, y increases by two. Check it with two points. At x = 0, y = 3. At x = 1, y = 5. The difference is two.</p>
    </details>
  </> },
  { title: 'Investigate the first card you miss', body: 'If you answered “the starting height”, go back to the graph in the PDF. Select its page in the CramDesk toolbar. In the tutor panel, choose Voice or Text and ask “Why does the graph cross the vertical axis at three?” Check the explanation against the graph.' },
  { title: 'Use your deck as a quiz', body: 'With at least four distinct answers, you can practise a quiz from your cards without spending more pages. If the answers are too similar, keep practising with the deck. To come back tomorrow, open Flashcards in the main menu and choose the document.' },
]

export default function PdfFlashcards() {
  return <>
    <LocalePreference locale="en" />
    <ArticleJsonLd headline={title} description={description} authorName="CramDesk" authorType="Organization" dateModified={guidesUpdated} url={url} image="https://www.cramdesk.com/og-image.png" />
    <StudyArticle source="pdf-flashcards" locale="en" title={title}
      lead="Take one page of maths notes and try a question about a line on a graph. You’ll see how to get from a PDF to a small practice deck, then use a wrong answer to decide what to study next."
      sections={sections} takeaway="Before you add more cards, explain one answer without looking at the PDF. If you need a hint, open the original example and try it with different numbers."
      related={{ title: 'Compare three AI flashcard generators for PDFs', href: generatorsPath }} />
  </>
}
