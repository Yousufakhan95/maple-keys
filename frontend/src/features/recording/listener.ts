import { z } from 'zod'

import type { Item, LiveNote } from '@/features/visit'
import { uid } from '@/features/visit'
import { apiUrl, readJson } from '@/shared/api'

import type { Device } from './contract'
import type { AssistantStatus } from './stream'
import {
  connectAssistant,
  encodeSpeech,
  finding_fromSchema_api,
  live_fromConfig_api,
  provider_fromConfig_api,
} from './stream'

const response_fromSchema_api = z.object({
  room: z.string().nullable(),
  transcript: z.string().optional(),
  provider: z.enum(['Whisper', 'Gemini']).default('Whisper'),
  action: z.enum(['correct', 'accept', 'reject', 'propose', 'ignore']).default('propose'),
  question: z.string().max(120).optional(),
  viewRequests: z
    .array(
      z.object({
        itemId: z.number().int().positive(),
        prompt: z.string().trim().min(1).max(200),
      }),
    )
    .default([]),
  findings: z.array(
    finding_fromSchema_api.extend({ timeMs: z.number().int().nonnegative() }),
  ),
})
const port_fromConfig_api = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .parse(process.env.EXPO_PUBLIC_NOTES_PORT)
export const liveNotes_fromConfig_api =
  live_fromConfig_api || Boolean(port_fromConfig_api)

export type Turn = {
  action: z.infer<typeof response_fromSchema_api>['action']
  notes: LiveNote[]
  target: LiveNote | undefined
  question: string | undefined
}

function asNote(
  finding_fromList_api: z.infer<typeof finding_fromSchema_api>,
  provider_fromWorker_api: 'Gemini' | 'Whisper',
  time_fromClip_api: number,
): LiveNote | undefined {
  const content_fromSpeech_api =
    finding_fromList_api.note.trim() || finding_fromList_api.uncheckedReason
  if (!content_fromSpeech_api && !finding_fromList_api.rating) return
  if (finding_fromList_api.rating && finding_fromList_api.uncheckedReason) return
  return {
    id: uid(),
    itemId: finding_fromList_api.itemId,
    content:
      content_fromSpeech_api || 'Rating ' + String(finding_fromList_api.rating) + '/5',
    ratingOnly: !content_fromSpeech_api,
    reason: finding_fromList_api.uncheckedReason ?? undefined,
    provider: provider_fromWorker_api,
    timeMs: time_fromClip_api,
    rating: finding_fromList_api.rating,
    unchecked: !!finding_fromList_api.uncheckedReason,
    photoRequested: finding_fromList_api.photoRequested || undefined,
  }
}

