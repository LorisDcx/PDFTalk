import { Check } from 'lucide-react'
import { TrialLink } from './trial-link'
import { PLANS } from '@/lib/plans'
import { landingPricingCopy } from '@/lib/landing-pricing-locales'
import { localizedLandings } from '@/lib/seo-locales'
import { studyOffer } from '@/lib/study-offer-copy'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'
import styles from './workshop.module.css'

export function TopicExample({ locale }: { locale: StudyPdfLocale }) {
  const c = studyOffer[locale]
  return <section id="course" className={styles.topic}>
    <div>
      <h2>{c.topic}</h2>
      <p>{c.explain}</p>
      <TrialLink locale={locale} placement="topic" />
    </div>
    <blockquote>{c.example}</blockquote>
  </section>
}

export function StudyPricing({ locale }: { locale: StudyPdfLocale }) {
  const offer = studyOffer[locale]
  const labels = locale === 'fr' ? {
    monthly: 'mois', pagesMonthly: 'pages par mois', pagesDocument: 'pages par PDF', flashcards: 'flashcards par génération',
    quizQuestions: 'questions par quiz', details: ['Pour préparer un examen.', 'Pour suivre plusieurs matières.', 'Pour les cours volumineux.'],
  } : landingPricingCopy[locale]
  const note = locale === 'fr' ? 'L’import et les générations utilisent des pages de ton forfait. Vérifie les réponses importantes dans le PDF original.'
    : localizedLandings[locale].disclaimer
  const euros = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' })
  const number = new Intl.NumberFormat(locale)
  return <section id="pricing" className={styles.pricing} aria-labelledby="plan-heading">
    <div>
      <h2 id="plan-heading">{offer.prices}</h2>
      <div className={styles.plans}>
        {Object.values(PLANS).map((plan, i) => <article key={plan.id}>
          <div>
            <h3 dir="ltr">{plan.name}</h3>
            <p>{labels.details[i]}</p>
          </div>
          <div>
            <p className={styles.price}><strong>{euros.format(plan.price)}</strong> / {labels.monthly}</p>
            <p>{number.format(plan.pagesPerMonth)} {labels.pagesMonthly}</p>
          </div>
          <ul>
            {([ [plan.maxPagesPerDocument, labels.pagesDocument], [plan.maxFlashcardsPerGen, labels.flashcards],
              [plan.maxQuizQuestions, labels.quizQuestions], [plan.tutorVoicesPerDay, offer.voice] ] as const)
              .map(([limit, label]) => <li key={label}><Check size={17} aria-hidden />{number.format(limit)} {label}</li>)}
          </ul>
        </article>)}
      </div>
      <div className={styles.purchase}>
        <p>{note}</p>
        <div><TrialLink locale={locale} placement="pricing" /><p>{offer.trial}</p></div>
      </div>
    </div>
  </section>
}
