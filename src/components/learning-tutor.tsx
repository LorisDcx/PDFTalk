'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, AudioLines, Info, Loader2, MessageSquare, Square } from 'lucide-react'
import type { LearningMessage } from '@/lib/learning'
import type { LearningCopy } from '@/lib/learning-copy'
import { spokenText } from '@/lib/learning-voice'
import { Markdown } from './learning-markdown'
import { LearningMicrophone, type MicPhase } from './learning-microphone'
import { LearningReader, useLearningSpeech } from './learning-reader'

type TutorProps = {
  copy: LearningCopy
  language: string
  messages: LearningMessage[]
  question: string
  onChange: (value: string) => void
  onAsk: (value: string) => Promise<string | null>
  onBusy: (busy: boolean) => void
  busy: boolean
  disabled: boolean
  thinking: boolean
  error: ReactNode
}

function VoiceConversation({ language, copy, onBusy, thinking, disabled, onAsk, error, messages }: TutorProps) {
  const fr = language === 'fr'
  const [phase, setPhase] = useState<MicPhase>('idle')
  const [spoken, setSpoken] = useState('')
  const [failed, setFailed] = useState(false)
  const orb = useRef<HTMLDivElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const mounted = useRef(false)
  const { speak, reading, caption, stop, error: playbackError } = useLearningSpeech(language, true)
  const last = messages.at(-1)
  const answer = last?.role === 'assistant' ? (last.narration || spokenText(last.content)) : ''
  const state = phase !== 'idle' ? phase : thinking ? 'thinking' : reading ? 'speaking' : 'idle'
  const status = {
    permission: copy.micPermission,
    recording: fr ? 'Je t’écoute…' : 'Listening…',
    transcribing: copy.micLoading,
    thinking: fr ? 'Je réfléchis…' : 'Thinking…',
    speaking: fr ? 'Ton professeur parle' : 'Your tutor is speaking',
    idle: fr ? 'À toi de parler' : 'Your turn',
  }[state]

  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    const box = transcript.current
    if (box) box.scrollTop = reading || thinking ? box.scrollHeight : 0
  }, [caption, reading, thinking])

  async function send(text: string) {
    setFailed(false)
    setSpoken(text)
    const reply = await onAsk(text)
    if (!mounted.current) return
    if (reply) speak(reply)
    else setFailed(true)
  }

  return <section className="cd-voice" data-state={state}>
    <div className="cd-voice-center">
      <div className="cd-orb" ref={orb} aria-hidden="true"><span /></div>
      <p className="font-semibold" role="status">{status}</p>
    </div>
    <div className="cd-caption" ref={transcript}>
      {phase === 'idle' && (thinking || failed) && spoken && <p>{spoken}</p>}
      {phase === 'idle' && !thinking && !failed && answer && <p>{reading ? caption : answer}</p>}
      {phase === 'idle' && !answer && !thinking && !failed && <p>{fr
        ? 'Appuie sur le micro et pose ta question. Après une pause, elle sera envoyée au professeur.'
        : 'Tap the microphone and ask a question. Your question is sent after you pause.'}</p>}
      {phase === 'recording' && <p>{fr ? 'Fais une pause pour envoyer, ou appuie sur le carré.' : 'Pause to send, or tap the square.'}</p>}
    </div>
    {error}
    {playbackError && <p role="alert" className="text-sm text-red-800">{copy.browserError}</p>}
    <div className="cd-voice-controls">
      {reading && <button className="cd-icon-button" type="button" onClick={stop} aria-label={copy.stop} title={copy.stop}><Square className="size-4" fill="currentColor" /></button>}
      {failed && phase === 'idle' && <button type="button" className="min-h-11 px-2 text-sm underline" disabled={disabled} onClick={() => void send(spoken)}>{copy.retry}</button>}
      <LearningMicrophone copy={copy} disabled={disabled} onBusy={onBusy} onText={text => void send(text)}
        voice onPhase={setPhase} onLevel={value => orb.current?.style.setProperty('--level', String(value))} />
    </div>
  </section>
}

