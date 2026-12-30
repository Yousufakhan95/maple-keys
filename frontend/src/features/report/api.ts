import { z } from 'zod'

import { ApiError, request } from '@/shared/api'

import {
  applyReview,
  closeoutPath,
  comparisonDocuments,
  readDocument,
  saveDocument,
} from '../comparison/api'
import { visitPath } from '../visit/api'
import type { Visit } from '../visit/visit-slice'

export async function saveCloseout(visit_fromDraft_api: Visit) {
  const root_fromVisit_api = closeoutPath(visit_fromDraft_api)
  const { comparison: comparison_fromVisit_api, review: review_fromVisit_api } =
    comparisonDocuments(visit_fromDraft_api)
  const notes_fromVisit_api = visit_fromDraft_api.notes
    .filter((note_fromList_api) => note_fromList_api.target === 'Report')
    .map((note_fromList_api) => note_fromList_api.text)
  const documents_fromVisit_api = [
    ['comparison', 'items', comparison_fromVisit_api.items],
    ['review', 'decisions', review_fromVisit_api.decisions],
    ['notes', 'notes', notes_fromVisit_api],
  ] as const
  for (const [
    name_fromList_api,
    key_fromList_api,
    entries_fromVisit_api,
  ] of documents_fromVisit_api) {
    const path_fromVisit_api = root_fromVisit_api + '/' + name_fromList_api
    const existing_fromServer_api = await readDocument(path_fromVisit_api)
    const merged_fromVisit_api = completeEntries(
      existing_fromServer_api?.[key_fromList_api],
      entries_fromVisit_api,
    )
    if (!merged_fromVisit_api) continue
    await saveDocument(path_fromVisit_api, {
      ...existing_fromServer_api,
      [key_fromList_api]: merged_fromVisit_api,
    })
    const saved_fromServer_api = await readDocument(path_fromVisit_api)
    if (completeEntries(saved_fromServer_api?.[key_fromList_api], entries_fromVisit_api))
      throw Error('Could not verify the saved closeout records.')
  }
}

function completeEntries(
  saved_fromServer_api: unknown,
  approved_fromVisit_api: readonly (string | { itemId: number })[],
) {
  if (saved_fromServer_api === undefined) return approved_fromVisit_api
  const conflict_fromReview_api = Error(
    'A saved closeout record differs from the reviewed report.',
  )
  const rows_fromServer_api = z.array(z.unknown()).safeParse(saved_fromServer_api)
  if (!rows_fromServer_api.success) throw conflict_fromReview_api
  const merged_fromVisit_api: unknown[] = [...approved_fromVisit_api]
  const matched_fromServer_api = new Set<number>()
  let changed_fromMerge_api =
    rows_fromServer_api.data.length !== approved_fromVisit_api.length
  for (const [
    index_fromList_api,
    row_fromList_api,
  ] of rows_fromServer_api.data.entries()) {
    if (typeof row_fromList_api === 'string') {
      if (approved_fromVisit_api[index_fromList_api] !== row_fromList_api)
        throw conflict_fromReview_api
      continue
    }
    const parsed_fromRow_api = z
      .looseObject({ itemId: z.number().int().positive() })
      .safeParse(row_fromList_api)
    if (!parsed_fromRow_api.success) throw conflict_fromReview_api
    const existing_fromRow_api = parsed_fromRow_api.data
    const position_fromVisit_api = approved_fromVisit_api.findIndex(
      (entry_fromList_api) =>
        typeof entry_fromList_api !== 'string' &&
        entry_fromList_api.itemId === existing_fromRow_api.itemId,
    )
    const expected_fromVisit_api = approved_fromVisit_api[position_fromVisit_api]
    if (
      !expected_fromVisit_api ||
      typeof expected_fromVisit_api === 'string' ||
      matched_fromServer_api.has(position_fromVisit_api) ||
      'decision' in existing_fromRow_api
    )
      throw conflict_fromReview_api
    matched_fromServer_api.add(position_fromVisit_api)
    for (const [key_fromEntry_api, value_fromEntry_api] of Object.entries<unknown>(
      expected_fromVisit_api,
    )) {
      if (!(key_fromEntry_api in existing_fromRow_api)) changed_fromMerge_api = true
      else if (existing_fromRow_api[key_fromEntry_api] !== value_fromEntry_api)
        throw conflict_fromReview_api
    }
    merged_fromVisit_api[position_fromVisit_api] = {
      ...existing_fromRow_api,
      ...expected_fromVisit_api,
    }
  }
  return changed_fromMerge_api ? merged_fromVisit_api : null
}

