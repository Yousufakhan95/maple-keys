import { z } from 'zod'

import { ApiError, json, readJson, request } from '@/shared/api'

import { notesFromApi } from '../notes/api'
import { photosFromApi } from '../photos/api'
import { recordingsFromApi } from '../recording/api'
import type { Answer, Ledger, Selection, Visit } from './visit-slice'
import {
  property_fromSchema_api,
  rating_fromSchema_store as rating_fromSchema_api,
  unitDetail_fromSchema_api,
} from './visit-slice'

const propertiesResponse_fromSchema_api = z.object({
  properties: z.record(z.string(), property_fromSchema_api),
})
const statusResponse_fromSchema_api = z.object({ dataReady: z.boolean() })
const visitStatus_fromSchema_api = z.enum(['draft', 'final'])
const inspectionItem_fromSchema_api = z
  .object({
    id: z.number().int().positive(),
    room: z.string(),
    name: z.string(),
    rating: rating_fromSchema_api.nullable(),
    uncheckedReason: z.string().optional(),
    ageAtMoveIn: z.string().optional(),
    noteIds: z.array(z.string()).optional().default([]),
    photoIds: z.array(z.string()).optional().default([]),
  })
  .superRefine((item_fromResponse_api, context_fromValidation_api) => {
    if (
      item_fromResponse_api.rating !== null &&
      item_fromResponse_api.uncheckedReason !== undefined
    )
      context_fromValidation_api.addIssue({
        code: 'custom',
        path: ['uncheckedReason'],
        message: 'Rated items cannot include an unchecked reason',
      })
  })
const fullVisit_fromSchema_api = z.object({
  revision: z.string().min(1),
  id: z.string(),
  tenancyId: z.string(),
  type: z.enum(['move-in', 'move-out']),
  date: z.string(),
  status: visitStatus_fromSchema_api,
  items: z.array(inspectionItem_fromSchema_api).min(1),
  notes: z.array(z.unknown()).optional().default([]),
  photos: z.array(z.unknown()).optional().default([]),
  recordings: z.array(z.unknown()).optional().default([]),
})
const startedVisit_fromSchema_api = z.object({ tenancyId: z.string() })

export function visitPath(visit_fromInput_api: Visit): string {
  const visitType_fromVisit_api =
    visit_fromInput_api.type === 'Move-in' ? 'move-in' : 'move-out'
  return `/api/properties/${encodeURIComponent(visit_fromInput_api.propertyId)}/units/${encodeURIComponent(visit_fromInput_api.unit)}/tenancies/${encodeURIComponent(visit_fromInput_api.tenancyId)}/${visitType_fromVisit_api}`
}

export async function listProperties(): Promise<Ledger['properties']> {
  const status_fromServer_api = await readJson(
    await request('/api/status'),
    statusResponse_fromSchema_api,
  )
  if (!status_fromServer_api.dataReady) throw Error('API storage is unavailable')
  const response_fromServer_api = await request('/api/properties')
  const propertiesResponse_fromServer_api = await readJson(
    response_fromServer_api,
    propertiesResponse_fromSchema_api,
  )
  return Object.entries(propertiesResponse_fromServer_api.properties).map(
    ([propertyId_fromDictionary_api, property_fromDictionary_api]) => ({
      ...property_fromDictionary_api,
      id: propertyId_fromDictionary_api,
    }),
  )
}

export async function loadUnit(
  selection_fromInput_api: Selection,
): Promise<NonNullable<Ledger['unit']>> {
  const response_fromServer_api = await request(unitPath(selection_fromInput_api))
  return readJson(response_fromServer_api, unitDetail_fromSchema_api)
}

export async function startVisit(
  selection_fromInput_api: Selection,
  type_fromInput_api: Visit['type'],
  date_fromInput_api?: string,
): Promise<string> {
  const visitType_fromInput_api =
    type_fromInput_api === 'Move-in' ? 'move-in' : 'move-out'
  const body_fromInput_api = date_fromInput_api ? { date: date_fromInput_api } : {}
  const response_fromServer_api = await request(
    `${unitPath(selection_fromInput_api)}/visits/${visitType_fromInput_api}`,
    json('PUT', body_fromInput_api),
  )
  const visit_fromServer_api = await readJson(
    response_fromServer_api,
    startedVisit_fromSchema_api,
  )
  return visit_fromServer_api.tenancyId
}

