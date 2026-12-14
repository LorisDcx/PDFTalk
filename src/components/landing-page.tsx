import Link from 'next/link'
import { StudyPricing, TopicExample } from './study-offer'
import { studyOffer } from '@/lib/study-offer-copy'
import { Navbar } from '@/components/navbar'
import { LocalePreference } from '@/components/locale-preference'
import { FAQJsonLd, OrganizationJsonLd, ProductJsonLd } from '@/components/json-ld'
import { WorkshopHero } from './workshop-hero'
import { WorkshopTools } from './workshop-tools'
import { workshopCopy } from '@/lib/workshop-copy'

const questions = [
  ['Que comprend l’essai gratuit ?', 'Tu disposes de 7 jours sans carte bancaire, avec un budget de 200 pages par jour. Tu vois le coût avant de confirmer l’import. À la fin de l’essai, tu choisis si tu veux t’abonner.'],
  ['Puis-je réviser sans PDF ?', 'Oui. Dans Créer un parcours, choisis un sujet et précise ton niveau. Retrouve tes leçons dans Documents, puis Mes parcours, sur le même navigateur et dans la même langue.'],
  ['Comment interroger le professeur sur une page ?', studyOffer.fr.tutor + ' Ouvre Voir le PDF, choisis la page avec les flèches de CramDesk, puis demande « Peux-tu m’expliquer cette page ? »'],
  ['Les PDF scannés fonctionnent-ils ?', 'CramDesk a besoin de texte sélectionnable. Un document constitué uniquement d’images peut ne pas être lisible.'],
  ['Puis-je réviser dans une autre langue ?', 'L’interface est disponible en neuf langues. Tu peux choisir la langue des flashcards et des quiz générés.'],
  ['Puis-je annuler mon abonnement ?', 'Oui. Tu peux gérer et annuler ton abonnement depuis ton espace de facturation.'],
]

export default function LandingPage() {
  return <>
    <OrganizationJsonLd />
    <ProductJsonLd />
    <FAQJsonLd faqs={questions.map(([question, answer]) => ({ question, answer }))} />
    <LocalePreference locale="fr" />
    <div className="min-h-screen overflow-x-clip bg-[var(--cd-paper)] text-[var(--cd-ink)]">
      <Navbar publicLocale="fr" />
      <main>
        <WorkshopHero locale="fr" copy={workshopCopy('fr')} />
        <div id="comment-ca-marche"><TopicExample locale="fr" /></div>
        <WorkshopTools locale="fr" />

        <StudyPricing locale="fr" />

        <section className="px-5 py-12 sm:px-8 lg:py-16"><div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-20"><div><h2 className="font-editorial text-4xl leading-[1.08] tracking-[-.035em] sm:text-5xl">Questions fréquentes</h2></div><div className="space-y-3">{questions.map(([question, answer]) => <details key={question} className="group rounded-[1.2rem] border border-[#ebe2e9] bg-white p-5 sm:p-6"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[var(--cd-ink)] marker:hidden sm:text-base">{question}<span aria-hidden className="text-2xl font-light text-[#c25334] transition group-open:rotate-45">+</span></summary><p className="mt-4 max-w-xl text-base leading-7 text-[var(--cd-muted)]">{answer}</p></details>)}</div></div></section>

      </main>
      <footer className="border-t border-[#f0dfd5] bg-white px-5 py-12 text-sm text-[#807581] sm:px-8"><div className="mx-auto grid max-w-6xl gap-9 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]"><div><Link href="/" className="font-editorial text-3xl text-[#33252b]">CramDesk<span className="text-[#d05a39]">.</span></Link><p className="mt-3 max-w-sm leading-6">Un espace plus clair pour comprendre ton cours et t’entraîner à ton rythme.</p></div><div><p className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-[#493b3e]">Explorer</p><nav className="flex flex-col gap-2"><Link href="#produit" className="hover:text-[#b84432]">Le studio</Link><Link href="/planificateur-revisions" className="hover:text-[#b84432]">Planificateur gratuit</Link><Link href="/calculateur-moyenne" className="hover:text-[#b84432]">Calculateur de moyenne</Link><Link href="/flashcards-gratuites" className="hover:text-[#b84432]">Flashcards gratuites</Link><Link href="/fiches-revision" className="hover:text-[#b84432]">Fiches de révision</Link><Link href="/quiz-pdf" className="hover:text-[#b84432]">Quiz PDF</Link><Link href="/pour-etudiants" className="hover:text-[#b84432]">Pour les étudiants</Link><Link href="/blog" className="hover:text-[#b84432]">Guides de révision</Link><Link href="#pricing" className="hover:text-[#b84432]">Tarifs</Link></nav></div><div><p className="mb-4 text-xs font-bold uppercase tracking-[.18em] text-[#493b3e]">CramDesk</p><nav className="flex flex-col gap-2"><Link href="/privacy" className="hover:text-[#b84432]">Confidentialité</Link><Link href="/terms" className="hover:text-[#b84432]">Conditions</Link><Link href="/contact" className="hover:text-[#b84432]">Contact</Link><a href="https://www.3h36agency.fr/realisations/cramdesk" className="hover:text-[#b84432]">3h36 Agency</a></nav></div></div><div className="mx-auto mt-10 max-w-6xl border-t border-[#f3e3da] pt-6 text-xs">© {new Date().getFullYear()} CramDesk</div></footer>
    </div>
  </>
}
