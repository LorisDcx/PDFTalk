'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUp, AudioLines, Mic, MicOff, X, Phone, PhoneOff, Volume2, Info, Loader2, MessageSquare, Square } from 'lucide-react'
import { useAuth } from '@/components/auth-provider'
import { voiceLimits } from '@/lib/plans'
import type { VoiceSink } from '@/lib/tutor-stream'
import { TutorPlayback } from './tutor-playback'
import type { LearningMessage } from '@/lib/learning'
import type { LearningCopy } from '@/lib/learning-copy'
import { spokenText } from '@/lib/learning-voice'
import { Markdown } from './learning-markdown'
import { LearningMicrophone, type MicPhase, type VoiceControls } from './learning-microphone'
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
  documentTools?: {
    page?: number
    prompts: string[]
    answerActions: (index: number, voice: boolean) => ReactNode
  }
}

function VoiceConversation({ language, copy, onBusy, thinking, disabled, onAsk, error, messages, daily, documentTools }: TutorProps & { daily: number }) {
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
  const [muted, setMuted] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [micError, setMicError] = useState<string | null>(null)
  const [generation, setGeneration] = useState(0)
  const [streamText, setStreamText] = useState('')
  const [playback] = useState(() => new TutorPlayback())
  const mic = useRef<VoiceControls>(null)
  const turn = useRef<AbortController | null>(null)
  const lastAudio = useRef<string | undefined>(undefined)
  const orb = useRef<HTMLDivElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const last = messages.at(-1)
  const answer = last?.role === 'assistant' ? (last.narration || spokenText(last.content)) : ''
  const endLoop = useCallback(() => {
    setContinuous(false)
    setMuted(false)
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
    idle: muted ? (fr ? 'Micro coupé' : 'Microphone muted') : fr ? 'À toi de parler' : 'Your turn',
  }[state]

  const interrupt = useCallback(() => {
    turn.current?.abort()
    turn.current = null
    playback.stop()
    setStreamText('')
    stop()
  }, [playback, stop])
  const discardRecording = useCallback(() => {
    // Unmounting the recorder also invalidates a pending permission request.
    setGeneration(n => n + 1)
    setPhase('idle')
    setSeconds(0)
    orb.current?.style.setProperty('--level', '0')
  }, [])
  const hangUp = useCallback(() => {
    endLoop()
    interrupt()
    discardRecording()
  }, [endLoop, interrupt, discardRecording])

  // Only an active, unmuted call can reopen the mic after a reply.
  useEffect(() => {
    if (!continuous || muted || state !== 'idle' || disabled) return
    // Start the first turn promptly, keep a short echo guard after playback.
    const timer = setTimeout(() => {
      if (!document.hidden) mic.current?.start()
    }, spoken ? 350 : 0)
    return () => clearTimeout(timer)
  }, [continuous, muted, state, disabled, spoken])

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
      turn.current?.abort()
      playback.close()
    }
  }, [hangUp, playback])
  useEffect(() => {
    const box = transcript.current
    if (box) box.scrollTop = playing || thinking ? box.scrollHeight : 0
  }, [caption, streamText, playing, thinking])

  function toggleMute() {
    if (!muted && (phase === 'permission' || phase === 'recording')) discardRecording()
    setMuted(!muted)
  }

  function beginCall() {
    playback.prepare()
    setContinuous(true)
  }

  async function send(text: string) {
    setFailed(false)
    setSpoken(text)
    setNotice('')
    playback.reset()
    lastAudio.current = undefined
    const caller = new AbortController()
    turn.current = caller
    const reply = await onAsk(text, voice, {
      signal: caller.signal,
      push: (frame, answer) => playback.push(frame, answer, setStreamText),
    })
    if (caller.signal.aborted) return
    turn.current = null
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
    if (playback.finish(() => setStreamText(''))) return
    speak(reply.text, reply.audio)
  }

  const count = remaining === undefined
    ? (fr ? `${daily} par jour` : `${daily} per day`)
    : (fr ? `${remaining} sur ${daily} restantes` : `${remaining} of ${daily} left`)
  const replay = () => {
    if (voice === 'cedar' && playback.replay(setStreamText, () => setStreamText(''))) return
    speak(answer, voice === 'cedar' ? lastAudio.current : undefined)
  }

  const hint = documentTools?.page
    ? (fr ? `Essaie « Explique-moi la page ${documentTools.page} »` : `Try “Explain page ${documentTools.page}”`)
    : (fr ? 'Micro pour une question, téléphone pour une discussion mains libres.' : 'Tap the mic for one question or the phone for a hands-free conversation.')
  const recording = phase === 'recording'
  const capturing = phase !== 'idle'
  const cancel = !continuous && recording
  const sideLabel = continuous
    ? muted ? (fr ? 'Réactiver le micro' : 'Unmute microphone') : (fr ? 'Couper le micro' : 'Mute microphone')
    : cancel ? copy.micCancel : (fr ? 'Réécouter la réponse' : 'Replay answer')
  const callLabel = continuous ? (fr ? 'Raccrocher' : 'End call') : (fr ? 'Mains libres' : 'Hands-free')
  const mainLabel = recording ? copy.send : capturing ? copy.micCancel : playing || thinking || continuous ? copy.stop : copy.speak
  function primaryAction() {
    if (recording) mic.current?.finish()
    else if (capturing) discardRecording()
    else if (playing || thinking) interrupt()
    else mic.current?.start()
  }

  return <section className="cd-voice" data-state={state}>
    <LearningMicrophone key={generation} language={language} copy={copy} disabled={disabled || muted}
      onBusy={onBusy} onText={text => void send(text)} controls={mic} onStart={() => {
        interrupt()
        playback.prepare()
      }} onCancel={endLoop} handsFree={continuous} voice onPhase={setPhase}
      onError={setMicError} onSeconds={setSeconds}
      onLevel={value => orb.current?.style.setProperty('--level', String(value))} />
    <div className="cd-voice-body">
      <select aria-label={fr ? 'Voix du professeur' : 'Tutor voice'} className="min-h-11 max-w-full rounded-xl border border-[var(--cd-line)] bg-white px-3 text-sm"
        value={voice} disabled={state !== 'idle' || continuous} onChange={event => {
          setVoice(event.target.value as typeof voice)
          setNotice('')
          try { localStorage.setItem('cramdesk-tutor-voice', event.target.value) } catch {}
        }}>
        <option value="cedar">Cedar · {fr ? 'IA' : 'AI'} · {count}</option>
        <option value="device">{fr ? 'Voix de l’appareil' : 'Device voice'}</option>
      </select>
      <div className="cd-voice-center">
        <div className="cd-orb" ref={orb} aria-hidden="true"><span /></div>
        <p className="font-semibold"><span role="status">{status}</span>
          {recording && <span className="ms-2 inline-block w-9 text-start tabular-nums text-sm text-[var(--cd-muted)]">{seconds} s</span>}
        </p>
      </div>
      <div className="cd-caption" ref={transcript}>
        {notice && <p className="text-sm" role="status">{notice}</p>}
        {error}
        {micError && <p role="alert" className="text-red-800">{micError}</p>}
        {playbackError && <p role="alert" className="text-red-800">{copy.browserError}</p>}
        {failed && phase === 'idle' && <button type="button" className="min-h-11 px-2 font-semibold underline" disabled={disabled} onClick={() => void send(spoken)}>{copy.retry}</button>}
        {phase === 'idle' && (playing ? <p>{streamText || caption}</p> : (thinking || failed) ? <p>{spoken}</p> :
          muted ? <p>{fr ? 'Réactive le micro pour reprendre la discussion.' : 'Unmute to continue the conversation.'}</p> :
          !micError && !playbackError && !error && <p>{answer || hint}</p>)}
        {state === 'idle' && !failed && !muted && answer && documentTools?.answerActions(messages.length - 1, true)}
        {recording && <p>{continuous ? (fr ? 'Après ma réponse, le micro se rouvre.' : 'The mic reopens after my reply.') :
          (fr ? 'Fais une pause pour envoyer, ou appuie sur le carré.' : 'Pause to send, or tap the square.')}</p>}
      </div>
    </div>
    <div className="cd-voice-controls">
      <button type="button" className="cd-icon-button" aria-label={sideLabel} title={sideLabel}
        disabled={!continuous && !cancel && (!answer || failed || state !== 'idle')}
        aria-pressed={continuous ? muted : undefined} onClick={continuous ? toggleMute : cancel ? discardRecording : replay}>
        {continuous ? (muted ? <MicOff /> : <Mic />) : cancel ? <X /> : <Volume2 />}
      </button>
      <button type="button" className="cd-icon-button cd-voice-main" aria-label={mainLabel} title={mainLabel}
        disabled={state === 'idle' ? disabled || continuous : thinking && !playing && !spoken} onClick={primaryAction}>
        {state === 'idle' && !continuous ? <Mic /> : <Square fill="currentColor" />}
      </button>
      <button type="button" className={continuous ? 'cd-icon-button cd-hangup' : 'cd-icon-button'} aria-label={callLabel}
        title={callLabel} disabled={!continuous && (state !== 'idle' || disabled)} onClick={continuous ? hangUp : beginCall}>
        {continuous ? <PhoneOff /> : <Phone />}
      </button>
    </div>
  </section>
}

