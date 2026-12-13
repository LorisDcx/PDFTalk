'use client'

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { Loader2, Mic, Square, X } from 'lucide-react'
import { encodeVoiceWav, maxVoiceSeconds, trimVoiceSilence } from '@/lib/learning-voice'
import { prepareLocalSpeech, startLocalSpeech } from '@/lib/learning-local-voice'
import { learningError, type LearningCopy } from '@/lib/learning-copy'

type Capture = { local: ReturnType<typeof startLocalSpeech>; context: AudioContext; stream: MediaStream; node: AudioWorkletNode; source: MediaStreamAudioSourceNode; chunks: Float32Array[]; samples: number }
const worklet = `class VoiceCapture extends AudioWorkletProcessor {
  constructor() { super(); this.chunk = new Float32Array(2048); this.offset = 0; }
  process(inputs) { const audio = inputs[0]?.[0]; if (audio) for (const value of audio) {
    this.chunk[this.offset++] = value;
    if (this.offset === this.chunk.length) { this.port.postMessage(this.chunk); this.offset = 0; }
  } return true; }
} registerProcessor('voice-capture', VoiceCapture);`

export type MicPhase = 'idle' | 'permission' | 'recording' | 'transcribing'
export type VoiceControls = { start: () => void; finish: () => void }
type MicrophoneProps = {
  language: string
  copy: LearningCopy
  disabled: boolean
  onBusy: (busy: boolean) => void
  onText: (text: string) => void
  onPhase?: (phase: MicPhase) => void
  onLevel?: (level: number) => void
  voice?: boolean
  controls?: Ref<VoiceControls>
  onSeconds?: (seconds: number) => void
  onError?: (error: string | null) => void
  onStart?: () => void
  onCancel?: () => void
  handsFree?: boolean
}

