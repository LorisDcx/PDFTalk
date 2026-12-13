// PCM from the server is 24 kHz mono. Schedule chunks on the audio clock,
// independently of when the network delivers them.
export class TutorPlayback {
  private nodes = new Set<AudioBufferSourceNode>()
  private nextTime = 0
  private startTime = 0
  private timer?: ReturnType<typeof setInterval>
  private sealed = false
  private frames: string[] = []
  private text = ''
  private context?: AudioContext
  private onEnd?: () => void

  prepare() {
    try {
      this.context ??= new AudioContext()
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch { /* The ordinary reader can still play the text. */ }
  }

  push(frame: string, text: string, caption: (value: string) => void) {
    const context = this.context
    if (!context || context.state !== 'running' || this.sealed) return
    const raw = atob(frame)
    if (!raw.length || raw.length % 2 !== 0) throw new Error('Invalid PCM')
    const audio = context.createBuffer(1, raw.length / 2, 24000)
    const channel = audio.getChannelData(0)
    for (let i = 0; i < channel.length; i++) {
      const value = raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8)
      channel[i] = (value >= 32768 ? value - 65536 : value) / 32768
    }
    const node = context.createBufferSource()
    node.buffer = audio
    node.connect(context.destination)
    node.onended = () => {
      node.disconnect()
      this.nodes.delete(node)
      this.checkEnd()
    }
    const first = !this.frames.length
    const when = Math.max(this.nextTime, context.currentTime + (first ? 0.1 : 0))
    node.start(when)
    this.nodes.add(node)
    this.nextTime = when + audio.duration
    this.frames.push(frame)
    if (!first) return
    this.text = text
    this.startTime = when
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const breaks = /[\u3040-\u30ff\u4e00-\u9fff]/u.test(text) ? Array.from(text) : text.match(/\S+\s*/gu) || [text]
    let shown = 0
    const tick = () => {
      const elapsed = Math.max(0, context.currentTime - this.startTime)
      const length = this.sealed ? this.nextTime - this.startTime : Math.max(this.nextTime - this.startTime, breaks.length / (breaks.length === text.length ? 5 : 2.8))
      const n = reduce ? breaks.length : 1 + Math.floor(breaks.length * elapsed / length)
      if (n > shown) { shown = n; caption(breaks.slice(0, n).join('')) }
    }
    tick()
    if (!reduce) this.timer = setInterval(tick, 100)
  }

  // This method may run either before or after the final buffer has ended.
  finish(done: () => void) {
    this.sealed = true
    if (!this.frames.length) return false
    this.onEnd = done
    this.checkEnd()
    return true
  }

  private checkEnd() {
    if (!this.sealed || this.nodes.size || !this.onEnd) return
    clearInterval(this.timer)
    const done = this.onEnd
    this.onEnd = undefined
    done()
  }

  replay(caption: (text: string) => void, done: () => void) {
    if (!this.sealed || !this.frames.length) return false
    const frames = this.frames
    this.reset()
    for (const frame of frames) this.push(frame, this.text, caption)
    return this.finish(done)
  }

  stop() {
    clearInterval(this.timer)
    this.onEnd = undefined
    for (const node of this.nodes) {
      node.onended = null
      node.stop()
      node.disconnect()
    }
    this.nodes.clear()
    if (!this.sealed) this.frames = []
    this.nextTime = 0
  }

  reset() {
    this.stop()
    this.frames = []
    this.sealed = false
  }

  close() {
    this.reset()
    void this.context?.close().catch(() => {})
    this.context = undefined
  }
}
