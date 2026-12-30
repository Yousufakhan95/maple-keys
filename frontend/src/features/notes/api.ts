import { z } from 'zod'

import { json, readJson, request } from '@/shared/api'

import type { Clip, Note, Visit } from '../visit/visit-slice'

const noteRecord_fromSchema_api = z.object({
  id: z.string(),
  clientId: z.string().optional(),
  itemId: z.number().int().nonnegative().optional(),
  source: z.string(),
  content: z.string(),
  recordingId: z.string().optional(),
  timeMs: z.number().int().nonnegative().optional(),
})
const noteReceipt_fromSchema_api = z.object({ id: z.string() })

export function notesFromApi(
  input_fromResponse_api: unknown,
  clips_fromInput_api: Clip[],
): Visit['notes'] {
  const records_fromResponse_api = z
    .array(noteRecord_fromSchema_api)
    .parse(input_fromResponse_api)
  return records_fromResponse_api.map((record_fromList_api) => {
    const clip_fromNote_api = record_fromList_api.recordingId
      ? clips_fromInput_api.find(
          (clip_fromList_api) =>
            clip_fromList_api.serverId === record_fromList_api.recordingId,
        )
      : undefined
    const note_fromRecord_api: Note & { status: 'confirmed' } = {
      id: record_fromList_api.clientId ?? record_fromList_api.id,
      serverId: record_fromList_api.id,
      target:
        record_fromList_api.itemId && record_fromList_api.itemId > 0
          ? record_fromList_api.itemId
          : 'Report',
      text: record_fromList_api.content,
      source: record_fromList_api.source,
      created: '',
      edited: '',
      moment: record_fromList_api.recordingId
        ? {
            clipId: clip_fromNote_api?.id ?? record_fromList_api.recordingId,
            offset: (record_fromList_api.timeMs ?? 0) / 1000,
          }
        : null,
      status: 'confirmed',
    }
    return note_fromRecord_api
  })
}

export async function addNote(
  path_fromInput_api: string,
  note_fromInput_api: Note,
  recordingId_fromInput_api?: string,
): Promise<string> {
  const body_fromNote_api = {
    clientId: note_fromInput_api.id,
    ...(typeof note_fromInput_api.target === 'number'
      ? { itemId: note_fromInput_api.target }
      : {}),
    source: note_fromInput_api.source,
    content: note_fromInput_api.text,
    ...(recordingId_fromInput_api ? { recordingId: recordingId_fromInput_api } : {}),
    ...(note_fromInput_api.moment
      ? { timeMs: Math.round(note_fromInput_api.moment.offset * 1000) }
      : {}),
  }
  const response_fromServer_api = await request(
    `${path_fromInput_api}/notes`,
    json('POST', body_fromNote_api),
  )
  const receipt_fromServer_api = await readJson(
    response_fromServer_api,
    noteReceipt_fromSchema_api,
  )
  return receipt_fromServer_api.id
}

export async function editNote(
  path_fromInput_api: string,
  serverId_fromInput_api: string,
  text_fromInput_api: string,
): Promise<void> {
  await request(
    `${path_fromInput_api}/notes/${encodeURIComponent(serverId_fromInput_api)}`,
    json('PATCH', { content: text_fromInput_api }),
  )
}

export async function deleteNote(
  path_fromInput_api: string,
  serverId_fromInput_api: string,
): Promise<void> {
  await request(
    `${path_fromInput_api}/notes/${encodeURIComponent(serverId_fromInput_api)}`,
    { method: 'DELETE' },
  )
}