export function LearningMicrophone({ language, copy, disabled, onText, onBusy, voice = false, onPhase, onLevel, controls, onSeconds, onError, onStart, onCancel, handsFree }: MicrophoneProps) {
  const [state, setState] = useState<MicPhase>('idle')
  useEffect(() => { onPhase?.(state) }, [state, onPhase])
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { onSeconds?.(seconds) }, [onSeconds, seconds])
  useEffect(() => { onError?.(error) }, [onError, error])
  const capture = useRef<Capture | null>(null)
  const busy = useRef(false)
  const alive = useRef(true)
  const controller = useRef<AbortController | null>(null)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopTracks = (value: Capture) => { value.node.port.onmessage = null; value.source.disconnect(); value.node.disconnect(); value.stream.getTracks().forEach(track => track.stop()); void value.context.close() }
  useEffect(() => { alive.current = true; return () => {
    alive.current = false
    onBusy(false)
    if (timer.current) clearInterval(timer.current)
    controller.current?.abort()
    if (capture.current) {
      capture.current.local?.cancel()
      stopTracks(capture.current)
    }
  } }, [onBusy])

  const finish = async (cancel = false) => {
    const value = capture.current
    if (!value) return
    capture.current = null
    if (timer.current) clearInterval(timer.current)
    if (cancel) value.local?.cancel()
    const localText = cancel ? null : value.local?.finish()
    stopTracks(value)
    onLevel?.(0)
    if (cancel) { onCancel?.(); busy.current = false; setState('idle'); onBusy(false); return }
    setState('transcribing')
    const samples = new Float32Array(value.samples)
    let offset = 0
    for (const chunk of value.chunks) { samples.set(chunk, offset); offset += chunk.length }
    const trimmed = trimVoiceSilence(samples, value.context.sampleRate)
    const energy = trimmed.reduce((total, sample) => total + sample * sample, 0) / Math.max(1, trimmed.length)
    const abort = new AbortController()
    controller.current = abort
    let sent = false
    try {
      if (trimmed.length < value.context.sampleRate / 4 || energy < 0.000009) { setError(copy.micEmpty); return }
      const transcript = await localText
      if (!alive.current || abort.signal.aborted) return
      if (transcript && transcript.length <= 3000) { sent = true; onText(transcript); return }
      const response = await fetch('/api/learn/transcribe', { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: encodeVoiceWav(trimmed, value.context.sampleRate), signal: abort.signal })
      const result = await response.json()
      if (!alive.current) return
      if (!response.ok) { setError(learningError(result.code, copy)); return }
      sent = true
      onText(result.text)
    } catch { if (alive.current) setError(copy.micError) }
    finally { busy.current = false; if (alive.current) { setState('idle'); onBusy(false); if (!sent) onCancel?.() } }
  }

  const start = async () => {
    if (busy.current || disabled) return
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') { setError(copy.micUnsupported); onCancel?.(); return }
    onStart?.()
    window.dispatchEvent(new CustomEvent('cramdesk-stop-reading', { detail: voice ? 'tutor' : null }))
    busy.current = true
    onBusy(true)
    setState('permission'); setError(null); setSeconds(0)
    let stream: MediaStream | null = null
    let context: AudioContext | null = null
    try {
      const local = prepareLocalSpeech(language)
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
      if (!alive.current) { stream.getTracks().forEach(track => track.stop()); return }
      context = new AudioContext({ sampleRate: 24000 })
      await context.resume()
      const url = URL.createObjectURL(new Blob([worklet], { type: 'text/javascript' }))
      try { await context.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) }
      if (!alive.current) { stream.getTracks().forEach(track => track.stop()); void context.close(); return }
      const engine = await local
      if (!alive.current) { stream.getTracks().forEach(track => track.stop()); void context.close(); return }
      const source = context.createMediaStreamSource(stream)
      const node = new AudioWorkletNode(context, 'voice-capture')
      const value: Capture = { local: startLocalSpeech(engine, stream.getAudioTracks()[0]), context, stream, node, source, chunks: [], samples: 0 }
      capture.current = value
      let voicedSamples = 0
      let quietSamples = 0
      node.port.onmessage = event => {
        if (capture.current !== value) return
        const remaining = context!.sampleRate * maxVoiceSeconds - value.samples
        const chunk = (event.data as Float32Array).slice(0, remaining)
        if (!chunk.length) return
        value.chunks.push(chunk)
        value.samples += chunk.length
        if (!voice) return
        const volume = Math.sqrt(chunk.reduce((sum, sample) => sum + sample * sample, 0) / chunk.length)
        onLevel?.(Math.min(1, volume * 11))
        if (volume >= 0.012) {
          voicedSamples += chunk.length
          quietSamples = 0
        } else quietSamples += chunk.length
        // Send one turn. A new recording requires a tap or an active hands-free call.
        if (voicedSamples >= value.context.sampleRate * 0.35 && quietSamples >= value.context.sampleRate * (handsFree ? 1.05 : 1.5)) void finish()
      }
      source.connect(node); node.connect(context.destination)
      setState('recording')
      const started = Date.now()
      timer.current = setInterval(() => {
        const elapsed = Math.min(maxVoiceSeconds, Math.floor((Date.now() - started) / 1000))
        setSeconds(elapsed)
        if (handsFree && elapsed >= 12 && voicedSamples < value.context.sampleRate * 0.35) void finish(true)
        else if (elapsed >= maxVoiceSeconds) void finish()
      }, 250)
    } catch (reason) {
      stream?.getTracks().forEach(track => track.stop())
      if (context && context.state !== 'closed') void context.close()
      busy.current = false
      if (alive.current) { onCancel?.(); setState('idle'); onBusy(false); setError(reason instanceof DOMException && ['NotAllowedError', 'PermissionDeniedError'].includes(reason.name) ? copy.micDenied : copy.micError) }
    }
  }
  useImperativeHandle(controls, () => ({ start: () => void start(), finish: () => void finish() }))
  // The voice panel owns its three controls. Dictation has its own inline UI.
  if (voice) return null
  const recording = state === 'recording'
  const label = recording ? copy.micStop
    : state === 'permission' ? copy.micPermission : state === 'transcribing' ? copy.micLoading : copy.micStart
  return <div className="cd-mic">
    <button type="button" className="cd-icon-button" aria-label={label} title={label} aria-pressed={recording}
      disabled={!recording && (disabled || state !== 'idle')} onClick={() => recording ? void finish() : void start()}>
      {recording ? <Square className="size-4" fill="currentColor" /> : state === 'idle' ? <Mic className="size-5" /> : <Loader2 className="size-5 animate-spin" />}
    </button>
    {recording && <>
      <span className="tabular-nums text-sm">{seconds} s</span>
      <button type="button" className="cd-icon-button" aria-label={copy.micCancel} title={copy.micCancel} onClick={() => void finish(true)}><X className="size-5" /></button>
    </>}
    {state !== 'idle' && <span className="sr-only" role="status">{recording ? copy.micRecording : label}</span>}
    {error && <p role="alert" className="w-full text-sm text-red-800">{error}</p>}
  </div>
}
