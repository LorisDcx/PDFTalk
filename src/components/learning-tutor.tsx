'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, AudioLines, Phone, PhoneOff, Volume2, Info, Loader2, MessageSquare, Square } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { voiceLimits } from '@/lib/plans'
import type { VoiceSink } from '@/lib/tutor-stream'
import { TutorPlayback } from './tutor-playback'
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
  onAsk: (value: string, voice?: 'cedar' | 'device', sink?: VoiceSink) => Promise<{ remaining?: number; limit?: number; text: string; audio?: string; fallback?: 'limit' | 'unavailable' } | null>
  onBusy: (busy: boolean) => void
  busy: boolean
  disabled: boolean
  thinking: boolean
  error: ReactNode
}

function VoiceConversation({ language, copy, onBusy, thinking, disabled, onAsk, error, messages, daily }: TutorProps & { daily: number }) {
  const fr = language === 'fr'
  const [phase, setPhase] = useState<MicPhase>('idle')
  const [spoken, setSpoken] = useState('')
  const [voice, setVoice] = useState<'cedar' | 'device'>(() => {
    try { return localStorage.getItem('cramdesk-tutor-voice') === 'device' ? 'device' : 'cedar' }
    catch { return 'cedar' }
  })
  const [remaining, setRemaining] = useState<number>()
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const [continuous, setContinuous] = useState(false)
  const [generation, setGeneration] = useState(0)
  const [streamText, setStreamText] = useState('')
  const [playback] = useState(() => new TutorPlayback())
  const mic = useRef<{ start: () => void }>(null)
  const active = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const turn = useRef<AbortController | null>(null)
  const lastAudio = useRef<string | undefined>(undefined)
  const orb = useRef<HTMLDivElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const last = messages.at(-1)
  const answer = last?.role === 'assistant' ? (last.narration || spokenText(last.content)) : ''
  const endLoop = useCallback(() => {
    active.current = false
    setContinuous(false)
    if (timer.current) clearTimeout(timer.current)
  }, [])
  const { speak, reading, caption, stop, error: playbackError } = useLearningSpeech(language, true, endLoop)
  const playing = reading || !!streamText
  const state = phase !== 'idle' ? phase : playing ? 'speaking' : thinking ? 'thinking' : 'idle'
  const status = {
    permission: copy.micPermission,
    recording: fr ? 'Je t’écoute…' : 'Listening…',
    transcribing: copy.micLoading,
    thinking: fr ? 'Je réfléchis…' : 'Thinking…',
    speaking: fr ? 'Ton professeur parle' : 'Your tutor is speaking',
    idle: fr ? 'À toi de parler' : 'Your turn',
  }[state]

  const interrupt = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    turn.current?.abort()
    playback.stop()
    setStreamText('')
    stop()
  }, [playback, stop])
  const hangUp = useCallback(() => {
    endLoop()
    interrupt()
    setGeneration(n => n + 1)
    setPhase('idle')
    orb.current?.style.setProperty('--level', '0')
  }, [endLoop, interrupt])
  useEffect(() => {
    const hide = () => { if (document.hidden) hangUp() }
    const silence = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.detail !== 'tutor') hangUp()
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', hangUp)
    window.addEventListener('cramdesk-stop-reading', silence)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', hangUp)
      window.removeEventListener('cramdesk-stop-reading', silence)
      active.current = false
      if (timer.current) clearTimeout(timer.current)
      turn.current?.abort()
      playback.close()
    }
  }, [hangUp, playback])
  useEffect(() => {
    const box = transcript.current
    if (box) box.scrollTop = playing || thinking ? box.scrollHeight : 0
  }, [caption, streamText, playing, thinking])

  function listenAfterPlayback() {
    setStreamText('')
    if (!active.current) return
    timer.current = setTimeout(() => {
      if (active.current && !document.hidden) mic.current?.start()
    }, 350)
  }

  function beginCall() {
    playback.prepare()
    active.current = true
    setContinuous(true)
    timer.current = setTimeout(() => {
      if (active.current && !document.hidden) mic.current?.start()
    }, 0)
  }

  async function send(text: string) {
    setFailed(false)
    setSpoken(text)
    setNotice('')
    playback.reset()
    const caller = new AbortController()
    turn.current = caller
    const reply = await onAsk(text, voice, {
      signal: caller.signal,
      push: (frame, answer) => playback.push(frame, answer, setStreamText),
    })
    if (caller.signal.aborted) return
    if (!reply) { setFailed(true); endLoop(); return }
    if (reply.remaining !== undefined) setRemaining(reply.remaining)
    lastAudio.current = reply.audio
    if (reply.fallback === 'limit') {
      setNotice(fr ? 'Limite de Cedar atteinte. Lecture sur ton appareil.' : 'Cedar limit reached. Using device voice.')
      setVoice('device')
    } else if (reply.fallback) {
      if (playback.finish(() => setStreamText(''))) {
        setNotice(fr ? 'Audio interrompu. La réponse complète est disponible à l’écrit.' : 'Audio interrupted. The full answer is in the chat.')
        playback.reset()
        setStreamText('')
        endLoop()
        return
      }
      setNotice(fr ? 'Cedar indisponible. Lecture sur cet appareil.' : 'Cedar unavailable. Using device voice.')
    }
    if (playback.finish(listenAfterPlayback)) return
    speak(reply.text, reply.audio, listenAfterPlayback)
  }

  const count = remaining === undefined
    ? (fr ? `${daily} par jour` : `${daily} per day`)
    : (fr ? `${remaining} sur ${daily} restantes` : `${remaining} of ${daily} left`)
  const replay = () => {
    if (voice === 'cedar' && playback.replay(setStreamText, () => setStreamText(''))) return
    speak(answer, voice === 'cedar' ? lastAudio.current : undefined)
  }

  return <section className="cd-voice" data-state={state}>
    <select aria-label={fr ? 'Voix du professeur' : 'Tutor voice'} className="min-h-11 max-w-full rounded-xl border border-[var(--cd-line)] bg-white px-3 text-sm"
      value={voice} disabled={state !== 'idle' || continuous} onChange={event => {
        setVoice(event.target.value as typeof voice)
        setNotice('')
        try { localStorage.setItem('cramdesk-tutor-voice', event.target.value) } catch {}
      }}>
      <option value="cedar">Cedar · {fr ? 'IA' : 'AI'} · {count}</option>
      <option value="device">{fr ? 'Voix de l’appareil' : 'Device voice'}</option>
    </select>
    {notice && <p className="text-center text-sm" role="status">{notice}</p>}
    <div className="cd-voice-center">
      <div className="cd-orb" ref={orb} aria-hidden="true"><span /></div>
      <p className="font-semibold" role="status">{status}</p>
    </div>
    <div className="cd-caption" ref={transcript}>
      {phase === 'idle' && (playing ? <p>{streamText || caption}</p> : (thinking || failed) ? <p>{spoken}</p> :
        <p>{answer || (fr ? 'Pose une question au micro ou démarre une discussion mains libres.' : 'Tap the mic for one question or start a hands-free conversation.')}</p>)}
      {phase === 'recording' && <p>{continuous ? (fr ? 'Après ma réponse, le micro se rouvre.' : 'The mic reopens after my reply.') :
        (fr ? 'Fais une pause pour envoyer, ou appuie sur le carré.' : 'Pause to send, or tap the square.')}</p>}
    </div>
    {error}
    {playbackError && <p role="alert" className="text-sm text-red-800">{copy.browserError}</p>}
    <div className="cd-voice-controls">
      {state === 'idle' && answer && !failed && !continuous && <button type="button" className="cd-icon-button"
        aria-label={fr ? 'Réécouter la réponse' : 'Replay answer'} title={fr ? 'Réécouter la réponse' : 'Replay answer'}
        onClick={replay}><Volume2 className="size-5" /></button>}
      {(playing || thinking) && !continuous && <button className="cd-icon-button" type="button" onClick={interrupt} aria-label={copy.stop} title={copy.stop}><Square className="size-4" fill="currentColor" /></button>}
      {failed && phase === 'idle' && <button type="button" className="min-h-11 px-2 text-sm underline" disabled={disabled} onClick={() => void send(spoken)}>{copy.retry}</button>}
      <LearningMicrophone key={generation} language={language} copy={copy} disabled={disabled && !playing}
        onBusy={onBusy} onText={text => void send(text)} controls={mic} onStart={() => {
          interrupt()
          playback.prepare()
        }} onCancel={endLoop} handsFree={continuous} voice onPhase={setPhase}
        onLevel={value => orb.current?.style.setProperty('--level', String(value))} />
      {continuous && <button type="button" className="cd-hangup" aria-label={fr ? 'Raccrocher' : 'End call'} title={fr ? 'Raccrocher' : 'End call'} onClick={hangUp}><PhoneOff className="size-5" /></button>}
      {!continuous && state === 'idle' && !failed && <button type="button" disabled={disabled} onClick={beginCall} className="cd-handsfree"
        title={fr ? 'Le micro se rouvre après chaque réponse' : 'Reopen the microphone after each answer'}>
        <Phone className="size-4" />{fr ? 'Mains libres' : 'Hands-free'}
      </button>}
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
        <LearningMicrophone language={language} copy={copy} disabled={disabled || question.length >= 3000} onBusy={onBusy} onPhase={setPhase}
          onText={text => { onChange([question.trim(), text].filter(Boolean).join(' ').slice(0, 3000)); requestAnimationFrame(() => input.current?.focus()) }} />
        {phase === 'transcribing' && <span className="text-sm">{fr ? 'Transcription…' : 'Transcribing…'}</span>}
        <button type="submit" className="cd-icon-button cd-send" aria-label={copy.send} title={copy.send} disabled={disabled || busy || !question.trim()}><ArrowUp className="size-5" /></button>
      </div>
    </form>
  </>
}

