import { z } from 'zod'

import type { LiveNote } from '@/features/visit'
import { apiUrl } from '@/shared/api'

import type { Device } from './contract'

export const provider_fromConfig_api = z
  .enum(['local', 'antigravity', 'gemini'])
  .optional()
  .parse(process.env.EXPO_PUBLIC_LIVE_PROVIDER)
export const live_fromConfig_api = !!provider_fromConfig_api
const guide_fromConfig_api = provider_fromConfig_api === 'antigravity'
export const video_fromConfig_api = process.env.EXPO_PUBLIC_GEMINI_FRAMES === '1'

export const finding_fromSchema_api = z.object({
  itemId: z.number().int().positive(),
  note: z.string().max(600),
  rating: z
    .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
    .nullable(),
  uncheckedReason: z.string().max(400).nullable(),
  photoRequested: z.boolean().default(false),
})

const event_fromServer_api = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('guidance'), text: z.string().trim().min(1).max(120) }),
  z.object({ type: z.literal('audio'), data: z.string().max(524288) }),
  z.object({ type: z.literal('interrupted') }),
  z.object({ type: z.literal('done') }),
  z.object({ type: z.literal('decision'), action: z.enum(['accept', 'reject']) }),
  finding_fromSchema_api.extend({ type: z.literal('proposal') }),
])

export type AssistantStatus =
  | 'Connecting'
  | 'Antigravity'
  | 'Antigravity vision'
  | 'Gemini voice'
  | 'Gemini vision'
  | 'Local dictation'
type StreamOptions = {
  code: string
  items: { id: number; name: string; room: string; checked: boolean }[]
  frame: Device['frame']
  playback: NonNullable<Device['playback']>
  status: (status_fromWorker_component: AssistantStatus) => void
  guidance: (text_fromServer_api: string) => void
  proposal: (finding_fromWorker_api: z.infer<typeof finding_fromSchema_api>) => void
  decision: (
    action_fromWorker_api: 'accept' | 'reject',
    target_fromVoice_api: LiveNote,
  ) => void
  active: () => LiveNote | undefined
  fallback: (samples_fromQueue_api: number[]) => void
}

export function encodeSpeech(samples_fromMic_api: number[]) {
  const bytes_fromMic_api = new Uint8Array(Int16Array.from(samples_fromMic_api).buffer)
  let text_fromBytes_api = ''
  for (
    let index_fromBytes_api = 0;
    index_fromBytes_api < bytes_fromMic_api.length;
    index_fromBytes_api += 4096
  ) {
    text_fromBytes_api += String.fromCharCode(
      ...bytes_fromMic_api.subarray(index_fromBytes_api, index_fromBytes_api + 4096),
    )
  }
  return btoa(text_fromBytes_api)
}