export async function loadVisit(
  selection_fromInput_api: Selection,
  tenancyId_fromInput_api: string,
  type_fromInput_api: Visit['type'],
  baseline_fromInput_api: Visit | null,
): Promise<Visit & { revision: string }> {
  const visitType_fromInput_api =
    type_fromInput_api === 'Move-in' ? 'move-in' : 'move-out'
  const path_fromVisit_api = `${unitPath(selection_fromInput_api)}/tenancies/${encodeURIComponent(tenancyId_fromInput_api)}/${visitType_fromInput_api}`
  const response_fromServer_api = await request(path_fromVisit_api)
  const record_fromServer_api = await readJson(
    response_fromServer_api,
    fullVisit_fromSchema_api,
  )
  if (record_fromServer_api.tenancyId !== tenancyId_fromInput_api)
    throw Error('Visit response does not match the requested tenancy')
  if (record_fromServer_api.type !== visitType_fromInput_api)
    throw Error('Visit response does not match the requested type')
  const photos_fromServer_api = photosFromApi(
    record_fromServer_api.photos,
    record_fromServer_api.id,
  )
  const recordings_fromServer_api = recordingsFromApi(
    record_fromServer_api.recordings,
    record_fromServer_api.id,
  )
  const clips_fromServer_api = recordings_fromServer_api.clips
  const notes_fromVisit_api = notesFromApi(
    record_fromServer_api.notes,
    clips_fromServer_api,
  )
  const notesByServerId_fromVisit_api = new Map(
    notes_fromVisit_api.map((note_fromList_api) => [
      note_fromList_api.serverId,
      note_fromList_api,
    ]),
  )
  const items_fromServer_api = record_fromServer_api.items.map((item_fromList_api) => ({
    id: item_fromList_api.id,
    room: item_fromList_api.room,
    name: item_fromList_api.name,
    rating: item_fromList_api.rating,
    uncheckedReason: item_fromList_api.uncheckedReason,
    ...(item_fromList_api.ageAtMoveIn === undefined
      ? {}
      : { ageAtMoveIn: item_fromList_api.ageAtMoveIn }),
    notes: item_fromList_api.noteIds
      .map((noteId_fromList_api) =>
        notesByServerId_fromVisit_api.get(noteId_fromList_api),
      )
      .filter((note_fromList_api) => note_fromList_api !== undefined)
      .map((note_fromList_api) => ({
        id: note_fromList_api.id,
        content: note_fromList_api.text,
      })),
  }))
  const answers_fromServer_api: Record<string, Answer> = Object.fromEntries(
    record_fromServer_api.items.map((item_fromList_api) => {
      const condition_fromItem_api: Answer['condition'] =
        item_fromList_api.rating !== null
          ? { status: 'rated', rating: item_fromList_api.rating }
          : item_fromList_api.uncheckedReason !== undefined
            ? {
                status: 'unchecked',
                rating: null,
                reason: item_fromList_api.uncheckedReason,
              }
            : { status: 'pending', rating: null }
      return [String(item_fromList_api.id), { condition: condition_fromItem_api }]
    }),
  )
  return {
    id: record_fromServer_api.id,
    revision: record_fromServer_api.revision,
    propertyId: selection_fromInput_api.propertyId,
    unit: selection_fromInput_api.unit,
    tenancyId: record_fromServer_api.tenancyId,
    type: type_fromInput_api,
    date: record_fromServer_api.date,
    status: record_fromServer_api.status,
    items: items_fromServer_api,
    baseline:
      type_fromInput_api === 'Move-out' &&
      baseline_fromInput_api?.tenancyId === tenancyId_fromInput_api
        ? {
            id: baseline_fromInput_api.id,
            tenancyId: baseline_fromInput_api.tenancyId,
            date: baseline_fromInput_api.date,
            items: baseline_fromInput_api.items,
          }
        : null,
    selected: items_fromServer_api[0]?.id ?? 0,
    answers: answers_fromServer_api,
    notes: notes_fromVisit_api,
    composer: null,
    photos: photos_fromServer_api,
    clips: clips_fromServer_api,
    agentOutput: recordings_fromServer_api.agentOutput,
  }
}

export async function checkVisit(
  visit_fromInput_api: Visit,
  baseline_fromBook_api: Visit | null,
) {
  const remote_fromServer_api = await loadVisit(
    visit_fromInput_api,
    visit_fromInput_api.tenancyId,
    visit_fromInput_api.type,
    baseline_fromBook_api,
  )
  if (remote_fromServer_api.id !== visit_fromInput_api.id)
    throw Error('This draft has been replaced. Changes remain on this device.')
  return { ...remote_fromServer_api, baselineRevision: baseline_fromBook_api?.revision }
}

export async function finalizeVisit(
  visit_fromServer_api: Awaited<ReturnType<typeof checkVisit>>,
): Promise<void> {
  try {
    await request(
      visitPath(visit_fromServer_api) + '/final',
      json('PUT', {
        revision: visit_fromServer_api.revision,
        baselineRevision: visit_fromServer_api.baselineRevision,
      }),
    )
  } catch (error_fromServer_api) {
    if (error_fromServer_api instanceof ApiError && error_fromServer_api.status === 409)
      throw Error('The inspection changed. Return to review and preview the PDF again.', {
        cause: error_fromServer_api,
      })
    throw error_fromServer_api
  }
}

export async function discardVisit(visit_fromInput_api: Visit): Promise<void> {
  await request(visitPath(visit_fromInput_api), { method: 'DELETE' })
}

function unitPath(selection_fromInput_api: Selection): string {
  return `/api/properties/${encodeURIComponent(selection_fromInput_api.propertyId)}/units/${encodeURIComponent(selection_fromInput_api.unit)}`
}