export async function readCloseout(visit_fromServer_api: Visit) {
  const root_fromVisit_api = closeoutPath(visit_fromServer_api)
  const [comparison_fromServer_api, review_fromServer_api, notes_fromServer_api] =
    await Promise.all(
      ['comparison', 'review', 'notes'].map((name_fromList_api) =>
        readDocument(root_fromVisit_api + '/' + name_fromList_api),
      ),
    )
  const validReview_fromServer_api =
    review_fromServer_api && applyReview(visit_fromServer_api, review_fromServer_api)
  const items_fromDocument_api = z
    .array(z.object({ itemId: z.number().int().positive() }))
    .safeParse(comparison_fromServer_api?.items)
  const compared_fromDocument_api = new Set(
    items_fromDocument_api.data?.map((entry_fromList_api) => entry_fromList_api.itemId),
  )
  const validComparison_fromServer_api =
    items_fromDocument_api.success &&
    visit_fromServer_api.items.every((item_fromList_api) =>
      compared_fromDocument_api.has(item_fromList_api.id),
    )
  let validNotes_fromServer_api = false
  if (notes_fromServer_api) {
    const texts_fromDocument_api = z
      .array(z.string())
      .safeParse(notes_fromServer_api.notes)
    if (texts_fromDocument_api.success) {
      validNotes_fromServer_api = true
      const general_fromVisit_api = visit_fromServer_api.notes.filter(
        (note_fromList_api) => note_fromList_api.target === 'Report',
      )
      const closing_fromDocument_api = texts_fromDocument_api.data.map(
        (text_fromList_api, index_fromList_api) =>
          general_fromVisit_api.find(
            (note_fromList_api) => note_fromList_api.text === text_fromList_api,
          ) ?? {
            id: 'closing-' + String(index_fromList_api),
            target: 'Report' as const,
            text: text_fromList_api,
            source: 'manager',
            created: visit_fromServer_api.date,
            edited: visit_fromServer_api.date,
            moment: null,
            status: 'confirmed' as const,
          },
      )
      visit_fromServer_api.notes = [
        ...visit_fromServer_api.notes.filter(
          (note_fromList_api) => note_fromList_api.target !== 'Report',
        ),
        ...closing_fromDocument_api,
      ]
    }
  }
  if (
    validComparison_fromServer_api &&
    validReview_fromServer_api &&
    validNotes_fromServer_api
  )
    return true
  visit_fromServer_api.closeoutWarning =
    'Some closeout records are missing or invalid. Check the saved records before starting another tenancy.'
  return false
}
export async function reportFiles(visit_fromRecord_api: Visit) {
  const paths_fromVisit_api = [visitPath(visit_fromRecord_api)]
  if (visit_fromRecord_api.type === 'Move-out')
    paths_fromVisit_api.push(closeoutPath(visit_fromRecord_api))
  const files_fromServer_api = []
  for (const path_fromList_api of paths_fromVisit_api) {
    const pdf_fromPath_api = path_fromList_api + '/report.pdf'
    try {
      await request(pdf_fromPath_api, { method: 'HEAD' })
      files_fromServer_api.push({
        name: path_fromList_api.endsWith('/closeout') ? 'Closeout PDF' : 'Inspection PDF',
        path: pdf_fromPath_api,
      })
    } catch (error_fromServer_api) {
      if (!(
        error_fromServer_api instanceof ApiError && error_fromServer_api.status === 404
      ))
        throw error_fromServer_api
    }
  }
  return files_fromServer_api
}
