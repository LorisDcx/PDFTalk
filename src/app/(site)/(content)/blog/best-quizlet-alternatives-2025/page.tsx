import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, ChevronDown, ArrowDown } from 'lucide-react'
import { ArticleJsonLd, FAQJsonLd } from '@/components/json-ld'
import { LocalePreference } from '@/components/locale-preference'
import { GuideDemo, GuideUpload } from './guide-demo'
import styles from './guide.module.css'

const title = '5 Quizlet Alternatives in 2026: Free Study Websites Compared'
const description = 'Compare 5 study websites like Quizlet. See which tools offer free practice tests, spaced repetition or PDF flashcards. Try three cards without an account.'
const url = 'https://www.cramdesk.com/blog/best-quizlet-alternatives-2025'

export const metadata: Metadata = {
  title, description, robots: { index: true, follow: true },
  alternates: { canonical: url },
  openGraph: { type: 'article', title, description, locale: 'en_US', url, images: ['/og-image.png'] },
  twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
}

const tools = [
  { name: 'CramDesk', for: 'Turning lecture slides into a quiz', free: 'Manual cards are free. PDF tools have a 7-day free trial, no credit card required.', href: '#study-pdf',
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
  { question: 'Does CramDesk ask for a credit card?', answer: 'No. Sign up for a seven-day free trial without entering payment details. The trial includes 200 pages of daily usage. You’ll see the page cost before you generate study materials. You can also write your own flashcards for free without an account.' },
  { question: 'Which websites like Quizlet are free?', answer: 'Knowt includes practice tests on your own sets. RemNote includes notes and flashcards. Brainscape lets you study cards you make or receive. Anki offers free desktop study and web sync. CramDesk has a free manual card maker and a separate trial for AI-generated study material.' },
  { question: 'Can I try flashcards without an account?', answer: 'Yes. Reveal the answers in the three-card example above or use the free flashcard maker to write your own questions. A CramDesk account is required to analyze a PDF.' },
  { question: 'Can I make a quiz from my lecture slides?', answer: 'Export your slides as a PDF with selectable text. In CramDesk, choose the PDF, confirm the import and open Quiz. Check the page cost before generating. You can also practice from a deck with at least four distinct answers without spending more pages.' },
  { question: 'What should I use for a test tomorrow?', answer: 'If your cards are already written, start with a practice test in Knowt. If the material is still in a PDF, create a short quiz in CramDesk and go back to the source for every answer you miss.' },
]

export default function QuizletGuide() {
  return <main className={styles.page} lang="en" dir="ltr">
    <LocalePreference locale="en" />
    <ArticleJsonLd headline={title} description={description} authorName="CramDesk" authorType="Organization" dateModified="2026-12-13" url={url} image="https://www.cramdesk.com/og-image.png" />
    <FAQJsonLd faqs={faqs} />
    <article>
      <header className={styles.hero}>
        <div>
          <div className={styles.byline}><Link href="/en/blog">Study guides</Link><span>/</span> Flashcards</div>
          <h1>5 Quizlet alternatives <em>for the way you study</em></h1>
          <p className={styles.lead}>Already have flashcards? Try Knowt for free practice tests or Anki for spaced repetition. Still staring at lecture slides? CramDesk turns your PDF into cards you can check against the original page.</p>
          <GuideUpload placement="intro" />
        </div>
        <GuideDemo />
      </header>
      <div className={styles.credit}>
        <span>By the CramDesk team</span>
        <time dateTime="2026-12-13">Updated December 13, 2026</time>
      </div>

      <section id="compare" className={styles.section}>
        <h2>Which websites like Quizlet are free?</h2>
        <p>All five let you study for free in some form. The difference is what you can do before you hit a limit. We make CramDesk and used each provider’s published plan details for this comparison.</p>
        <div className={styles.table} role="table" aria-label="Study sites and free features">
          <div className={styles.labels} role="row"><span role="columnheader">Website</span><span role="columnheader">Best for</span><span role="columnheader">What’s free</span></div>
          {tools.map(tool => <div key={tool.name} className={styles.row} role="row">
            <div role="rowheader"><a href={'#' + tool.name.toLowerCase()}>{tool.name} <ArrowDown className="size-4" aria-hidden /></a></div>
            <p role="cell">{tool.for}</p><p role="cell"><strong className="md:hidden">Free access · </strong>{tool.free}</p>
          </div>)}
        </div>
        <p>Prefer to type your own cards? <Link href="/en/free-flashcards" className={styles.link}>Make a free deck without an account</Link>.</p>
      </section>

      <section className={styles.reading}>
        <nav aria-label="In this article">
          <strong>In this guide</strong>
          <a href="#compare">Free features</a>
          {tools.map(tool => <a href={'#' + tool.name.toLowerCase()} key={tool.name}>{tool.name}</a>)}
          <a href="#questions">Common questions</a>
        </nav>
        <div>
          <h2>How to choose a Quizlet alternative</h2>
          <p>Imagine you have a biology test on Friday. You’ve got a chapter on photosynthesis, an hour tonight and ten minutes on the bus tomorrow. What would you like to have ready when you get on that bus?</p>
          {tools.map((tool, i) => <section key={tool.name} id={tool.name.toLowerCase()} className={styles.review}>
            <h3><span>0{i + 1}</span> {tool.name}</h3>
            <p>{tool.note}</p>
            {i === 0 && <figure className={styles.example}>
              <figcaption>One sentence from your notes</figcaption>
              <blockquote>“Plants use light energy to make sugars from water and carbon dioxide.”</blockquote>
              <figcaption>Two questions to take on the bus</figcaption>
              <ol><li>What supplies the energy for photosynthesis?</li><li>What two raw materials does a plant use to make sugar?</li></ol>
            </figure>}
            <p>{[
              'If you guessed “oxygen” for the second question, open the source and find the two inputs. You now know exactly which distinction to revisit tomorrow.',
              'For this test, build a set of inputs and outputs, then try it in both directions. Check the free AI allowance before relying on an automatic import.',
              'Make a card for every pair you confuse. A daily review habit pays off across a semester. For a single test tomorrow, setting up a new system can eat into your study time.',
              'Nest a question about chlorophyll under your heading for chloroplasts. The link to the surrounding notes helps when a one-line answer loses its meaning. The free plan covers three annotated PDFs.',
              'After answering, rate how sure you were. A lucky guess about carbon dioxide deserves another pass even if you got it right. Check access before choosing a ready-made class.',
            ][i]}</p>
            <a className={styles.link} href={tool.href}>{i ? `Check ${tool.name}’s free features` : 'Try a lecture PDF'} {i ? <ArrowUpRight className="size-4" /> : <ArrowDown className="size-4" />}</a>
          </section>)}
        </div>
      </section>

      <section id="study-pdf" className={styles.end}>
        <div><h2>Make your first deck from a PDF</h2>
          <p>Pick one chapter. Read its summary, make five cards, then check every answer you missed against the original page.</p>
          <Link className={styles.link} href="/blog/how-to-turn-pdf-into-flashcards">See the PDF-to-flashcards walkthrough</Link>
        </div>
        <GuideUpload placement="end" />
      </section>

      <section id="questions" className={styles.section}>
        <h2>Questions students ask</h2>
        {faqs.map(faq => <details key={faq.question}><summary>{faq.question}<ChevronDown className="size-5 shrink-0" /></summary><p>{faq.answer}</p></details>)}
      </section>
    </article>
  </main>
}
