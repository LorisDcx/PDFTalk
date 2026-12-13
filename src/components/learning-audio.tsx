'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Headphones, Loader2, Play, Square, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { learningCost } from '@/lib/learning-cost'
import { learningError, type LearningCopy } from '@/lib/learning-copy'
import type { StudyLanguage } from '@/lib/study-language'
import { LearningReader } from '@/components/learning-reader'

// The workspace owns the URLs across lesson changes. Switching the reader
// or collapsing its controls must not cause another paid generation.
export function useLessonRecordings() {
  const [urls, setUrls] = useState(() => new Map<string, string>())
  const current = useRef(urls)
  useEffect(() => () => {
    for (const url of current.current.values()) URL.revokeObjectURL(url)
  }, [])
  function save(key: string, blob: Blob) {
    const next = new Map(current.current)
    if (next.has(key)) return
    if (next.size >= 6) {
      const oldest = next.keys().next().value!
      URL.revokeObjectURL(next.get(oldest)!)
      next.delete(oldest)
    }
    next.set(key, URL.createObjectURL(blob))
    current.current = next
    setUrls(next)
  }
  return { urls, save }
}

export function LearningAudio({ text, summary, language, copy, onUsage, cache }: { cache: ReturnType<typeof useLessonRecordings>; text: string; summary?: string; language: StudyLanguage; copy: LearningCopy; onUsage: () => void }) {
  const fr = language === 'fr'
  const [expanded, setExpanded] = useState(false)
  const [mode, setMode] = useState<'lesson' | 'summary'>('lesson')
  const [voice, setVoice] = useState<'marin' | 'cedar' | 'coral'>('cedar')
  const script = mode === 'summary' && summary ? summary : text
  const key = JSON.stringify([mode, language, voice, script])
  const url = cache.urls.get(key)
  const [playing, setPlaying] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const previewRef = useRef<HTMLAudioElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [speed, setSpeed] = useState(1)
  const audioRef = useRef<HTMLAudioElement>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const busyRef = useRef(false)
  useEffect(() => () => controllerRef.current?.abort(), [])
  useEffect(() => { if (audioRef.current) audioRef.current.playbackRate = speed }, [speed, url])

  useEffect(() => {
    const stop = (event: Event) => {
      for (const player of [audioRef.current, previewRef.current]) {
        if (!(event instanceof CustomEvent) || event.detail !== player) player?.pause()
      }
    }
    window.addEventListener('cramdesk-stop-reading', stop)
    return () => window.removeEventListener('cramdesk-stop-reading', stop)
  }, [])

  const generate = async () => {
    if (busyRef.current || cache.urls.has(key)) return
    setPreviewing(false)
    window.dispatchEvent(new Event('cramdesk-stop-reading'))
    busyRef.current = true
    const controller = new AbortController()
    controllerRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/learn/speech', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: script, voice, language }), signal: controller.signal,
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        setError(learningError(data.code || null, copy))
        return
      }
      const blob = await response.blob()
      if (!blob.size || !blob.type.startsWith('audio/')) throw new Error('Invalid audio')
      if (controller.signal.aborted) return
      cache.save(key, blob)
      onUsage()
    } catch {
      if (!controller.signal.aborted) setError(copy.audioError)
    } finally {
      busyRef.current = false
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  function toggle(player: HTMLAudioElement | null) {
    if (!player) return
    if (player.paused) {
      setError(null)
      void player.play().catch(() => setError(copy.audioError))
    } else player.pause()
  }
  const playLabel = playing ? copy.pause : fr ? 'Réécouter le fichier sans frais' : 'Replay the saved file for free'

  return <section className="cd-audio" aria-label={fr ? 'Cours audio' : 'Audio lesson'}>
    <div className="cd-audio-bar">
      {url ? <div className="cd-reader"><button type="button" className="cd-icon-button" aria-label={playLabel} title={playLabel}
        aria-pressed={playing} onClick={() => toggle(audioRef.current)}>
        {playing ? <Square className="size-4" fill="currentColor" /> : <Volume2 className="size-5" />}
      </button></div> : <LearningReader key={mode} text={script} language={language} copy={copy} />}
      {summary && <select aria-label={copy.audioContent} value={mode} disabled={loading} onChange={event => {
        window.dispatchEvent(new Event('cramdesk-stop-reading'))
        setError(null)
        setPlaying(false)
        setPreviewing(false)
        setMode(event.target.value as typeof mode)
      }}><option value="lesson">{copy.audioLesson}</option><option value="summary">{copy.audioSummary}</option></select>}
      <button type="button" className="cd-ai-options" aria-expanded={expanded} onClick={() => {
        if (expanded) previewRef.current?.pause()
        setExpanded(value => !value)
      }}>
        <Headphones className="size-4" aria-hidden="true" />{url ? voice[0].toUpperCase() + voice.slice(1) : fr ? 'Audio IA' : 'AI audio'}
        <ChevronDown className={`size-4 ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    </div>
    <div className="cd-audio-extra space-y-3" hidden={!expanded}>
      <p className="text-sm leading-6 text-[var(--cd-muted)]">{url
        ? (fr ? 'Réécoute gratuite pendant cette séance. Télécharge le fichier pour le conserver après avoir quitté le cours.' : 'Replay for free during this session. Download the file to keep it after leaving this course.')
        : (fr ? 'Le haut-parleur lit gratuitement sur ton appareil. L’audio IA crée un fichier téléchargeable. Chaque nouvelle version utilise du quota.' : 'The speaker reads for free on your device. AI audio creates a downloadable file. Each new version uses your allowance.')}</p>
      {!url && script.length > 1100 && <p className="text-sm">{fr ? 'Le fichier sera une version condensée de la leçon.' : 'The file will be a condensed version of the lesson.'}</p>}
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-base">{copy.voice}<select value={voice} onChange={event => {
        window.dispatchEvent(new Event('cramdesk-stop-reading'))
        setError(null)
        setPlaying(false)
        setPreviewing(false)
        setVoice(event.target.value as typeof voice)
      }} disabled={loading} className="mt-1 block min-h-11 rounded-xl border border-[var(--cd-line)] bg-white px-3"><option value="marin">Marin</option><option value="cedar">Cedar</option><option value="coral">Coral</option></select></label>
      {voice === 'cedar' && !url && <>
        <audio ref={previewRef} src={`/tutor-voices/${language}.wav`} preload="none" onPause={() => setPreviewing(false)}
          onPlay={event => { if (event.currentTarget.paused) return; setPreviewing(true); window.dispatchEvent(new CustomEvent('cramdesk-stop-reading', { detail: previewRef.current })) }} />
        <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--cd-brand-hover)]" disabled={loading}
          onClick={() => toggle(previewRef.current)}>
          {previewing ? <Square className="size-4" /> : <Play className="size-4" />}
          {previewing ? copy.stop : fr ? 'Extrait gratuit' : 'Free sample'}
        </button>
      </>}
      {!url && <Button type="button" variant="outline" disabled={loading} onClick={() => void generate()} className="min-h-11 h-auto gap-2 whitespace-normal text-left">{loading && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />}{loading ? copy.audioLoading : copy.listen}</Button>}
    </div>
    {!url && !loading && <p className="text-sm text-[var(--cd-muted)]">{fr ? `Lecture sur l’appareil · 0 page. Fichier IA · ${learningCost.speech} pages.` : `Device voice · 0 pages. AI file · ${learningCost.speech} pages.`}</p>}
    {loading && <p role="status" className="text-base text-[var(--cd-muted)]">{copy.audioLoading}</p>}
    {url && <>
      <audio ref={audioRef} src={url} controls preload="metadata" className="w-full" aria-label={copy.aiVoice} onPause={() => setPlaying(false)} onPlay={event => { if (event.currentTarget.paused) return; setPlaying(true); window.dispatchEvent(new CustomEvent('cramdesk-stop-reading', { detail: audioRef.current })) }} onError={() => setError(copy.audioError)} />
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-base">{copy.speed}<select value={speed} onChange={event => setSpeed(Number(event.target.value))} className="min-h-11 rounded-xl border border-[var(--cd-line)] bg-white px-2">{[0.75, 1, 1.25, 1.5].map(value => <option value={value} key={value}>{value}×</option>)}</select></label>
        <a href={url} download={`cramdesk-${mode}-${voice}.wav`} className="inline-flex min-h-11 items-center text-base font-semibold text-[var(--cd-brand)] underline underline-offset-4">{copy.download}</a>
      </div>
    </>}
    {error && <p role="alert" className="text-base text-red-800">{error}</p>}
    </div>
  </section>
}