export function startListening(
  listen_fromDevice_component: NonNullable<Device['listen']>,
  items_fromVisit_component: Item[],
  active_fromSession_component: () => LiveNote | undefined,
  suggest_fromSession_component: (turn_fromSpeech_component: Turn) => void,
  requestView_fromSession_component: (
    prompt_fromSpeech_component: string,
    subject_fromSpeech_component: string,
  ) => void,
  unavailable_fromSession_component: () => void,
  device_fromClip_api: Device,
  code_fromInput_api: string | undefined,
  checked_fromDraft_api: (itemId_fromList_api: number) => boolean,
  status_fromWorker_api: (status_fromStream_api: AssistantStatus) => void,
) {
  const url_fromConfig_api = new URL(apiUrl('/api/status'))
  url_fromConfig_api.pathname = '/api/live/listen'
  if (!live_fromConfig_api) {
    url_fromConfig_api.port = port_fromConfig_api ?? ''
    url_fromConfig_api.pathname = '/listen'
  }
  const items_toService_api = items_fromVisit_component.map((item_fromList_api) => ({
    id: item_fromList_api.id,
    room: item_fromList_api.room,
    name: item_fromList_api.name,
  }))
  let room_fromSpeech_api: string | null = null
  const requested_fromSpeech_api = new Set<number>()
  let queue_fromSpeech_api = Promise.resolve()
  let pending_fromSpeech_api = 0
  let buffer_fromMic_api: number[] = []
  let position_fromMic_api = 0
  let elapsed_fromMic_api = 0
  let lastVoice_fromMic_api = 0
  let closed_fromSession_api = false
  let target_fromMic_api: LiveNote | undefined
  function flush() {
    const target_fromBuffer_api = target_fromMic_api
    const samples_fromBuffer_api = buffer_fromMic_api
    const offset_fromBuffer_api = Math.round(
      (elapsed_fromMic_api - samples_fromBuffer_api.length) / 16,
    )
    buffer_fromMic_api = []
    const voiced_fromMic_api = lastVoice_fromMic_api >= 4000
    lastVoice_fromMic_api = 0
    if (!voiced_fromMic_api) return
    if (pending_fromSpeech_api >= 3) {
      unavailable_fromSession_component()
      return
    }
    pending_fromSpeech_api++
    const frame_fromTurn_api = live_fromConfig_api
      ? undefined
      : device_fromClip_api.frame?.()
    queue_fromSpeech_api = queue_fromSpeech_api.then(async () => {
      const abort_fromTimeout_api = new AbortController()
      const timer_fromTimeout_api = setTimeout(() => {
        abort_fromTimeout_api.abort()
      }, 20000)
      try {
        const response_fromService_api = await fetch(url_fromConfig_api.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(code_fromInput_api
              ? { Authorization: 'Bearer ' + code_fromInput_api }
              : {}),
          },
          signal: abort_fromTimeout_api.signal,
          body: JSON.stringify({
            room: room_fromSpeech_api,
            items: items_toService_api,
            pending: target_fromBuffer_api
              ? {
                  itemId: target_fromBuffer_api.itemId,
                  note: target_fromBuffer_api.ratingOnly
                    ? ''
                    : target_fromBuffer_api.content,
                  rating: target_fromBuffer_api.rating,
                  uncheckedReason: target_fromBuffer_api.reason ?? null,
                  photoRequested: target_fromBuffer_api.photoRequested ?? false,
                }
              : null,
            pcm: encodeSpeech(samples_fromBuffer_api),
            frame: frame_fromTurn_api,
          }),
        })
        if (!response_fromService_api.ok) throw Error('Live notes unavailable')
        const result_fromService_api = await readJson(
          response_fromService_api,
          response_fromSchema_api,
        )
        if (result_fromService_api.transcript)
          stream_fromWorker_api?.transcript(result_fromService_api.transcript)
        room_fromSpeech_api = result_fromService_api.room
        for (const request_fromList_api of result_fromService_api.viewRequests) {
          if (
            closed_fromSession_api ||
            requested_fromSpeech_api.has(request_fromList_api.itemId)
          )
            continue
          const item_fromVisit_api = items_toService_api.find(
            (item_fromList_api) => item_fromList_api.id === request_fromList_api.itemId,
          )
          if (!item_fromVisit_api) continue
          requested_fromSpeech_api.add(item_fromVisit_api.id)
          requestView_fromSession_component(
            request_fromList_api.prompt,
            `${item_fromVisit_api.room} · ${item_fromVisit_api.name}`,
          )
          break
        }
        const notes_fromSpeech_api: LiveNote[] = []
        for (const finding_fromList_api of result_fromService_api.findings) {
          if (
            !items_toService_api.some(
              (item_fromList_api) => item_fromList_api.id === finding_fromList_api.itemId,
            ) ||
            finding_fromList_api.timeMs >= samples_fromBuffer_api.length / 16
          )
            continue
          const note_fromWorker_api = asNote(
            finding_fromList_api,
            result_fromService_api.provider,
            offset_fromBuffer_api + finding_fromList_api.timeMs,
          )
          if (note_fromWorker_api) notes_fromSpeech_api.push(note_fromWorker_api)
        }
        if (
          notes_fromSpeech_api.length ||
          result_fromService_api.question ||
          ['accept', 'reject'].includes(result_fromService_api.action)
        )
          suggest_fromSession_component({
            action: result_fromService_api.action,
            target: target_fromBuffer_api,
            notes: notes_fromSpeech_api,
            question: result_fromService_api.question,
          })
      } catch {
        unavailable_fromSession_component()
      } finally {
        clearTimeout(timer_fromTimeout_api)
        pending_fromSpeech_api--
      }
    })
  }
  function dictate(value_fromStream_api: number) {
    buffer_fromMic_api.push(value_fromStream_api)
    if (Math.abs(value_fromStream_api) > 820) {
      if (!lastVoice_fromMic_api) target_fromMic_api = active_fromSession_component()
      lastVoice_fromMic_api = buffer_fromMic_api.length
    }
    if (!lastVoice_fromMic_api && buffer_fromMic_api.length > 8000)
      buffer_fromMic_api.splice(0, 4000)
    if (
      buffer_fromMic_api.length >= 192000 ||
      (lastVoice_fromMic_api &&
        buffer_fromMic_api.length - lastVoice_fromMic_api >= 19200)
    )
      flush()
  }
  let stream_fromWorker_api: ReturnType<typeof connectAssistant> | undefined
  if (
    provider_fromConfig_api &&
    provider_fromConfig_api !== 'local' &&
    code_fromInput_api &&
    device_fromClip_api.playback
  ) {
    try {
      stream_fromWorker_api = connectAssistant({
        code: code_fromInput_api,
        items: items_toService_api.map((item_fromList_api) => ({
          ...item_fromList_api,
          checked: checked_fromDraft_api(item_fromList_api.id),
        })),
        frame: device_fromClip_api.frame,
        playback: device_fromClip_api.playback,
        active: active_fromSession_component,
        status: status_fromWorker_api,
        guidance(text_fromServer_api) {
          requestView_fromSession_component(text_fromServer_api, 'Antigravity')
        },
        proposal(finding_fromWorker_api) {
          if (
            !items_toService_api.some(
              (item_fromList_api) =>
                item_fromList_api.id === finding_fromWorker_api.itemId,
            )
          )
            return
          const note_fromWorker_api = asNote(
            finding_fromWorker_api,
            'Gemini',
            Math.round(elapsed_fromMic_api / 16),
          )
          if (note_fromWorker_api)
            suggest_fromSession_component({
              action: 'propose',
              notes: [note_fromWorker_api],
              target: undefined,
              question: undefined,
            })
        },
        decision(action_fromWorker_api, target_fromVoice_api) {
          suggest_fromSession_component({
            action: action_fromWorker_api,
            target: target_fromVoice_api,
            notes: [],
            question: undefined,
          })
        },
        fallback(samples_fromQueue_api) {
          stream_fromWorker_api = undefined
          elapsed_fromMic_api -= samples_fromQueue_api.length
          for (const sample_fromQueue_api of samples_fromQueue_api) {
            elapsed_fromMic_api++
            dictate(sample_fromQueue_api)
          }
        },
      })
    } catch {
      status_fromWorker_api('Local dictation')
    }
  } else if (live_fromConfig_api) status_fromWorker_api('Local dictation')
  let disconnect_fromDevice_component: () => void
  try {
    disconnect_fromDevice_component = listen_fromDevice_component({
      unavailable: unavailable_fromSession_component,
      samples(samples_fromStream_api, rate_fromStream_api) {
        if (closed_fromSession_api) return
        for (
          ;
          position_fromMic_api < samples_fromStream_api.length;
          position_fromMic_api += rate_fromStream_api / 16000
        ) {
          const value_fromStream_api = Math.min(
            1,
            Math.max(-1, samples_fromStream_api[Math.floor(position_fromMic_api)] ?? 0),
          )
          elapsed_fromMic_api++
          const sample_fromMic_api = Math.round(value_fromStream_api * 32767)
          if (stream_fromWorker_api && provider_fromConfig_api === 'gemini')
            stream_fromWorker_api.sample(sample_fromMic_api)
          else dictate(sample_fromMic_api)
        }
        position_fromMic_api -= samples_fromStream_api.length
      },
    })
  } catch (error_fromDevice_component) {
    stream_fromWorker_api?.close()
    throw error_fromDevice_component
  }
  return () => {
    closed_fromSession_api = true
    stream_fromWorker_api?.close()
    try {
      disconnect_fromDevice_component()
    } catch {
      unavailable_fromSession_component()
    }
    flush()
    return queue_fromSpeech_api
  }
}
