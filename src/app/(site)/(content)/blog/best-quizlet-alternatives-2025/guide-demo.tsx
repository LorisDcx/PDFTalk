'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowRight, ArrowLeft, UploadCloud, Loader2, RotateCcw } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { useDocumentImport } from '@/components/document-import'
import { savePendingDocument } from '@/lib/pending-document'
import styles from './guide.module.css'

export function GuideUpload({ placement }: { placement: 'intro' | 'demo' | 'end' }) {
  const { user, isLoading } = useAuth()
  const importer = useDocumentImport()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const router = useRouter()
  const signup = '/signup?lang=en&from=quizlet-guide&placement=' + placement
  async function pick(file?: File) {
    if (!file || busy) return
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf') || !file.size || file.size > 20 * 1024 * 1024) {
      setError('Choose a non-empty PDF up to 20 MB.')
      return
    }
    setBusy(true)
    setError('')
    try {
      if (user && importer) {
        importer.openImport(file)
        setBusy(false)
        return
      }
      await savePendingDocument(file)
      sessionStorage.setItem('pendingDocument', JSON.stringify({ name: file.name, size: file.size, type: 'application/pdf', lastModified: file.lastModified }))
      router.push(signup + '&demo=true')
    } catch {
      setError('This browser could not save your PDF. Start your trial first, then choose the file in Documents.')
      setBusy(false)
    }
  }
  return <div>
    <input hidden ref={input} type="file" accept="application/pdf,.pdf" aria-label="Select your PDF" onChange={event => {
      const file = event.target.files?.[0]
      event.target.value = ''
      void pick(file)
    }} />
    <div className={styles.actions}>
      {placement === 'intro' && !user ? <Link className={styles.cta} href={signup}>
        Start my free trial <ArrowRight className="size-4" aria-hidden />
      </Link> : <button className={styles.cta} disabled={busy || isLoading} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="size-5 animate-spin" /> : <UploadCloud className="size-5" />}
        {busy ? 'Preparing your PDF…' : 'Choose my PDF'}
      </button>}
      {placement === 'intro' && <a className={styles.jump} href="#compare">Compare all five <ArrowDown className="size-4" /></a>}
    </div>
    {error && <p role="alert" className="mt-2 max-w-md text-sm text-red-800">{error}</p>}
    {!user && <p className={styles.promise}>7 days free <span aria-hidden>·</span> No credit card required</p>}
    {(placement !== 'intro' || user) && <p className={styles.small}>
      PDF up to 20 MB. Stays on this device until you confirm the import.{' '}
      {!user && <Link className={styles.link} href={signup}>Start without a PDF</Link>}
    </p>}
  </div>
}

const cards = [
  ['What does a plant do with sunlight?', 'It converts light energy into chemical energy stored in sugars.', 'Plants use light energy to make sugars from water and carbon dioxide.'],
  ['Which gas enters a leaf during photosynthesis?', 'Carbon dioxide enters through small pores called stomata.', 'Stomata let carbon dioxide enter the leaf.'],
  ['Where in a plant cell does photosynthesis happen?', 'In the chloroplasts. Their chlorophyll absorbs light.', 'Chloroplasts contain chlorophyll, a pigment that absorbs light.'],
]

export function GuideDemo() {
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const card = cards[index]
  function go(to: number) { setRevealed(false); setIndex(to) }
  return <section className={styles.demo} aria-label="Interactive flashcard example">
    <div className={styles.deckHead}>
      <span>Biology · Sample flashcards</span>
      <span>{card ? `${index + 1} / ${cards.length}` : 'Complete'}</span>
    </div>
    {card && <div aria-hidden className={styles.progress}>{cards.map((_, i) => <i key={i} data-active={index >= i} />)}</div>}
    {card ? <>
      <div className="my-auto py-5" aria-live="polite" aria-atomic="true">
        {!revealed && <svg viewBox="0 0 202 84" width="190" fill="none" stroke="#483635" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-5" aria-hidden="true">
          <circle cx="45" cy="27" r="13" fill="#ffd383"/><path d="M45 3v5m0 38v6M20 27h6m38 0h6M28 10l4 4m26 26 5 5M27 45l5-5m27-26 4-4M70 45q24 2 28 20m-7-5 7 6 3-10"/>
          <path fill="#aac99e" d="M110 65Q100 19 174 8q-8 71-64 57Z"/><path d="M97 78q34-30 65-57m-44 39 5-23m11 10 3-19m-17 30 26-2m-11-11 21-4"/>
        </svg>}
        <h3 className={styles.question}>{card[0]}</h3>
        {revealed && <><p className="mt-3 leading-6">{card[1]}</p><p className="mt-4 border-t border-[var(--cd-line)] pt-3 text-sm text-[var(--cd-muted)]">From the sample notes · “{card[2]}”</p></>}
      </div>
      <div className="flex items-center justify-center gap-3">
        {index > 0 && <button className={styles.control} aria-label="Previous card" onClick={() => go(index - 1)}><ArrowLeft className="size-4" /></button>}
        <button className={styles.control} onClick={() => revealed ? go(index + 1) : setRevealed(true)}>
          {revealed ? index === cards.length - 1 ? 'Finish practice' : 'Next card' : 'Reveal answer'}<ArrowRight className="size-4" />
        </button>
      </div>
    </> : <div className="my-auto py-5">
      <h3 className="font-editorial mb-5 text-3xl">Ready to study your own notes?</h3>
      <GuideUpload placement="demo" />
      <button className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm" onClick={() => go(0)}><RotateCcw className="size-4" />Practice again</button>
    </div>}
  </section>
}
