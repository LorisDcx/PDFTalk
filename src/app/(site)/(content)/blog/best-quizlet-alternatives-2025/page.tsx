import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowDown, ArrowUpRight, ChevronDown } from 'lucide-react'
import { ArticleJsonLd, FAQJsonLd } from '@/components/json-ld'
import { LocalePreference } from '@/components/locale-preference'
import { GuideDemo, GuideUpload } from './guide-demo'
import styles from './guide.module.css'

const title = '5 Quizlet Alternatives in 2026: Free Study Websites Compared'
const description = 'Looking for study websites like Quizlet? Compare free flashcards, practice tests, PDF tools and offline study. Try a sample deck without signing up.'
const url = 'https://www.cramdesk.com/blog/best-quizlet-alternatives-2025'

export const metadata: Metadata = {
  title, description, robots: { index: true, follow: true },
  alternates: { canonical: url },
  openGraph: { type: 'article', title, description, locale: 'en_US', url, images: ['/og-image.png'] },
  twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
}

const tools = [
  { name: 'CramDesk', for: 'Turn lecture PDFs into study material', free: 'Free manual flashcards. PDF analysis has a 7-day trial.', href: '#study-pdf',
    note: 'Start with a lecture PDF, check the key ideas against the source, then create a deck or a quiz. Choose another tool if you need a large library of public sets.' },
  { name: 'Knowt', for: 'Practice tests from your own sets', free: 'Learn, tests and spaced repetition on your own sets. AI limits apply.', href: 'https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students',
    note: 'If you already have the terms and definitions for an exam, try a practice test first. Use Learn mode on the items you missed before creating more cards.' },
  { name: 'Anki', for: 'Long-term review and offline study', free: 'Free desktop app and web sync. The official iOS app is paid.', href: 'https://apps.ankiweb.net/',
    note: 'A good fit for a semester of anatomy or vocabulary. You can customize the cards and review schedule. Set aside time to learn the desktop app and build a deck.' },
  { name: 'RemNote', for: 'Writing notes and cards together', free: 'Unlimited notes and flashcards. Free PDF annotation is limited.', href: 'https://www.remnote.com/pricing',
    note: 'Turn definitions into questions while writing your notes. It works best if you want to keep a notebook alongside your cards and can invest time in organizing it.' },
  { name: 'Brainscape', for: 'Reviewing a set you made or received', free: 'Create and study your own or shared cards. Some content requires Pro.', href: 'https://www.brainscape.com/pricing',
    note: 'Use it for short, repeated sessions. Rate how confident you feel after revealing an answer so that weaker cards get more attention.' },
]

const faqs = [
  { question: 'Which websites like Quizlet are free?', answer: 'Knowt includes practice tests on your own sets. RemNote includes notes and flashcards. Brainscape lets you study cards you make or receive. Anki offers free desktop study and web sync. CramDesk has a free manual card maker and a separate trial for AI-generated study material.' },
  { question: 'Can I try flashcards without an account?', answer: 'Yes. Reveal the answers in the three-card example above or use the free flashcard maker to write your own questions. A CramDesk account is required to analyze a PDF.' },
  { question: 'Can I make a quiz from my lecture slides?', answer: 'Export your slides as a PDF with selectable text. In CramDesk, choose the PDF, confirm the import and open Quiz. Check the page cost before generating. You can also practice from a deck with at least four distinct answers without spending more pages.' },
  { question: 'What should I use for a test tomorrow?', answer: 'If your cards are already written, start with a practice test in Knowt. If the material is still in a PDF, create a short quiz in CramDesk and go back to the source for every answer you miss.' },
]

export default function QuizletGuide() {
  return <main className={styles.page} lang="en" dir="ltr">
    <LocalePreference locale="en" />
    <ArticleJsonLd headline={title} description={description} authorName="CramDesk" authorType="Organization" dateModified="2026-12-12" url={url} image="https://www.cramdesk.com/og-image.png" />
    <FAQJsonLd faqs={faqs} />
    <article>
      <header className={styles.hero}>
        <div>
          <div className={styles.byline}><Link href="/en/blog">Study guides</Link> · CramDesk team · <time dateTime="2026-12-12">Dec 12, 2026</time></div>
          <h1>5 Quizlet alternatives <em>worth trying</em></h1>
          <p className={styles.lead}>Looking for study websites like Quizlet? Try Knowt for free practice tests, Anki for spaced repetition, or CramDesk to turn your lecture PDFs into flashcards and quizzes.</p>
          <div className={styles.actions}>
            <GuideUpload placement="intro" />
            <a className={styles.jump} href="#compare">Compare all five <ArrowDown className="size-4" /></a>
          </div>
        </div>
        <GuideDemo />
      </header>

      <section id="compare" className={styles.section}>
        <h2>Which study site fits your routine?</h2>
        <p>We make CramDesk. This comparison separates free features from trials and links to each provider’s terms.</p>
        <div className={styles.table}>
          <div className={styles.labels} aria-hidden="true"><span>Website</span><span>Use it to</span><span>What’s free</span></div>
          {tools.map(tool => <div key={tool.name} className={styles.row}>
            <h3><a href={tool.href}>{tool.name} {tool.href.startsWith('https') && <ArrowUpRight className="size-4" aria-hidden />}</a></h3>
            <p>{tool.for}</p><p><strong className="md:hidden">Free access · </strong>{tool.free}</p>
          </div>)}
        </div>
        <p>Prefer to type your own cards? <Link href="/en/free-flashcards" className={styles.link}>Make a free deck without an account</Link>.</p>
      </section>

      <section className={styles.section}>
        <h2>How to choose a Quizlet alternative</h2>
        <div className={styles.notes}>{tools.map(tool => <div key={tool.name}>
          <h3>{tool.name}</h3><p>{tool.note}</p>
        </div>)}</div>
      </section>

      <section id="study-pdf" className={styles.end}>
        <div><h2>Have a PDF to study?</h2>
          <p>Pick one chapter. Read its summary, make five cards, then check every answer you missed against the original page.</p>
          <Link className={styles.link} href="/blog/how-to-turn-pdf-into-flashcards">See the PDF-to-flashcards walkthrough</Link>
        </div>
        <GuideUpload placement="end" />
      </section>

      <section className={styles.section}>
        <h2>Questions students ask</h2>
        {faqs.map(faq => <details key={faq.question}><summary>{faq.question}<ChevronDown className="size-5 shrink-0" /></summary><p>{faq.answer}</p></details>)}
      </section>
    </article>
  </main>
}
