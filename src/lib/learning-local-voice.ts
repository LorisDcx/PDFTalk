import { speechLocale } from './learning-voice'

type Results = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
interface LocalSpeech {
  processLocally: boolean
  lang: string
  continuous: boolean
  start(track: MediaStreamTrack): void
  stop(): void
  abort(): void
  onresult: (event: { results: Results }) => void
  onerror: () => void
  onend: () => void
}
interface Engine {
  new(): LocalSpeech
  available?: (options: { langs: string[]; processLocally: true }) => Promise<string>
}

// Do not install packs, start another remote recognizer, or delay the existing
// microphone flow if this experimental API is unsupported or slow.
export async function prepareLocalSpeech(language: string) {
  try {
    const browser = window as Window & { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine }
    const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition
    if (!Recognition?.available) return null
    const lang = speechLocale(language)
    const result = await Promise.race([
      Recognition.available({ langs: [lang], processLocally: true }),
      new Promise<null>(resolve => setTimeout(() => resolve(null), 300)),
    ])
    if (result !== 'available') return null
    const engine = new Recognition()
    if (!('processLocally' in engine)) return null
    engine.processLocally = true
    if (!engine.processLocally) return null
    engine.lang = lang
    engine.continuous = true
    return engine
  } catch { return null }
}

export function startLocalSpeech(engine: LocalSpeech | null, track: MediaStreamTrack) {
  if (!engine) return null
  let stopping = false
  let transcript = ''
  let done = false
  let resolve: (text: string) => void
  const result = new Promise<string>(finish => { resolve = finish })
  const settle = (text: string) => {
    if (done) return
    done = true
    resolve(text)
  }
  const cancel = () => {
    settle('')
    try { engine.abort() } catch {}
  }
  engine.onresult = event => {
    transcript = Array.from(event.results).filter(item => item.isFinal)
      .map(item => item[0].transcript.trim()).join(' ').trim()
  }
  // An early end could drop the last words. Prefer the captured audio then.
  engine.onend = () => settle(stopping ? transcript : '')
  engine.onerror = () => settle('')
  try { engine.start(track) } catch { cancel(); return null }
  return {
    cancel,
    finish: async () => {
      stopping = true
      if (!done) {
        try { engine.stop() } catch { cancel() }
      }
      const timer = setTimeout(cancel, 650)
      try { return await result } finally { clearTimeout(timer) }
    },
  }
}
