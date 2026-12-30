import { z } from 'zod'

import { apiUrl, json, readJson, request } from '@/shared/api'
import { appendUploadFile } from '@/shared/upload'

import { readFile, releaseFile } from '../visit/files'
import type { AgentObservation, Clip, LiveNote, Visit } from '../visit/visit-slice'
import {
  observation_fromSchema_store,
  transcriptEntry_fromSchema_store,
} from '../visit/visit-slice'

const bookmark_fromSchema_api = z.object({
  itemId: z.number().int().positive(),
  timeMs: z.number().int().nonnegative(),
})
const recordingMetadata_fromSchema_api = z.object({
  clientId: z.string().optional(),
  created: z.string().optional(),
  sessionId: z.string().optional(),
  durationMs: z.number().nonnegative().optional(),
  audio: z.boolean().optional(),
  video: z.boolean().optional(),
  bookmarks: z.array(bookmark_fromSchema_api).optional(),
})
const recordingRecord_fromSchema_api = z.object({
  id: z.string(),
  url: z.string(),
  contentType: z.string(),
  transcript: z.array(transcriptEntry_fromSchema_store).optional().default([]),
  observations: z.array(observation_fromSchema_store).optional().default([]),
  metadata: recordingMetadata_fromSchema_api.optional(),
})
const recordingReceipt_fromSchema_api = z.object({
  id: z.string(),
  metadata: recordingMetadata_fromSchema_api.optional(),
})

export function recordingsFromApi(
  input_fromResponse_api: unknown,
  visitId_fromInput_api: string,
): { clips: Clip[]; agentOutput: Visit['agentOutput'] } {
  const records_fromResponse_api = z
    .array(recordingRecord_fromSchema_api)
    .parse(input_fromResponse_api)
  const clips_fromResponse_api = records_fromResponse_api.map((record_fromList_api) => {
    const audio_fromMetadata_api = record_fromList_api.metadata?.audio
    const video_fromMetadata_api = record_fromList_api.metadata?.video
    return {
      id: record_fromList_api.metadata?.clientId ?? record_fromList_api.id,
      inspectionId: visitId_fromInput_api,
      serverId: record_fromList_api.id,
      protected: !!(
        record_fromList_api.transcript.length || record_fromList_api.observations.length
      ),
      file: apiUrl(record_fromList_api.url),
      temporary: null,
      state: 'saved' as const,
      created: record_fromList_api.metadata?.created ?? '',
      sessionId: record_fromList_api.metadata?.sessionId ?? '',
      audio:
        audio_fromMetadata_api ?? record_fromList_api.contentType.startsWith('audio/'),
      video:
        video_fromMetadata_api ?? record_fromList_api.contentType.startsWith('video/'),
      duration: (record_fromList_api.metadata?.durationMs ?? 0) / 1000,
      bookmarks: (record_fromList_api.metadata?.bookmarks ?? []).map(
        (bookmark_fromList_api) => ({
          itemId: bookmark_fromList_api.itemId,
          offset: bookmark_fromList_api.timeMs / 1000,
        }),
      ),
    }
  })
  const agentOutput_fromResponse_api: Visit['agentOutput'] =
    records_fromResponse_api.flatMap((record_fromList_api) => {
      const clipId_fromRecord_api =
        record_fromList_api.metadata?.clientId ?? record_fromList_api.id
      return [
        ...record_fromList_api.transcript.map((entry_fromList_api) => ({
          ...entry_fromList_api,
          clipId: clipId_fromRecord_api,
          kind: 'transcript' as const,
        })),
        ...record_fromList_api.observations.map((entry_fromList_api) => ({
          ...entry_fromList_api,
          clipId: clipId_fromRecord_api,
          kind: 'observation' as const,
        })),
      ]
    })
  return { clips: clips_fromResponse_api, agentOutput: agentOutput_fromResponse_api }
}

export async function reviewObservation(
  path_fromInput_api: string,
  recordingId_fromInput_api: string,
  observationId_fromInput_api: string,
  decision_fromInput_api: NonNullable<AgentObservation['decision']>,
): Promise<void> {
  const response_fromServer_api = await request(
    `${path_fromInput_api}/recordings/${encodeURIComponent(recordingId_fromInput_api)}/observations/${encodeURIComponent(observationId_fromInput_api)}/review`,
    json('PUT', { decision: decision_fromInput_api }),
  )
  const observation_fromServer_api = await readJson(
    response_fromServer_api,
    observation_fromSchema_store,
  )
  if (
    observation_fromServer_api.id !== observationId_fromInput_api ||
    observation_fromServer_api.decision !== decision_fromInput_api
  )
    throw Error('API returned a different observation review.')
}

export async function addClip(
  path_fromInput_api: string,
  clip_fromInput_api: Clip,
): Promise<string> {
  if (clip_fromInput_api.serverId) return clip_fromInput_api.serverId
  const uri_fromLocal_api = await readFile(clip_fromInput_api.file)
  if (!uri_fromLocal_api) throw Error('Recording file is unavailable on this device')
  const formData_toServer_api = new FormData()
  try {
    await appendUploadFile(
      formData_toServer_api,
      uri_fromLocal_api,
      clip_fromInput_api.file,
    )
    formData_toServer_api.append(
      'metadata',
      JSON.stringify({
        clientId: clip_fromInput_api.id,
        created: clip_fromInput_api.created,
        sessionId: clip_fromInput_api.sessionId,
        durationMs: Math.round(clip_fromInput_api.duration * 1000),
        audio: clip_fromInput_api.audio,
        video: clip_fromInput_api.video,
        bookmarks: clip_fromInput_api.bookmarks.map((bookmark_fromList_api) => ({
          itemId: bookmark_fromList_api.itemId,
          timeMs: Math.round(bookmark_fromList_api.offset * 1000),
        })),
      }),
    )
    const response_fromServer_api = await request(`${path_fromInput_api}/recordings`, {
      method: 'POST',
      body: formData_toServer_api,
    })
    const receipt_fromServer_api = await readJson(
      response_fromServer_api,
      recordingReceipt_fromSchema_api,
    )
    return receipt_fromServer_api.id
  } finally {
    releaseFile(uri_fromLocal_api)
  }
}

export async function deleteClip(
  path_fromInput_api: string,
  serverId_fromInput_api: string,
): Promise<void> {
  await request(
    `${path_fromInput_api}/recordings/${encodeURIComponent(serverId_fromInput_api)}`,
    { method: 'DELETE' },
  )
}

export async function publishSuggestion(
  path_fromVisit_api: string,
  recordingId_fromServer_api: string,
  note_fromClip_api: LiveNote,
) {
  const response_fromServer_api = await request(
    `${path_fromVisit_api}/recordings/${encodeURIComponent(recordingId_fromServer_api)}/observations`,
    json('POST', {
      clientId: note_fromClip_api.id,
      itemId: note_fromClip_api.itemId,
      timeMs: note_fromClip_api.timeMs,
      content: note_fromClip_api.content,
      source:
        (note_fromClip_api.provider ?? 'Whisper') +
        (note_fromClip_api.rating
          ? ' · Suggested rating ' + String(note_fromClip_api.rating) + '/5'
          : note_fromClip_api.unchecked
            ? ' · Reported unchecked'
            : ''),
    }),
  )
  return readJson(response_fromServer_api, observation_fromSchema_store)
}
