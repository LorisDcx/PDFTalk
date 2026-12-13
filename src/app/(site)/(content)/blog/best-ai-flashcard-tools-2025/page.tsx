import { Metadata } from 'next'
import { StudyArticle } from '@/components/blog-pages'
import { LocalePreference } from '@/components/locale-preference'
import { ArticleJsonLd, FAQJsonLd, WebPageJsonLd } from '@/components/json-ld'

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: 'Best AI flashcard tools in 2025: speed, quizzes, and SRS | CramDesk',
  description: 'Ranking the best AI flashcard tools in 2025 for fast deck creation, quizzes, and spaced repetition. See when to use each tool.',
  keywords: ['ai flashcards', 'flashcard generator', 'quiz generator', 'spaced repetition 2025', 'best ai study tools'],
  openGraph: {
    title: 'Best AI flashcard tools in 2025',
    description: 'Top AI flashcard tools compared: speed, quizzes, SRS, and PDF handling.',
    url: 'https://www.cramdesk.com/blog/best-ai-flashcard-tools-2025',
  },
  alternates: {
    canonical: 'https://www.cramdesk.com/blog/best-ai-flashcard-tools-2025',
  },
}

const faqs = [
  {
    question: 'Can I create cards directly from a PDF?',
    answer: 'Yes. Choose a PDF with selectable text and check the generated cards against your notes.',
  },
  {
    question: 'Do these tools support spaced repetition?',
    answer: 'CramDesk includes quiz practice. Anki and RemNote support spaced repetition. Brainscape focuses on confidence-based reps.',
  },
  {
    question: 'Are there free options?',
    answer: 'Anki is free on desktop; some tools have free trials or limited tiers. CramDesk offers a free trial to start.',
  },
]

const picks = [
  {
    name: 'CramDesk',
    highlight: 'Turning a lecture PDF into study cards',
    bullets: [
      'Choose a PDF, then generate cards and quizzes',
      'Check answers against the source page',
      'Quiz practice from the same readable PDF',
    ],
  },
  {
    name: 'Anki',
    highlight: 'Best for offline + deep customization',
    bullets: ['Full SRS control', 'Add-ons ecosystem', 'Manual PDF handling'],
  },
  {
    name: 'Brainscape',
    highlight: 'Best mobile-first drilling',
    bullets: ['Confidence ratings', 'Great for vocab', 'Limited PDF ingestion'],
  },
  {
    name: 'Notion + add-ons',
    highlight: 'Best for collaborative notes',
    bullets: ['Linked notes', 'Team-friendly', 'Needs integrations for cards'],
  },
]

export default function BestAiFlashcardTools2025Page() {

  return (
    <>
      <WebPageJsonLd
        title="Best AI flashcard tools in 2025"
        description="Ranking the best AI flashcard tools in 2025 for fast deck creation, quizzes, and SRS."
        url="https://www.cramdesk.com/blog/best-ai-flashcard-tools-2025"
      />
      <ArticleJsonLd
        headline="Best AI flashcard tools in 2025"
        description="Top AI flashcard tools compared: speed, quizzes, SRS, and PDF handling."
        authorName="CramDesk Team"
        url="https://www.cramdesk.com/blog/best-ai-flashcard-tools-2025"
        image="https://www.cramdesk.com/og-image.png"
        keywords={['ai flashcards', 'flashcard generator', 'quiz generator']}
      />
      <FAQJsonLd faqs={faqs} />

      <LocalePreference locale="en" />
      <StudyArticle locale="en" title="Choosing a flashcard tool for your study routine"
        lead="A stack of lecture slides and a deck of vocabulary cards call for different tools. Here’s where to start with each."
        sections={picks.map(pick => ({ title: pick.name, body: <><p>{pick.highlight}</p><ul className="mt-3 list-disc ps-5">{pick.bullets.map(point => <li key={point}>{point}</li>)}</ul></> }))}
        takeaway="Try one chapter before moving a whole semester of notes. Check how easy it is to correct a card and find its source."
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
