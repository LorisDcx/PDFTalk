'use client'

import { useEffect, useRef, useState } from 'react'
import { Copy, BookOpen } from 'lucide-react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n'
import { useToast } from '@/components/ui/use-toast'
import { LearningTutor } from '@/components/learning-tutor'
import { learningCopy } from '@/lib/learning-copy'
import { readTutorReply, tutorStreamType, type VoiceSink } from '@/lib/tutor-stream'

type Message = {
  role: 'user' | 'assistant'
  content: string
  source?: { quote: string; page: number | null } | null
}

interface PDFChatProps {
  documentId: string
  questions: string[]
  page?: number
  onOpenSource: (page?: number) => void
}

export function PDFChat({ documentId, questions, page, onOpenSource }: PDFChatProps) {
  const { t, language } = useLanguage()
  const { toast } = useToast()
  const fr = language === 'fr'
  const copy = learningCopy[fr ? 'fr' : 'en']
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<{ code: string; question: string } | null>(null)
  const pending = useRef<AbortController | null>(null)
  const container = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  // Hands-free recording can start before the student turns to another page.
  const selectedPage = useRef(page)
  useEffect(() => { selectedPage.current = page }, [page])

  // A collapsed tutor must release the microphone, even on a resize during a call.
  // Keep the draft and the same transcript when the tutor becomes visible again.
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setVisible(entry.contentRect.width > 0))
    if (container.current) observer.observe(container.current)
    return () => { observer.disconnect(); pending.current?.abort() }
  }, [])

  useEffect(() => {
    const chat = container.current
    if (!visible || !chat?.closest('.cd-desk[data-view="chat"]')) return
    // On small screens the PDF tabs can push the call controls below the fold.
    if (chat.getBoundingClientRect().bottom > window.innerHeight) chat.scrollIntoView({ block: 'nearest' })
  }, [visible])

  const prompts = [...new Set(questions)].filter(question => question.trim() && question.length <= 145)
  if (page) prompts.unshift(fr ? `Explique-moi la page ${page} avec un exemple.` : `Explain page ${page} with an example.`)
  if (!prompts.length) prompts.push(fr ? 'Peux-tu expliquer l’idée principale avec un exemple ?' : 'Can you explain the main idea with an example?')

  async function ask(question: string, voice?: 'cedar' | 'device', sink?: VoiceSink) {
    if (pending.current || !question.trim()) return null
    const controller = new AbortController()
    pending.current = controller
    const signal = sink ? AbortSignal.any([controller.signal, sink.signal]) : controller.signal
    const synthesize = voice === 'cedar' && !!sink
    const history = messages.slice(-4).map(({ role, content }) => ({
      role, content: voice ? content.slice(0, 900) : content.length > 7000 ? content.slice(0, 3200) + '\n[…]\n' + content.slice(-3200) : content,
    }))
    setFailure(null)
    setThinking(true)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', Accept: synthesize ? tutorStreamType : 'application/json' },
        body: JSON.stringify({ documentId, question, history, page: selectedPage.current, language, spoken: !!voice, synthesize }),
      })
      const data = response.ok && sink && response.headers.get('Content-Type')?.startsWith(tutorStreamType)
        ? await readTutorReply(response, sink) : await response.json()
      // Stopping the audio should not discard a reply that already arrived.
      if (controller.signal.aborted || (signal.aborted && !data?.answer)) return null
      if (!response.ok || typeof data.answer !== 'string' || !data.answer.trim()) {
        setFailure({ code: data.code || 'ai_unavailable', question })
        return null
      }
      const source = typeof data.source?.quote === 'string' && (data.source.page === null || Number.isInteger(data.source.page)) ? data.source : null
      const answer = data.answer.trim()
      setMessages(previous => [...previous, { role: 'user', content: question }, { role: 'assistant', content: answer, source }])
      return { text: answer, remaining: data.voiceRemaining, limit: data.voiceLimit, fallback: data.fallback }
    } catch {
      if (!signal.aborted) setFailure({ code: 'service_unavailable', question })
      return null
    } finally {
      pending.current = null
      setThinking(false)
    }
  }

  async function copyAnswer(answer: string) {
    try {
      await navigator.clipboard.writeText(answer)
      toast({ title: fr ? 'Réponse copiée avec ses formules' : 'Answer copied with formulas' })
    } catch {
      toast({ title: fr ? 'Copie impossible' : 'Could not copy answer', variant: 'destructive' })
    }
  }

  function answerActions(index: number, voice: boolean) {
    const message = messages[index]
    const source = message?.source
    return <>
      {source && <button type="button" onClick={() => onOpenSource(source.page || undefined)} className="cd-doc-source">
        <span><BookOpen className="size-4 shrink-0" />{fr ? 'Extrait vérifié' : 'Verified excerpt'}{source.page ? ` · page ${source.page}` : ''}</span>
        {!voice && <span className="line-clamp-2">« {source.quote} »</span>}
      </button>}
      {!voice && <button type="button" className="cd-doc-copy" onClick={() => void copyAnswer(message.content)}>
        <Copy className="size-4" aria-hidden />{fr ? 'Copier la réponse' : 'Copy answer'}
      </button>}
    </>
  }

  const error = failure && <div role="alert" className="text-sm leading-6 text-red-900">
    {failure.code === 'access_expired' ? <>{t('accessExpired')} <Link href="/billing" className="cd-link">{t('billing')}</Link></> :
      failure.code === 'source_unavailable' ? (fr ? 'Le texte du PDF manque. Recrée la fiche depuis le menu Traduire.' : 'The PDF text is missing. Recreate your notes from the Translate menu.') :
      <>{t('chatServiceError')} <button type="button" className="cd-link cd-doc-retry" onClick={() => { setInput(failure.question); setFailure(null) }}>{fr ? 'Reprendre ma question' : 'Restore my question'}</button></>}
  </div>

  return <div ref={container} className="cd-pdf-chat">
    {visible && <LearningTutor copy={{ ...copy, tutor: fr ? 'Ton professeur IA' : 'Your AI tutor' }} language={language}
      messages={messages} question={input} onChange={setInput} onAsk={ask} busy={busy} onBusy={setBusy}
      disabled={thinking} thinking={thinking} error={error} documentTools={{ page, prompts: prompts.slice(0, 2), answerActions }} />}
  </div>
}
