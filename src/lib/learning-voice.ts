export const maxVoiceSeconds = 60
export const maxVoiceBytes = 44 + 48000 * 2 * maxVoiceSeconds

export function encodeVoiceWav(samples: Float32Array, sampleRate: number) {
  const length = Math.min(samples.length, sampleRate * maxVoiceSeconds)
  const buffer = new ArrayBuffer(44 + length * 2)
  const view = new DataView(buffer)
  const word = (offset: number, value: string) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)) }
  word(0, 'RIFF'); view.setUint32(4, buffer.byteLength - 8, true); word(8, 'WAVE'); word(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); word(36, 'data'); view.setUint32(40, length * 2, true)
  for (let i = 0; i < length; i++) { const value = Math.max(-1, Math.min(1, samples[i])); view.setInt16(44 + i * 2, value * (value < 0 ? 32768 : 32767), true) }
  return buffer
}

// Validate actual PCM duration instead of trusting a duration supplied by the client.
export function voiceWavSeconds(buffer: ArrayBuffer): number | null {
  if (buffer.byteLength < 44 || buffer.byteLength > maxVoiceBytes) return null
  const view = new DataView(buffer)
  const word = (offset: number, value: string) => [...value].every((char, index) => view.getUint8(offset + index) === char.charCodeAt(0))
  if (!word(0, 'RIFF') || !word(8, 'WAVE') || !word(12, 'fmt ') || !word(36, 'data') ||
      view.getUint32(4, true) !== buffer.byteLength - 8 || view.getUint32(16, true) !== 16 ||
      view.getUint16(20, true) !== 1 || view.getUint16(22, true) !== 1 || view.getUint16(34, true) !== 16 || view.getUint16(32, true) !== 2) return null
  const sampleRate = view.getUint32(24, true)
  const bytes = view.getUint32(40, true)
  if (![16000, 22050, 24000, 32000, 44100, 48000].includes(sampleRate) || bytes !== buffer.byteLength - 44 || bytes % 2 || view.getUint32(28, true) !== sampleRate * 2) return null
  const seconds = bytes / (sampleRate * 2)
  return seconds >= 0.25 && seconds <= maxVoiceSeconds ? seconds : null
}

export function spokenText(markdown: string) {
  return markdown.replace(/```[\s\S]*?```/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_`>]/g, '').trim()
}

const voiceLocales: Record<string, [string, RegExp]> = {
  fr: ['fr-FR', /henri|rémi|remi|thomas|paul|mathieu|antoine/i],
  en: ['en-US', /andrew|brian|guy|ryan|aaron|daniel|alex|evan|oliver|\bmale\b/i],
  de: ['de-DE', /conrad|killian|markus|stefan|yannick/i],
  es: ['es-MX', /jorge|alvaro|álvaro|diego|pablo|juan|raul/i],
  it: ['it-IT', /diego|gianni|luca|cosimo/i],
  pt: ['pt-BR', /antonio|antônio|daniel|felipe/i],
  zh: ['zh-CN', /yunxi|yunjian|yunyang|kangkang|li-mu/i],
  ja: ['ja-JP', /keita|naoki|ichiro|otoya|takumi/i],
  ar: ['ar-SA', /hamed|shakir|naayf|maged|omar/i],
}

export function speechLocale(language: string) { return voiceLocales[language]?.[0] || language }

export function tutorVoice(voices: SpeechSynthesisVoice[], language: string) {
  const preferred = voiceLocales[language]
  if (!preferred) return
  const score = (voice: SpeechSynthesisVoice) =>
    (/natural|neural|premium|enhanced|multilingual/i.test(voice.name) ? 8 : 0) +
    (preferred[1].test(voice.name) ? 5 : 0) +
    (voice.lang.replace('_', '-') === preferred[0] ? 2 : 0) + (voice.default ? 1 : 0)
  return voices.filter(v => v.lang.split(/[-_]/)[0].toLowerCase() === language)
    .sort((a, b) => score(b) - score(a))[0]
}

// Retain quiet syllables on either edge, and every pause within the question.
export function trimVoiceSilence(samples: Float32Array, rate: number) {
  const windowSize = Math.round(rate * 0.02)
  let first = -1, last = 0
  for (let i = 0; i < samples.length; i += windowSize) {
    const end = Math.min(samples.length, i + windowSize)
    let energy = 0
    for (let j = i; j < end; j++) energy += samples[j] ** 2
    if (energy / (end - i) < 0.000009) continue
    if (first < 0) first = i
    last = end
  }
  return first === -1 ? samples.subarray(0, 0) : samples.subarray(Math.max(0, first - rate / 4), last + rate / 4)
}