export function connectAssistant(options_fromClip_api: StreamOptions) {
  const url_fromConfig_api = apiUrl('/api/live').replace(/^http/, 'ws')
  const socket_fromServer_api = new WebSocket(
    url_fromConfig_api,
    'patry.' + options_fromClip_api.code,
  )
  const voice_fromProvider_api = guide_fromConfig_api ? 'Antigravity' : 'Gemini voice'
  let phase_fromSocket_api: 'connecting' | 'live' | 'closed' = 'connecting'
  let audio_fromMic_api: number[] = []
  let target_fromVoice_api: LiveNote | undefined
  let quiet_fromMic_api = 16000
  let timer_fromCamera_api: ReturnType<typeof setInterval> | undefined
  const timeout_fromConnect_api = setTimeout(fallback, 10000)
  const frame_fromDevice_api = video_fromConfig_api
    ? options_fromClip_api.frame
    : undefined

  function close() {
    phase_fromSocket_api = 'closed'
    clearTimeout(timeout_fromConnect_api)
    clearInterval(timer_fromCamera_api)
    socket_fromServer_api.close()
    options_fromClip_api.playback.clear()
  }
  function fallback() {
    if (phase_fromSocket_api === 'closed') return
    close()
    options_fromClip_api.status('Local dictation')
    options_fromClip_api.fallback(audio_fromMic_api)
    audio_fromMic_api = []
  }
  function isLive() {
    return phase_fromSocket_api === 'live'
  }
  function sendAudio() {
    if (socket_fromServer_api.bufferedAmount > 256000) {
      fallback()
      return
    }
    try {
      socket_fromServer_api.send(
        JSON.stringify({
          type: 'audio',
          data: encodeSpeech(audio_fromMic_api.slice(0, 1600)),
        }),
      )
      audio_fromMic_api.splice(0, 1600)
    } catch {
      fallback()
    }
  }
  function sendFrame() {
    if (phase_fromSocket_api !== 'live' || socket_fromServer_api.bufferedAmount > 64000)
      return
    try {
      const image_fromDevice_api = frame_fromDevice_api?.()
      if (!image_fromDevice_api || image_fromDevice_api.length > 150000) {
        options_fromClip_api.status(voice_fromProvider_api)
        return
      }
      socket_fromServer_api.send(
        JSON.stringify({ type: 'frame', data: image_fromDevice_api }),
      )
      options_fromClip_api.status(
        guide_fromConfig_api ? 'Antigravity vision' : 'Gemini vision',
      )
    } catch {
      fallback()
    }
  }

  options_fromClip_api.status('Connecting')
  socket_fromServer_api.onopen = () => {
    if (phase_fromSocket_api === 'closed') return
    socket_fromServer_api.send(
      JSON.stringify({
        type: 'start',
        items: options_fromClip_api.items,
        video: !!frame_fromDevice_api,
      }),
    )
  }
  socket_fromServer_api.onmessage = (event_fromSocket_api: MessageEvent<unknown>) => {
    if (phase_fromSocket_api === 'closed') return
    try {
      if (typeof event_fromSocket_api.data !== 'string') {
        fallback()
        return
      }
      const reply_fromServer_api = event_fromServer_api.parse(
        JSON.parse(event_fromSocket_api.data),
      )
      if (
        reply_fromServer_api.type === 'ready' &&
        phase_fromSocket_api === 'connecting'
      ) {
        clearTimeout(timeout_fromConnect_api)
        phase_fromSocket_api = 'live'
        options_fromClip_api.status(voice_fromProvider_api)
        while (audio_fromMic_api.length >= 1600 && isLive()) {
          sendAudio()
        }
        if (frame_fromDevice_api && isLive())
          timer_fromCamera_api = setInterval(sendFrame, 1000)
        return
      }
      if (phase_fromSocket_api !== 'live') {
        fallback()
        return
      }
      switch (reply_fromServer_api.type) {
        case 'guidance':
          options_fromClip_api.guidance(reply_fromServer_api.text)
          break
        case 'audio':
          options_fromClip_api.playback.play(reply_fromServer_api.data)
          break
        case 'interrupted':
          options_fromClip_api.playback.clear()
          break
        case 'proposal':
          options_fromClip_api.proposal(reply_fromServer_api)
          break
        case 'decision':
          if (
            target_fromVoice_api &&
            options_fromClip_api.active()?.id === target_fromVoice_api.id
          )
            options_fromClip_api.decision(
              reply_fromServer_api.action,
              target_fromVoice_api,
            )
          target_fromVoice_api = undefined
          break
      }
    } catch {
      fallback()
    }
  }
  socket_fromServer_api.onclose = fallback
  socket_fromServer_api.onerror = fallback
  return {
    close,
    transcript(text_fromSpeech_api: string) {
      if (!guide_fromConfig_api || !isLive()) return
      try {
        socket_fromServer_api.send(
          JSON.stringify({ type: 'transcript', data: text_fromSpeech_api }),
        )
      } catch {
        fallback()
      }
    },
    sample(value_fromMic_api: number) {
      if (Math.abs(value_fromMic_api) > 820) {
        if (quiet_fromMic_api >= 8000)
          target_fromVoice_api = options_fromClip_api.active()
        quiet_fromMic_api = 0
      } else quiet_fromMic_api++
      audio_fromMic_api.push(value_fromMic_api)
      if (phase_fromSocket_api === 'live' && audio_fromMic_api.length >= 1600) sendAudio()
      if (phase_fromSocket_api === 'connecting' && audio_fromMic_api.length >= 24000)
        audio_fromMic_api.splice(0, 1600)
    },
  }
}