function TextConversation({ language, copy, messages, question, onBusy, onChange, onAsk, disabled, busy, thinking, error, documentTools }: TutorProps) {
  const fr = language === 'fr'
  const input = useRef<HTMLTextAreaElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<MicPhase>('idle')
  const [sent, setSent] = useState('')
  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [messages, thinking, error])
  const maxLength = documentTools ? 6000 : 3000
  const send = async (value = question) => {
    if (busy || disabled || !value.trim()) return
    setSent(value)
    const reply = await onAsk(value.trim())
    if (reply && value === question) onChange('')
    setSent('')
    requestAnimationFrame(() => input.current?.focus({ preventScroll: true }))
  }
  return <>
    <div className="cd-thread" ref={thread} role="log" aria-label={copy.tutor}>
      {!messages.length && !thinking && !error && (documentTools ? <div className="cd-chat-starters cd-pdf-prompts">
        <p>{fr ? 'Une notion à éclaircir ? Pose une question sur ton PDF.' : 'Anything unclear? Ask a question about this PDF.'}</p>
        {documentTools.prompts.map(prompt => <button key={prompt} type="button" disabled={disabled || busy} onClick={() => void send(prompt)}>{prompt}</button>)}
      </div> : <div className="cd-chat-starters">
        <p>{fr ? 'Que veux-tu éclaircir dans cette leçon ?' : 'What would you like to go over?'}</p>
        {(fr ? ['Donne-moi un autre exemple.', 'Explique plus simplement.'] : ['Give me another example.', 'Explain in simpler terms.']).map(prompt =>
          <button key={prompt} type="button" disabled={disabled || busy} onClick={() => { onChange(prompt); input.current?.focus() }}>{prompt}</button>)}
      </div>)}
      {messages.map((message, index) => <div key={index} className={message.role === 'user' ? 'cd-chat-user' : 'cd-chat-reply'}>
        {documentTools && message.role === 'user' ? <p className="whitespace-pre-wrap">{message.content}</p> : <Markdown>{message.content}</Markdown>}
        {message.role === 'assistant' && <>
          {documentTools?.answerActions(index, false)}
          <LearningReader text={message.narration || spokenText(message.content)} language={language} copy={copy} />
        </>}
      </div>)}
      {thinking && <>
        {sent && <p className="cd-chat-user">{sent}</p>}
        <p role="status" className="flex items-center gap-2 text-sm text-[var(--cd-muted)]"><Loader2 className="size-4 animate-spin" />{copy.thinking}</p>
      </>}
      {error}
    </div>
    <form className="cd-composer" onSubmit={event => { event.preventDefault(); void send() }}>
      <textarea ref={input} rows={2} maxLength={maxLength} aria-label={copy.ask} placeholder={copy.askPlaceholder}
        value={thinking ? '' : question} disabled={disabled || busy} onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            void send()
          }
        }} />
      <div className="cd-send-row">
        <LearningMicrophone language={language} copy={copy} disabled={disabled || question.length >= maxLength} onBusy={onBusy} onPhase={setPhase}
          onText={text => { onChange([question.trim(), text].filter(Boolean).join(' ').slice(0, maxLength)); requestAnimationFrame(() => input.current?.focus()) }} />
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
