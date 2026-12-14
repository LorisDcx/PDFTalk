import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, ChevronDown, ArrowDown, ArrowRight } from 'lucide-react'
import { ArticleJsonLd, FAQJsonLd } from '@/components/json-ld'
import { LocalePreference } from '@/components/locale-preference'
import { quizletPaths, quizletLanguages, guidesUpdated, generatorsPath, pdfCardsPath } from '@/lib/study-guides'
import { freeFlashcardsPath } from '@/lib/curated-decks'
import { blogArticlePath, blogIndexPath } from '@/lib/blog-content'
import { GuideDemo, GuideUpload } from './guide-demo'
import styles from './guide.module.css'

type Lang = 'fr' | 'en'
const headlines = {
  en: '5 Quizlet alternatives in 2026: which study sites are free?',
  fr: '5 alternatives à Quizlet en 2026, que peut-on faire gratuitement ?',
}
const descriptions = {
  en: 'Compare five study websites like Quizlet for free practice tests, flashcards and spaced repetition. Try three cards without signing up and check the free limits.',
  fr: 'Compare cinq sites comme Quizlet pour créer des flashcards, te tester et réviser un PDF. Vérifie les limites gratuites et essaie trois cartes sans compte.',
}
export function guideMetadata(locale: Lang): Metadata {
  const title = headlines[locale]
  const description = descriptions[locale]
  const url = 'https://www.cramdesk.com' + quizletPaths[locale]
  return {
    title, description, robots: { index: true, follow: true },
    alternates: { canonical: url, languages: quizletLanguages },
    openGraph: { type: 'article', title, description, locale: locale === 'fr' ? 'fr_FR' : 'en_US', url, images: ['/og-image.png'], modifiedTime: guidesUpdated },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
  }
}

const english = [
  { name: 'CramDesk', for: 'Turning lecture slides into a quiz', free: 'Write your own cards for free without an account. PDF generation has a 7-day trial.', href: '#study-pdf',
    note: 'Start with a lecture PDF, check the key ideas against the source, then create a deck or a quiz. Choose another tool if you need a large library of public sets.' },
  { name: 'Knowt', for: 'Practice tests from your own sets', free: 'Learn, tests and spaced repetition on your own sets. AI limits apply.', href: 'https://help.knowt.com/en/articles/16905163-what-s-included-in-the-free-plan-for-students',
    note: 'If you already have the terms and definitions for an exam, try a practice test first. Use Learn mode on the items you missed before creating more cards.' },
  { name: 'Anki', for: 'Long-term review and offline study', free: 'Free desktop app and web sync. The official iOS app is paid.', href: 'https://apps.ankiweb.net/',
    note: 'A good fit for a semester of anatomy or vocabulary. You can customize the cards and review schedule. Set aside time to learn the desktop app and build a deck.' },
  { name: 'RemNote', for: 'Writing notes and cards together', free: 'Unlimited notes and cards, plus annotations on three PDFs.', href: 'https://www.remnote.com/pricing',
    note: 'Turn definitions into questions while writing your notes. It works best if you want to keep a notebook alongside your cards and can invest time in organizing it.' },
  { name: 'Brainscape', for: 'Reviewing a set you made or received', free: 'Make, share and study your own cards. Some ready-made content requires Pro.', href: 'https://www.brainscape.com/pricing',
    note: 'Use it for short, repeated sessions. Rate how confident you feel after revealing an answer so that weaker cards get more attention.' },
]

const englishFaqs = [
  { question: 'Does CramDesk ask for a credit card?', answer: 'No. Sign up for a seven-day free trial without entering payment details. The trial includes 200 pages of daily usage. You’ll see the page cost before you generate study materials. You can also write your own flashcards for free without an account.' },
  { question: 'Which websites like Quizlet are free?', answer: 'Knowt includes practice tests on your own sets. RemNote includes notes and flashcards. Brainscape lets you create and study your own cards. Anki offers free desktop study and web sync. CramDesk has a free manual card maker and a separate trial for AI-generated study material.' },
  { question: 'Can I try flashcards without an account?', answer: 'Yes. Reveal the answers in the three-card example above or use the free flashcard maker to write your own questions. A CramDesk account is required to analyze a PDF.' },
  { question: 'Can I make a quiz from my lecture slides?', answer: 'Export your slides as a PDF with selectable text. In CramDesk, choose the PDF, confirm the import and open Quiz. Check the page cost before generating. You can also practice from a deck with at least four distinct answers without spending more pages.' },
  { question: 'What should I use for a test tomorrow?', answer: 'If your cards are already written, start with a practice test in Knowt. If the material is still in a PDF, create a short quiz in CramDesk and go back to the source for every answer you miss.' },
]

