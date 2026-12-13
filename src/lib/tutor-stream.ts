export const tutorStreamType = 'application/x-ndjson'
export type VoiceSink = {
  signal: AbortSignal
  push: (base64: string, answer: string) => void
}

type Reply = {
  answer: string
  mastered: boolean
  source?: { quote: string; page: number | null } | null
  voiceRemaining?: number
  voiceLimit?: number
  fallback?: 'limit' | 'unavailable'
}

type Frame = { type: 'reply'; value: Reply } | { type: 'pcm'; value: string } | { type: 'done' | 'failed' }

// Send the validated text first. The client can still show the complete answer
// if synthesis fails, or if the student interrupts playback.
export function streamTutorReply(reply: Reply, request: AbortSignal,
  generate: (signal: AbortSignal, send: (pcm: string) => void) => Promise<unknown>) {
  const cancel = new AbortController()
  const output = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder()
      const emit = (frame: Frame) => {
        if (!cancel.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(frame) + '\n'))
      }
      emit({ type: 'reply', value: reply })
      try {
        await generate(AbortSignal.any([request, cancel.signal, AbortSignal.timeout(15000)]),
          value => emit({ type: 'pcm', value }))
        emit({ type: 'done' })
      } catch {
        emit({ type: 'failed' })
      } finally {
        if (!cancel.signal.aborted) controller.close()
      }
    },
    cancel() { cancel.abort() },
  })
  return new Response(output, { headers: {
    'Content-Type': tutorStreamType + '; charset=utf-8', 'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no', 'Vary': 'Accept',
  } })
}

export async function readTutorReply(response: Response, sink: VoiceSink) {
  if (!response.body) throw new Error('Empty tutor response')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  let reply: Reply | undefined
  let completed = false
  let received = false
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      pending += decoder.decode(value, { stream: true })
      const lines = pending.split('\n')
      pending = lines.pop()!
      for (const line of lines) {
        const frame: Frame = JSON.parse(line)
        if (frame.type === 'reply') reply = frame.value
        if (frame.type === 'pcm' && reply && !sink.signal.aborted) {
          sink.push(frame.value, reply.answer)
          received = true
        }
        if (frame.type === 'done') completed = true
      }
    }
  } catch (error) {
    await reader.cancel().catch(() => {})
    if (!reply) throw error
  } finally { reader.releaseLock() }
  if (!reply) throw new Error('Missing tutor reply')
  return completed && received ? reply : { ...reply, fallback: 'unavailable' as const }
}