function TextConversation({ language, copy, messages, question, onBusy, onChange, onAsk, disabled, busy, thinking, error }: TutorProps) {
  const fr = language === 'fr'
  const input = useRef<HTMLTextAreaElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<MicPhase>('idle')
  const [sent, setSent] = useState('')
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [messages, thinking])
  const send = async () => {
    if (busy || disabled || !question.trim()) return
    setSent(question)
    const reply = await onAsk(question.trim())
    if (reply) onChange('')
    setSent('')
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }))
  }
  return <>
    <div className="cd-thread" ref={thread} role="log" aria-label={copy.tutor}>
      {!messages.length && !thinking && <div className="cd-chat-starters">
        <p>{fr ? 'Que veux-tu éclaircir dans cette leçon ?' : 'What would you like to go over?'}</p>
        {(fr ? ['Donne-moi un autre exemple.', 'Explique plus simplement.'] : ['Give me another example.', 'Explain in simpler terms.']).map(prompt =>
          <button key={prompt} type="button" disabled={disabled || busy} onClick={() => { onChange(prompt); input.current?.focus() }}>{prompt}</button>)}
      </div>}
      {messages.map((message, index) => <div key={index} className={message.role === 'user' ? 'cd-chat-user' : 'cd-chat-reply'}>
        <Markdown>{message.content}</Markdown>
        {message.role === 'assistant' && <LearningReader text={message.narration || spokenText(message.content)} language={language} copy={copy} />}
      </div>)}
      {thinking && <>
        {sent && <p className="cd-chat-user">{sent}</p>}
        <p role="status" className="flex items-center gap-2 text-sm text-[var(--cd-muted)]"><Loader2 className="size-4 animate-spin" />{copy.thinking}</p>
      </>}
    </div>
    {error}
    <form className="cd-composer" onSubmit={event => { event.preventDefault(); void send() }}>
      <textarea ref={input} rows={2} maxLength={3000} aria-label={copy.ask} placeholder={copy.askPlaceholder}
        value={thinking ? '' : question} disabled={disabled || busy} onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            void send()
          }
        }} />
      <div className="cd-send-row">
        <LearningMicrophone copy={copy} disabled={disabled || question.length >= 3000} onBusy={onBusy} onPhase={setPhase}
          onText={text => { onChange([question.trim(), text].filter(Boolean).join(' ').slice(0, 3000)); requestAnimationFrame(() => input.current?.focus()) }} />
        {phase === 'transcribing' && <span className="text-sm">{fr ? 'Transcription…' : 'Transcribing…'}</span>}
        <button type="submit" className="cd-icon-button cd-send" aria-label={copy.send} title={copy.send} disabled={disabled || busy || !question.trim()}><ArrowUp className="size-5" /></button>
      </div>
    </form>
  </>
}

export function LearningTutor(props: TutorProps) {
  const { copy, language } = props
  const fr = language === 'fr'
  const [oral, setOral] = useState(false)
  const [info, setInfo] = useState(false)
  return <div className="cd-tutor">
    <header>
      <h3>{copy.tutor}</h3>
      <button type="button" aria-label={copy.micDetails} title={copy.micDetails} className="cd-icon-button" aria-expanded={info} onClick={() => setInfo(!info)}><Info className="size-4" /></button>
    </header>
    {info && <p className="text-sm leading-6 text-[var(--cd-muted)]">{copy.micHint}</p>}
    <div className="cd-tutor-modes" role="group" aria-label={fr ? 'Mode de conversation' : 'Conversation mode'}>
      {[false, true].map(voice => <button type="button" key={String(voice)} aria-pressed={oral === voice} onClick={() => setOral(voice)}>
        {voice ? <AudioLines className="size-4" /> : <MessageSquare className="size-4" />}
        {voice ? (fr ? 'Vocal' : 'Voice') : (fr ? 'Écrit' : 'Text')}
      </button>)}
    </div>
    {oral ? <VoiceConversation {...props} /> : <TextConversation {...props} />}
  </div>
}