export function LearningTutor(props: TutorProps) {
  const { copy, language } = props
  const { profile } = useAuth()
  const limits = voiceLimits(profile?.current_plan ?? null, profile?.subscription_status !== 'active')
  const fr = language === 'fr'
  const [oral, setOral] = useState(false)
  const [info, setInfo] = useState(false)
  return <div className="cd-tutor">
    <header>
      <h3>{copy.tutor}</h3>
      <button type="button" aria-label={copy.micDetails} title={copy.micDetails} className="cd-icon-button" aria-expanded={info} onClick={() => setInfo(!info)}><Info className="size-4" /></button>
    </header>
    {info && <p className="text-sm leading-6 text-[var(--cd-muted)]">{copy.micHint.replace('{dictation}', String(limits.dictation)).replace('{voice}', String(limits.voice))}</p>}
    <div className="cd-tutor-modes" role="group" aria-label={fr ? 'Mode de conversation' : 'Conversation mode'}>
      {[false, true].map(voice => <button type="button" key={String(voice)} aria-pressed={oral === voice} onClick={() => setOral(voice)}>
        {voice ? <AudioLines className="size-4" /> : <MessageSquare className="size-4" />}
        {voice ? (fr ? 'Vocal' : 'Voice') : (fr ? 'Écrit' : 'Text')}
      </button>)}
    </div>
    {oral ? <VoiceConversation {...props} daily={limits.voice} /> : <TextConversation {...props} />}
  </div>
}