const french = [
  { for: 'Comprendre un cours en PDF', free: 'Cartes manuelles gratuites sans compte. Essai de 7 jours pour les générations depuis un PDF.',
    note: 'Si ton point de départ est un chapitre de cours, importe le PDF et vérifie la fiche avant de créer tes cartes. Tu peux demander une explication au professeur, à l’écrit ou à l’oral. Pour parcourir des milliers de listes déjà prêtes, commence plutôt par Knowt.' },
  { for: 'Passer un test sur tes propres listes', free: 'Tests, mode Learn et répétition espacée sur tes listes. Les fonctions IA sont limitées.',
    note: 'Tu connais déjà les définitions du contrôle ? Lance un test sur ta liste et concentre la suite de ta séance sur les erreurs. Tu peux aussi chercher une liste publique, puis vérifier qu’elle couvre les notions vues en classe.' },
  { for: 'Réviser sur plusieurs mois', free: 'Application de bureau et synchronisation AnkiWeb gratuites. Application officielle payante sur iOS.',
    note: 'Anki convient aux matières où les notions s’accumulent, comme les langues. Tu indiques si la réponse était difficile à retrouver et le logiciel planifie la prochaine révision.' },
  { for: 'Créer des cartes dans tes notes', free: 'Notes et flashcards illimitées. Annotation de trois PDF incluse.',
    note: 'Tu peux écrire ta question sous le titre du cours et garder son contexte. C’est utile quand une définition change légèrement de sens d’un chapitre à l’autre.' },
  { for: 'Travailler les réponses hésitantes', free: 'Création, partage et révision de tes propres cartes. Certains contenus préparés nécessitent Pro.',
    note: 'Après chaque carte, indique ton degré de confiance. Deux réponses justes peuvent mériter un rythme de révision différent si tu as deviné la seconde.' },
]
const frenchFaqs = [
  { question: 'Quel site comme Quizlet est gratuit sans carte bancaire ?', answer: 'Tu peux créer tes propres flashcards sans compte sur CramDesk. Knowt propose des tests gratuits sur tes listes. Anki est gratuit sur ordinateur. Les fonctions IA de CramDesk ont un essai séparé de sept jours, sans carte bancaire, avec 200 pages de quota par jour.' },
  { question: 'Je révise pour demain. Par quoi commencer ?', answer: 'Si tu as déjà des cartes, fais un premier test dans Knowt et retravaille les erreurs. Si tu as seulement un cours, choisis un chapitre court, prépare cinq questions et justifie chaque réponse avec un passage précis.' },
  { question: 'Peut-on créer des cartes à partir de diapositives ?', answer: 'Exporte les diapositives au format PDF et vérifie que le texte est sélectionnable. Confirme l’import dans CramDesk, ouvre Flashcards et vérifie le coût en pages avant de générer les cartes.' },
  { question: 'Où retrouver les cartes et les leçons ?', answer: 'Ouvre Flashcards pour réviser tes cartes enregistrées. Les leçons sont dans Documents, puis Mes parcours, dans le navigateur et la langue où tu les as créées.' },
]
const applications = {
  fr: [
    'Si tu réponds « oxygène » à la seconde question, reviens au passage et souligne les deux matières premières. Demande ensuite au professeur pourquoi l’oxygène ne figure pas dans cette liste.',
    'Pour ce contrôle, crée une série sur les entrées et les produits de la photosynthèse. Essaie ensuite de retrouver chaque mot à partir de sa définition.',
    'Fais une carte par paire de notions que tu confonds. Si l’épreuve a lieu demain, prévois le temps de configurer le logiciel avant de transférer toutes tes listes.',
    'Place une carte sur la chlorophylle sous ton paragraphe sur les chloroplastes. Tu retrouveras le lien entre le pigment et la structure qui le contient.',
    'Une réponse correcte obtenue au hasard reste fragile. Donne-lui une note de confiance faible pour la retravailler.',
  ],
  en: [
    'If you guessed “oxygen” for the second question, open the source and find the two inputs. In Documents, select the page on the CramDesk toolbar and ask your tutor to explain the difference by voice or text.',
    'For this test, build a set of inputs and outputs, then try it in both directions. Check the free AI allowance before relying on an automatic import.',
    'Make a card for every pair you confuse. Allow time to learn the desktop app before moving a semester of notes, especially if your test is tomorrow.',
    'Nest a question about chlorophyll under your heading for chloroplasts. The link to the surrounding notes helps when a one-line answer loses its meaning.',
    'A lucky guess about carbon dioxide deserves another pass even if you got it right. Give it a low confidence rating and check access before choosing a ready-made class.',
  ],
}

