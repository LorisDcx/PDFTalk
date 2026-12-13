import { Metadata } from 'next'
import { StudyArticle } from '@/components/blog-pages'
import { LocalePreference } from '@/components/locale-preference'
import { ArticleJsonLd, FAQJsonLd, WebPageJsonLd } from '@/components/json-ld'

export const metadata: Metadata = {
  title: 'How to turn a readable PDF into flashcards | CramDesk',
  description: 'A practical guide to making flashcards and quizzes from a PDF with selectable text, including how to check AI-generated cards against the source.',
  keywords: ['pdf to flashcards', 'ai flashcards', 'convert pdf to quiz', 'study faster pdf', 'cramdesk guide'],
  openGraph: {
    title: 'How to turn a PDF into flashcards in minutes',
    description: 'Learn how to turn a readable PDF into flashcards and quizzes, then verify each card against your course.',
    url: 'https://www.cramdesk.com/blog/how-to-turn-pdf-into-flashcards',
  },
  alternates: {
    canonical: 'https://www.cramdesk.com/blog/how-to-turn-pdf-into-flashcards',
  },
}

const faqs = [
  {
    question: 'Can I use any PDF format?',
    answer: 'Use a PDF with selectable text. Image-only scans need OCR before CramDesk can analyze their contents.',
  },
  {
    question: 'Do I need to clean the PDF first?',
    answer: 'If the PDF is readable (not scanned), no. For scans, use OCR first to improve accuracy.',
  },
  {
    question: 'Can I export the flashcards?',
    answer: 'You can study in-app, replay quizzes, and export CSV if needed.',
  },
]

const steps = [
  {
    title: 'Upload your PDF',
    desc: 'Choose a PDF with selectable text. Check the extracted content carefully if your course has columns or tables.',
  },
  {
    title: 'Generate flashcards & quizzes',
    desc: 'AI extracts key terms, definitions, and creates recall questions automatically.',
  },
  {
    title: 'Review & iterate',
    desc: 'Review the generated answers against your course, replay a quiz, and export your cards as CSV if needed.',
  },
]

const tips = [
  'Chunk large PDFs by chapter to stay focused and get faster results.',
  'Check each generated answer against the quoted passage from the PDF.',
  'Use quiz mode to find concepts you need to review again.',
]

export default function HowToPdfFlashcardsPage() {
  return (
    <>
      <WebPageJsonLd
        title="How to turn a PDF into flashcards in minutes"
        description="Step-by-step guide to create flashcards and quizzes from a PDF with selectable text."
        url="https://www.cramdesk.com/blog/how-to-turn-pdf-into-flashcards"
      />
      <ArticleJsonLd
        headline="How to turn a PDF into flashcards in minutes"
        description="Step-by-step guide to create flashcards and quizzes from a PDF with selectable text."
        authorName="CramDesk Team"
        url="https://www.cramdesk.com/blog/how-to-turn-pdf-into-flashcards"
        image="https://www.cramdesk.com/og-image.png"
        keywords={['pdf to flashcards', 'ai flashcards', 'quiz from pdf']}
      />
      <FAQJsonLd faqs={faqs} />

      <LocalePreference locale="en" />
      <StudyArticle locale="en" title="How to turn a PDF into flashcards"
        lead="Start with a chapter you can read in one sitting. By the end of this guide, you’ll have a small deck of questions you can check against your own notes."
        sections={steps.map(step => ({ title: step.title, body: step.desc }))}
        takeaway={<ul className="list-disc space-y-2 ps-4">{tips.map(tip => <li key={tip}>{tip}</li>)}</ul>}
        related={{ title: 'Compare five Quizlet alternatives', href: '/blog/best-quizlet-alternatives-2025' }}>
        <h2 className="font-editorial mt-10 text-3xl">Common questions</h2>
        {faqs.map(faq => <details className="border-b border-[var(--cd-line)] py-4" key={faq.question}>
          <summary className="cursor-pointer py-3 font-semibold">{faq.question}</summary>
          <p className="leading-7">{faq.answer}</p>
        </details>)}
      </StudyArticle>
    </>
  )
}
