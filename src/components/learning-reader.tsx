'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Square, Volume2 } from 'lucide-react'
import { spokenText, speechLocale, tutorVoice } from '@/lib/learning-voice'
import type { LearningCopy } from '@/lib/learning-copy'

// Only one browser reader or generated audio player may speak at a time.
export function useLearningSpeech(language: string, captions = false, onFailure?: () => void) {
  const [reading, setReading] = useState(false)
  const [error, setError] = useState(false)
  const [caption, setCaption] = useState('')
  const current = useRef<SpeechSynthesisUtterance | null>(null)
  const player = useRef<HTMLAudioElement | null>(null)
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null)
  const clearTicker = useCallback(() => {
    if (ticker.current) clearInterval(ticker.current)
    ticker.current = null
  }, [])
  const cancel = useCallback(() => {
    clearTicker()
    if (player.current) {
      player.current.pause()
      player.current.removeAttribute('src')
      player.current = null
    }
    if (current.current) {
      current.current = null
      window.speechSynthesis?.cancel()
    }
  }, [clearTicker])
  const stop = useCallback(() => {
    cancel()
    setReading(false)
    setError(false)
    setCaption('')
  }, [cancel])
  useEffect(() => {
    window.addEventListener('cramdesk-stop-reading', stop)
    return () => { window.removeEventListener('cramdesk-stop-reading', stop); cancel() }
  }, [cancel, stop])

  function speak(text: string, audio?: string, onEnded?: () => void) {
    window.dispatchEvent(new CustomEvent('cramdesk-stop-reading', { detail: captions ? 'tutor' : null }))
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (audio) {
      const sound = new Audio()
      player.current = sound
      setError(false)
      setReading(true)
      setCaption(reduceMotion ? text : '')
      sound.ontimeupdate = () => {
        if (reduceMotion || player.current !== sound || !sound.duration) return
        const end = Math.ceil(text.length * sound.currentTime / sound.duration)
        const boundary = text.slice(end).search(/\s/u)
        setCaption(text.slice(0, end + (boundary < 0 || boundary > 16 ? 0 : boundary)))
      }
      sound.onended = () => { if (player.current === sound) { stop(); onEnded?.() } }
      sound.onerror = () => { if (player.current === sound) speak(text, undefined, onEnded) }
      sound.src = 'data:audio/wav;base64,' + audio
      void sound.play().catch(() => { if (player.current === sound) speak(text, undefined, onEnded) })
      return
    }
    const script = spokenText(text)
    const chunks = script && script.length <= 210 ? [script] : (script.match(/[^.!?。！？]+[.!?。！？]*\s*/gu) || [])
      .flatMap(sentence => sentence.match(/[\s\S]{1,210}(?:\s|$)|[\s\S]{1,210}/gu) || [])
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance || !chunks.length) {
      setError(true)
      onFailure?.()
      return
    }
    setError(false)
    setReading(true)
    const voice = tutorVoice(window.speechSynthesis.getVoices?.() || [], language)
    const next = (index: number) => {
      clearTicker()
      if (index >= chunks.length) { stop(); onEnded?.(); return }
      const chunk = chunks[index]
      const utterance = new SpeechSynthesisUtterance(chunk)
      current.current = utterance
      utterance.lang = voice?.lang || speechLocale(language)
      if (voice) utterance.voice = voice
      utterance.rate = 1
      if (captions) {
        const prefix = chunks.slice(0, index).join('')
        const words = [...chunk.matchAll(/\S+\s*/gu)]
        let shown = 0
        const showThrough = (end: number) => {
          if (current.current !== utterance || end <= shown) return
          shown = end
          setCaption(prefix + chunk.slice(0, end))
        }
        // Some browser voices omit word boundaries. Pace those captions
        // approximately until a native boundary is available.
        if (reduceMotion) showThrough(chunk.length)
        else {
          let cursor = 0
          const showWord = () => {
            const word = words[cursor++]
            if (!word) { clearTicker(); return }
            showThrough(word.index! + word[0].length)
          }
          showWord()
          ticker.current = setInterval(showWord, 350)
          utterance.onboundary = event => {
            if (current.current !== utterance || event.name !== 'word') return
            clearTicker()
            const word = words.find(item => item.index! + item[0].length > event.charIndex)
            if (word) showThrough(word.index! + word[0].length)
          }
        }
      }
      utterance.onend = () => { if (current.current === utterance) next(index + 1) }
      utterance.onerror = event => {
        if (current.current !== utterance) return
        stop()
        if (!['canceled', 'interrupted'].includes(event.error)) setError(true)
        onFailure?.()
      }
      try { window.speechSynthesis.speak(utterance) }
      catch { stop(); setError(true); onFailure?.() }
    }
    next(0)
  }
  return { speak, stop, reading, error, caption }
}

export function LearningReader({ text, language, copy }: { text: string; language: string; copy: LearningCopy }) {
  const { reading, error, speak, stop } = useLearningSpeech(language)
  const label = reading ? copy.stop : copy.browserRead
  const hint = reading ? label : language === 'fr' ? 'Lecture sur l’appareil · Gratuite' : 'Read aloud on this device · Free'
  return <div className="cd-reader">
    <button type="button" className="cd-icon-button" aria-label={label} title={hint} aria-pressed={reading}
      onClick={() => reading ? stop() : speak(text)}>
      {reading ? <Square className="size-4" fill="currentColor" /> : <Volume2 className="size-5" />}
    </button>
    {error && <p role="alert" className="text-sm text-red-800">{copy.browserError}</p>}
  </div>
}
