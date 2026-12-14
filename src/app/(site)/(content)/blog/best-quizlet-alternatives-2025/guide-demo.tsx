'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowRight, ArrowLeft, RotateCcw } from 'lucide-react'
import { signupLink } from '@/lib/signup-attribution'
import { studyOffer } from '@/lib/study-offer-copy'
import { useAuth } from '@/components/auth-provider'
import { WorkshopImport } from '@/components/workshop-import'
import styles from './guide.module.css'

type Locale = 'fr' | 'en'
export function GuideUpload({ placement, locale }: { placement: 'intro' | 'demo' | 'end'; locale: Locale }) {
  const fr = locale === 'fr'
  const { user, isLoading } = useAuth()
  const signup = signupLink(locale, 'quizlet-guide', placement)
  return <div>
    <div className={styles.actions}>
      {placement === 'intro' && !user ? <Link className={styles.cta} href={signup}>
        {studyOffer[locale].start}<ArrowRight className="size-4" aria-hidden />
      </Link> : <WorkshopImport locale={locale} source="quizlet-guide" placement={placement}
        label={fr ? 'Créer des cartes avec mon PDF' : 'Make cards from my PDF'} close={fr ? 'Fermer' : 'Close'} />}
      {placement === 'intro' && <a className={styles.jump} href="#compare">
        {fr ? 'Comparer les 5 outils' : 'Compare all five'} <ArrowDown className="size-4" />
      </a>}
    </div>
    {!user && <p className={styles.promise}>{studyOffer[locale].trial}</p>}
    {placement !== 'intro' && !user && !isLoading && <Link className={styles.link} href={signup}>{fr ? 'Commencer sans PDF' : 'Start without a PDF'}</Link>}
  </div>
}

const englishCards = [
  ['What does a plant do with sunlight?', 'It converts light energy into chemical energy stored in sugars.', 'Plants use light energy to make sugars from water and carbon dioxide.'],
  ['Which gas enters a leaf during photosynthesis?', 'Carbon dioxide enters through small pores called stomata.', 'Stomata let carbon dioxide enter the leaf.'],
  ['Where in a plant cell does photosynthesis happen?', 'In the chloroplasts. Their chlorophyll absorbs light.', 'Chloroplasts contain chlorophyll, a pigment that absorbs light.'],
]

const frenchCards = [
  ['À quoi sert la lumière pour la plante ?', 'Elle fournit l’énergie nécessaire à la fabrication des sucres.', 'La plante utilise l’énergie lumineuse pour fabriquer des sucres à partir d’eau et de dioxyde de carbone.'],
  ['Quel gaz la feuille absorbe-t-elle pour la photosynthèse ?', 'Le dioxyde de carbone, qui entre par les stomates.', 'Les stomates laissent entrer le dioxyde de carbone dans la feuille.'],
  ['Où a lieu la photosynthèse dans une cellule végétale ?', 'Dans les chloroplastes. Leur chlorophylle absorbe la lumière.', 'Les chloroplastes contiennent de la chlorophylle, un pigment qui absorbe la lumière.'],
]

export function GuideDemo({ locale }: { locale: Locale }) {
  const fr = locale === 'fr'
  const cards = fr ? frenchCards : englishCards
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const card = cards[index]
  function go(to: number) { setRevealed(false); setIndex(to) }
  return <section className={styles.demo} aria-label={fr ? "Exemple interactif de flashcards" : "Interactive flashcard example"}>
    <div className={styles.deckHead}>
      <span>{fr ? 'SVT · Cartes d’exemple' : 'Biology · Sample flashcards'}</span>
      <span>{card ? `${index + 1} / ${cards.length}` : fr ? 'Terminé' : 'Complete'}</span>
    </div>
    {card && <div aria-hidden className={styles.progress}>{cards.map((_, i) => <i key={i} data-active={index >= i} />)}</div>}
    {card ? <>
      <div className="my-auto py-5" aria-live="polite" aria-atomic="true">
        {!revealed && <svg viewBox="0 0 202 84" width="190" fill="none" stroke="#483635" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-5" aria-hidden="true">
          <circle cx="45" cy="27" r="13" fill="#ffd383"/><path d="M45 3v5m0 38v6M20 27h6m38 0h6M28 10l4 4m26 26 5 5M27 45l5-5m27-26 4-4M70 45q24 2 28 20m-7-5 7 6 3-10"/>
          <path fill="#aac99e" d="M110 65Q100 19 174 8q-8 71-64 57Z"/><path d="M97 78q34-30 65-57m-44 39 5-23m11 10 3-19m-17 30 26-2m-11-11 21-4"/>
        </svg>}
        <h2 className={styles.question}>{card[0]}</h2>
        {revealed && <><p className="mt-3 leading-6">{card[1]}</p><p className="mt-4 border-t border-[var(--cd-line)] pt-3 text-sm text-[var(--cd-muted)]">{fr ? 'Extrait du cours' : 'From the sample notes'} · <q>{card[2]}</q></p></>}
      </div>
      <div className="flex items-center justify-center gap-3">
        {index > 0 && <button className={styles.control} aria-label={fr ? 'Carte précédente' : 'Previous card'} onClick={() => go(index - 1)}><ArrowLeft className="size-4" /></button>}
        <button className={styles.control} onClick={() => revealed ? go(index + 1) : setRevealed(true)}>
          {revealed ? index === cards.length - 1 ? (fr ? 'Terminer' : 'Finish practice') : (fr ? 'Carte suivante' : 'Next card') : (fr ? 'Voir la réponse' : 'Reveal answer')}<ArrowRight className="size-4" />
        </button>
      </div>
    </> : <div className="my-auto py-5">
      <h2 className="font-editorial mb-5 text-3xl">{fr ? 'À toi de jouer avec ton cours' : 'Ready to study your own notes?'}</h2>
      <GuideUpload placement="demo" locale={locale} />
      <button className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm" onClick={() => go(0)}><RotateCcw className="size-4" />{fr ? 'Recommencer' : 'Practice again'}</button>
    </div>}
  </section>
}
