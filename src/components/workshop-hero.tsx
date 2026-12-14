'use client'

import { useRef, useState } from 'react'
import { ArrowRight, BookOpen, Check, ChevronDown, CornerDownRight, FileText, Layers, ListChecks, Play, RotateCw } from 'lucide-react'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'
import type { WorkshopCopy } from '@/lib/workshop-copy'
import { WorkshopImport } from './workshop-import'
import styles from './workshop.module.css'

type Mode = 'summary' | 'cards' | 'quiz'
const modes = [
  { id: 'summary', icon: BookOpen }, { id: 'cards', icon: Layers }, { id: 'quiz', icon: ListChecks },
] as const

function MembraneDiagram() {
  return <div className={styles.plate} aria-hidden="true">
    <div className={styles.membrane}>
      {[0, 1].map(row => <div className={styles.lipids} key={row}>
        {Array.from({ length: 14 }, (_, i) => <i key={i} />)}
      </div>)}
      <span className={styles.protein} /><span className={styles.protein} />
    </div>
  </div>
}

export function WorkshopHero({ locale, copy: c, initialMode = 'summary', title, intro }: {
  locale: StudyPdfLocale; copy: WorkshopCopy; initialMode?: Mode; title?: string; intro?: string
}) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [revealed, setRevealed] = useState(false)
  const [answer, setAnswer] = useState<number | null>(null)
  const [graded, setGraded] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const home = !title
  function startQuestion() {
    setMode('quiz')
    setGraded(false)
    setAnswer(null)
    requestAnimationFrame(() => heading.current?.focus())
  }
  return <section id="essayer" className={styles.hero}>
    <div className={styles.layout}>
      <div className={styles.pitch}>
        <h1 className={styles.title}>{title || <>{c.lead} <em>{c.accent}</em></>}</h1>
        <p className={styles.lead}>{intro || c.intro}</p>
        <div id="deposer-pdf" className={styles.actions}>
          <WorkshopImport locale={locale} label={c.upload} close={c.close} source={home ? 'home' : undefined} placement="hero" />
          <button type="button" className={styles.demoButton} onClick={startQuestion}><Play size={15} aria-hidden="true" />{c.tryDemo}</button>
        </div>
        <p className={styles.note}>{c.note}</p>
      </div>
      <section id={locale === 'fr' ? 'produit' : 'studio'} className={styles.desk} aria-label={c.demo}>
        <div className={styles.deskTop}>
          <span className={styles.file}><FileText size={15} aria-hidden="true" />{c.file}</span>
          <span>{c.demo}</span>
        </div>
        <div className={styles.pdfSheet} aria-hidden="true"><FileText size={20} /><b>PDF</b><strong>{c.topic}</strong><p>{c.source}</p></div>
        <div className={styles.paper}>
          <div className={styles.tabs} role="group" aria-label={c.demo}>
            {modes.map(({ id, icon: TabIcon }, index) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)}>
              <TabIcon size={15} aria-hidden="true" />{c.tabs[index]}
            </button>)}
          </div>
          <div className={styles.sheet} key={mode}>
            <h2 ref={heading} tabIndex={-1} className={styles.sheetTitle}>{mode === 'summary' ? c.topic : mode === 'cards' ? c.cardQuestion : c.quizQuestion}</h2>
            {mode === 'summary' && <>
              <MembraneDiagram /><p className={styles.body}>{c.summary}</p>
            </>}
            {mode === 'cards' && <div className={styles.cardAnswer}>
              <Layers size={26} aria-hidden="true" />
              {revealed && <p role="status">{c.cardAnswer}</p>}
              <button type="button" aria-expanded={revealed} onClick={() => setRevealed(!revealed)}><RotateCw size={16} aria-hidden="true" />{revealed ? c.hide : c.reveal}</button>
            </div>}
            {mode === 'quiz' && <>
              <div className={styles.answers} role="group" aria-label={c.quizQuestion}>{c.quizAnswers.map((text, i) =>
                <button type="button" key={text} aria-pressed={answer === i} onClick={() => { setAnswer(i); setGraded(false) }}>
                  <span aria-hidden="true">{String.fromCharCode(65 + i)}</span>{text}
                </button>)}</div>
              {graded ? <p role="status" className={styles.feedback} data-correct={answer === 0}>{answer === 0 && <Check size={17} aria-hidden="true" />}{answer === 0 ? c.correct : c.incorrect}</p>
                : <button type="button" disabled={answer === null} className={styles.verify} onClick={() => setGraded(true)}>{c.check}<ArrowRight size={15} aria-hidden="true" /></button>}
            </>}
            <details className={styles.source}><summary><CornerDownRight size={15} aria-hidden="true" />{c.sourceAction}<ChevronDown size={14} aria-hidden="true" /></summary>
              <blockquote>{c.source}<cite>{c.file} · 1</cite></blockquote>
            </details>
            {home && ((mode === 'quiz' && graded) || (mode === 'cards' && revealed)) &&
              <WorkshopImport compact locale={locale} label={c.next} close={c.close} source="home" placement="demo" />}
          </div>
        </div>
      </section>
    </div>
  </section>
}