export function QuizletGuide({ locale }: { locale: Lang }) {
  const fr = locale === 'fr'
  const faqs = fr ? frenchFaqs : englishFaqs
  const tools = english.map((tool, i) => fr ? { ...tool, ...french[i] } : tool)
  const url = 'https://www.cramdesk.com' + quizletPaths[locale]
  return <main className={styles.page} lang={locale} dir="ltr">
    <LocalePreference locale={locale} />
    <ArticleJsonLd headline={headlines[locale]} description={descriptions[locale]} authorName="CramDesk" authorType="Organization"
      dateModified={guidesUpdated} url={url} image="https://www.cramdesk.com/og-image.png" />
    <FAQJsonLd faqs={faqs} />
    <article>
      <header className={styles.hero}>
        <div>
          <div className={styles.byline}><Link href={blogIndexPath(locale)}>{fr ? 'Guides de révision' : 'Study guides'}</Link><span>/</span> Flashcards</div>
          <h1>{fr ? <>5 alternatives à Quizlet <em>en 2026</em></> : <>5 websites like Quizlet <em>for studying in 2026</em></>}</h1>
          <p className={styles.lead}>{fr
            ? 'Pour te tester gratuitement sur tes listes, essaie Knowt. Pour réviser sur plusieurs mois, choisis Anki. Si tu pars d’un PDF, CramDesk crée des cartes que tu peux vérifier dans ton cours.'
            : 'Want free practice tests on your own cards? Try Knowt. For daily review, try Anki. If your notes are still in a PDF, CramDesk turns them into flashcards you can check against the original page.'}</p>
          <GuideUpload placement="intro" locale={locale} />
        </div>
        <GuideDemo locale={locale} />
      </header>
      <div className={styles.credit}>
        <span>{fr ? 'Par l’équipe CramDesk' : 'By the CramDesk team'}</span>
        <time dateTime={guidesUpdated}>{fr ? 'Mis à jour le 14 décembre 2026' : 'Updated December 14, 2026'}</time>
      </div>
      <section id="compare" className={styles.section}>
        <h2>{fr ? 'Que peut-on vraiment faire gratuitement ?' : 'Which Quizlet alternatives are free?'}</h2>
        <p>{fr ? 'Nous éditons CramDesk. Nous avons comparé les offres publiées par chaque service pour la création de cartes, les tests et la révision sur PDF. Chaque exemple renvoie aux conditions de l’outil.'
          : 'We make CramDesk. We checked each provider’s published plans for three tasks — making cards, testing yourself and studying a PDF. You can check the terms below each example.'}</p>
        <div className={styles.table} role="table" aria-label={fr ? 'Accès gratuit par outil' : 'Study sites and free features'}>
          <div className={styles.labels} role="row"><span role="columnheader">{fr ? 'Outil' : 'Website'}</span><span role="columnheader">{fr ? 'À choisir pour' : 'Best for'}</span><span role="columnheader">{fr ? 'Accès gratuit et limites' : 'Free access and limits'}</span></div>
          {tools.map(tool => <div key={tool.name} className={styles.row} role="row">
            <div role="rowheader"><a href={'#' + tool.name.toLowerCase()}>{tool.name} <ArrowDown className="size-4" aria-hidden /></a></div>
            <p role="cell">{tool.for}</p><p role="cell"><strong className="md:hidden">{fr ? 'Gratuit' : 'Free access'} · </strong>{tool.free}</p>
          </div>)}
        </div>
        <p>{fr ? 'Tu préfères écrire tes cartes ? ' : 'Prefer to type your own cards? '}<Link href={freeFlashcardsPath(locale)} className={styles.link}>
          {fr ? 'Créer des flashcards gratuitement sans compte' : 'Make a free deck without an account'} <ArrowRight className="inline size-4" /></Link></p>
      </section>
      <section className={styles.reading}>
        <nav aria-label={fr ? 'Sommaire' : 'In this guide'}>
          <strong>{fr ? 'Dans ce guide' : 'In this guide'}</strong>
          <a href="#compare">{fr ? 'Comparatif gratuit' : 'Free features'}</a>
          {tools.map(tool => <a href={'#' + tool.name.toLowerCase()} key={tool.name}>{tool.name}</a>)}
          <a href="#questions">{fr ? 'Questions fréquentes' : 'Common questions'}</a>
        </nav>
        <div>
          <h2>{fr ? 'Quel outil choisir pour ton prochain contrôle ?' : 'How to choose a Quizlet alternative'}</h2>
          <p>{fr ? 'Ton contrôle de SVT est vendredi. Tu as un chapitre sur la photosynthèse, une heure ce soir et dix minutes dans le bus demain. Que veux-tu avoir sous la main en montant dans le bus ?'
            : 'Imagine you have a biology test on Friday. You’ve got a chapter on photosynthesis, an hour tonight and ten minutes on the bus tomorrow. What would you like to have ready when you get on that bus?'}</p>
          {tools.map((tool, i) => <section key={tool.name} id={tool.name.toLowerCase()} className={styles.review}>
            <h3><span>0{i + 1}</span> {tool.name}</h3>
            <p>{tool.note}</p>
            {i === 0 && <figure className={styles.example}>
              <figcaption>{fr ? 'Une phrase du cours' : 'One sentence from your notes'}</figcaption>
              <blockquote>{fr ? '« La plante utilise l’énergie lumineuse pour fabriquer des sucres à partir d’eau et de dioxyde de carbone. »' : '“Plants use light energy to make sugars from water and carbon dioxide.”'}</blockquote>
              <figcaption>{fr ? 'Deux questions à emporter' : 'Two questions to take on the bus'}</figcaption>
              <ol><li>{fr ? 'Quelle est la source d’énergie de la photosynthèse ?' : 'What supplies the energy for photosynthesis?'}</li>
                <li>{fr ? 'Quelles matières premières la plante utilise-t-elle pour fabriquer des sucres ?' : 'What two raw materials does a plant use to make sugar?'}</li></ol>
            </figure>}
            <p>{applications[locale][i]}</p>
            <a className={styles.link} href={tool.href}>{i ? (fr ? `Vérifier l’offre de ${tool.name}` : `Check ${tool.name}’s free features`) : (fr ? 'Essayer avec mon cours' : 'Try a lecture PDF')} {i ? <ArrowUpRight className="size-4" /> : <ArrowDown className="size-4" />}</a>
          </section>)}
        </div>
      </section>
      <section id="study-pdf" className={styles.end}>
        <div><h2>{fr ? 'Crée tes premières cartes à partir d’un PDF' : 'Make your first deck from a PDF'}</h2>
          <p>{fr ? 'Choisis un chapitre, lis sa fiche et crée cinq cartes. Vérifie les réponses difficiles dans le PDF.' : 'Pick one chapter. Read its summary, make five cards, then check every answer you missed against the original page.'}</p>
          <Link className={styles.link} href={fr ? blogArticlePath('fr','study-pdf') : pdfCardsPath}>
            {fr ? 'Voir la méthode de révision' : 'See the PDF-to-flashcards walkthrough'}</Link>
        </div>
        <GuideUpload locale={locale} placement="end" />
      </section>
      <section id="questions" className={styles.section}>
        <h2>{fr ? 'Questions fréquentes' : 'Questions students ask'}</h2>
        {faqs.map(faq => <details key={faq.question}><summary>{faq.question}<ChevronDown className="size-5 shrink-0" /></summary><p>{faq.answer}</p></details>)}
        <Link className={styles.link + ' mt-6 inline-flex min-h-11 items-center gap-2'} href={fr ? blogArticlePath('fr', 'check-summary') : generatorsPath}>
          {fr ? 'Vérifier un résumé IA dans le PDF' : 'Compare AI flashcard generators for PDFs'} <ArrowRight className="size-4" />
        </Link>
      </section>
    </article>
  </main>
}
