'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/use-toast'
import { useAuth } from '@/components/auth-provider'
import { useLanguage } from '@/lib/i18n'
import { getPlanLimits } from '@/lib/plans'
import { createClient } from '@/lib/supabase/client'
import { studyFlowCopy } from '@/lib/study-flow-locales'
import { adaptiveStudyCopy } from '@/lib/adaptive-study-locales'
import { isCourseQuestion } from '@/lib/course-question-quality'
import type { StudyPdfLocale } from '@/lib/study-pdf-locales'

export type Flashcard = { id: string; question: string; answer: string; sourceRef?: string }

export function Flashcards({ documentId, onFlashcardsChange, onStateChange }: {
  documentId: string
  onStateChange: (state: 'loading' | 'ready' | 'error') => void
  onFlashcardsChange?: (flashcards: Flashcard[]) => void
}) {
  const [cards, setCards] = useState<Flashcard[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [count, setCount] = useState(10)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [generationError, setGenerationError] = useState('')
  const [justCreated, setJustCreated] = useState(false)
  const { t, language } = useLanguage()
  const { profile, refreshProfile } = useAuth()
  const { toast } = useToast()
  const c = studyFlowCopy[language as StudyPdfLocale] || studyFlowCopy.en
  const adaptive = adaptiveStudyCopy[language as StudyPdfLocale] || adaptiveStudyCopy.en
  const maxCount = getPlanLimits(profile?.current_plan ?? null).maxFlashcardsPerGen
  const safeCount = Math.min(count, maxCount)

  const loadCards = useCallback(async () => {
    setState('loading')
    try {
      const { data, error } = await createClient().from('flashcards')
        .select('id, question, answer, source_ref')
        .eq('document_id', documentId)
        .order('order_index', { ascending: true })
      if (error) throw error
      setCards((data || []).filter(card => isCourseQuestion(card.question)).map(card => ({
        id: card.id, question: card.question, answer: card.answer, sourceRef: card.source_ref || undefined,
      })))
      setState('ready')
      return true
    } catch (error) {
      console.error('Could not load flashcards:', error)
      setState('error')
      return false
    }
  }, [documentId])

  useEffect(() => {
    let active = true
    queueMicrotask(() => { if (active) void loadCards() })
    return () => { active = false }
  }, [loadCards])

  useEffect(() => { onFlashcardsChange?.(cards) }, [cards, onFlashcardsChange])

  useEffect(() => { onStateChange(state) }, [state, onStateChange])

  async function generateCards() {
    if (generating) return
    setGenerationError('')
    setGenerating(true)
    try {
      const response = await fetch('/api/flashcards', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId, count: safeCount, language }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        if (response.status === 403 && ['insufficient_pages', 'monthly_limit_reached', 'daily_limit_reached', 'quota_exceeded'].includes(result.code)) {
          throw new Error(t('insufficientPages'))
        }
        if (result.code === 'deck_changed') {
          setDialogOpen(false)
          await loadCards()
          toast({ title: fr ? 'Les cartes ont déjà changé. Le dernier paquet a été rechargé.' : 'The cards changed. The latest deck was reloaded.' })
          return
        }
        if (result.code === 'source_unavailable') throw new Error(fr ? 'Actualise la fiche pour retrouver le texte du PDF. Aucune page débitée.' : 'Refresh your notes to restore the PDF text. No pages charged.')
        throw new Error(result.code === 'generation_incomplete' ? adaptive.generationIncomplete : result.code === 'subscription_expired' ? t('accessExpired') :
          response.status === 503 || result.error === 'Document unavailable' ? t('notAvailable') : t('unexpectedError'))
      }
      setDialogOpen(false)
      void refreshProfile().catch(() => undefined)
      setJustCreated(true)
      if (!await loadCards()) throw new Error(c.loadFailed)
      window.dispatchEvent(new Event('cramdesk:flashcards-changed'))
    } catch (error) {
      setGenerationError(error instanceof TypeError ? (fr ? 'Connexion interrompue. Vérifie tes cartes avant de relancer.' : 'Connection interrupted. Check your cards before trying again.') : error instanceof Error ? error.message : t('unexpectedError'))
    } finally {
      setGenerating(false)
    }
  }

  const fr = language === 'fr'
  return <section className="cd-panel p-5 sm:p-8" aria-labelledby="document-flashcards-title">
    <h2 id="document-flashcards-title" className="cd-heading">
      {cards.length ? `${cards.length} ${fr ? 'carte' : 'card'}${cards.length > 1 ? 's' : ''}` : (fr ? 'Cartes de révision' : 'Flashcards')}
    </h2>
    {state === 'loading' && <p role="status" className="mt-5 flex items-center gap-2 text-sm text-[var(--cd-muted)]"><Loader2 className="size-4 animate-spin" />{t('processing')}</p>}
    {state === 'error' && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{c.loadFailed}</p><Button type="button" variant="outline" onClick={() => void loadCards()} className="mt-3 min-h-11">{c.retry}</Button></div>}
    {state === 'ready' && <>
      {justCreated ? <p role="status" className="mt-3 flex items-center gap-2 text-sm text-green-800"><CheckCircle2 className="size-4" />{c.savedCards}</p> :
        <p className="cd-meta mt-3">{cards.length ? (fr ? 'Révise à ton rythme. Les cartes difficiles reviennent plus souvent.' : 'Study at your own pace. Difficult cards come back more often.') :
          (fr ? 'Transforme les points clés de ce cours en questions et retourne chaque carte pour vérifier ta réponse.' : 'Turn the key ideas in this PDF into questions. Flip each card to check your answer.')}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        {cards.length > 0 && <Link href={`/flashcards?document=${encodeURIComponent(documentId)}`} className="cd-action">{c.openCards}<ArrowRight className="size-4" /></Link>}
        <Dialog open={dialogOpen} onOpenChange={open => { if (!generating) { setDialogOpen(open); setGenerationError('') } }}>
          <DialogTrigger asChild><Button type="button" variant={cards.length ? 'outline' : 'default'} className={cards.length ? 'cd-outline' : 'cd-action'}>{cards.length ? t('regenerate') : c.createCards}</Button></DialogTrigger>
          <DialogContent closeLabel={fr ? 'Fermer' : 'Close'} lang={language} dir={language === 'ar' ? 'rtl' : 'ltr'} className="max-h-[90dvh] w-[calc(100%-24px)] overflow-y-auto rounded-2xl sm:rounded-2xl border-[var(--cd-line)] bg-[var(--cd-paper)] sm:max-w-md">
            <DialogHeader><DialogTitle className="font-editorial text-2xl">{c.createCards}</DialogTitle><DialogDescription>{t('flashcardsDesc')}</DialogDescription></DialogHeader>
            <div className="space-y-4 py-3">
              <label htmlFor="document-card-count" className="block text-sm font-bold">{t('numberOfCards')}</label>
              <div className="flex items-center gap-4"><input id="document-card-count" disabled={generating} type="range" min={5} max={maxCount} step={5} value={safeCount} onChange={event => setCount(Number(event.target.value))} className="min-h-11 min-w-0 flex-1 accent-[var(--cd-brand)]" /><output htmlFor="document-card-count" className="w-10 text-center text-xl font-bold tabular-nums">{safeCount}</output></div>
              <p className="text-sm text-[var(--cd-muted)]">{t('pageCost').replace('{count}', String(Math.ceil(safeCount / 5)))}</p>
              {cards.length > 0 && <p className="rounded-xl border border-[#e9cdbd] bg-[#fff4ec] p-3 text-sm text-[#734b40]">{c.replaceWarning}</p>}
            </div>
            {generationError && <p role="alert" className="cd-alert">{generationError}</p>}
            <DialogFooter><Button type="button" onClick={() => void generateCards()} disabled={generating} className="min-h-11 w-full bg-[var(--cd-brand)] text-white hover:bg-[var(--cd-brand-hover)]">{generating ? <><Loader2 className="me-2 size-4 animate-spin" />{t('generatingCards')}</> : <>{t('generate')} {safeCount} {t('cards')}</>}</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>}
  </section>
}
