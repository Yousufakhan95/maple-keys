import { z } from 'zod'

import { apiUrl, readJson, request } from '@/shared/api'
import { appendUploadFile } from '@/shared/upload'

import { readFile, releaseFile } from '../visit/files'
import type { Photo } from '../visit/visit-slice'

const photoMetadata_fromSchema_api = z.object({
  clientId: z.string().optional(),
  created: z.string().optional(),
  source: z.enum(['camera', 'library']).optional(),
  captured: z.string().nullable().optional(),
})
const photoRecord_fromSchema_api = z.object({
  id: z.string(),
  itemId: z.number().int().positive().optional(),
  url: z.string(),
  metadata: photoMetadata_fromSchema_api.optional(),
})
const photoReceipt_fromSchema_api = z.object({
  id: z.string(),
  metadata: photoMetadata_fromSchema_api.optional(),
})

export function photosFromApi(
  input_fromResponse_api: unknown,
  visitId_fromInput_api: string,
  itemId_fromInput_api?: number,
): Photo[] {
  const records_fromResponse_api = z
    .array(photoRecord_fromSchema_api)
    .parse(input_fromResponse_api)
  return records_fromResponse_api.map((record_fromList_api) => {
    const itemId_fromRecord_api = record_fromList_api.itemId ?? itemId_fromInput_api
    if (itemId_fromRecord_api === undefined)
      throw Error('Photo response is missing its item ID')
    return {
      id: record_fromList_api.metadata?.clientId ?? record_fromList_api.id,
      inspectionId: visitId_fromInput_api,
      serverId: record_fromList_api.id,
      file: apiUrl(record_fromList_api.url),
      temporary: null,
      state: 'saved',
      created: record_fromList_api.metadata?.created ?? '',
      source: record_fromList_api.metadata?.source ?? 'library',
      itemId: itemId_fromRecord_api,
      captured: record_fromList_api.metadata?.captured ?? null,
    }
  })
}

export async function addPhoto(
  path_fromInput_api: string,
  photo_fromInput_api: Photo,
): Promise<string> {
  if (photo_fromInput_api.serverId) return photo_fromInput_api.serverId
  const uri_fromLocal_api = await readFile(photo_fromInput_api.file)
  if (!uri_fromLocal_api) throw Error('Photo file is unavailable on this device')
  const formData_toServer_api = new FormData()
  try {
    await appendUploadFile(
      formData_toServer_api,
      uri_fromLocal_api,
      photo_fromInput_api.file,
    )
    formData_toServer_api.append(
      'metadata',
      JSON.stringify({
        clientId: photo_fromInput_api.id,
        created: photo_fromInput_api.created,
        source: photo_fromInput_api.source,
        captured: photo_fromInput_api.captured,
      }),
    )
    const response_fromServer_api = await request(
      `${path_fromInput_api}/items/${String(photo_fromInput_api.itemId)}/photos`,
      { method: 'POST', body: formData_toServer_api },
    )
    const receipt_fromServer_api = await readJson(
      response_fromServer_api,
      photoReceipt_fromSchema_api,
    )
    return receipt_fromServer_api.id
  } finally {
    releaseFile(uri_fromLocal_api)
  }
}

export async function deletePhoto(
  path_fromInput_api: string,
  itemId_fromInput_api: number,
  serverId_fromInput_api: string,
): Promise<void> {
  await request(
    `${path_fromInput_api}/items/${String(itemId_fromInput_api)}/photos/${encodeURIComponent(serverId_fromInput_api)}`,
    { method: 'DELETE' },
  )
}

export async function listPhotos(
  path_fromInput_api: string,
  itemId_fromInput_api: number,
): Promise<Photo[]> {
  const response_fromServer_api = await request(
    `${path_fromInput_api}/items/${String(itemId_fromInput_api)}/photos`,
  )
  const records_fromServer_api = await readJson(
    response_fromServer_api,
    z.array(z.unknown()),
  )
  const visitId_fromPath_api = path_fromInput_api.split('/').at(-1) ?? ''
  return photosFromApi(records_fromServer_api, visitId_fromPath_api, itemId_fromInput_api)
}
