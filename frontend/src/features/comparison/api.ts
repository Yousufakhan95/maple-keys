import { z } from 'zod'

import { ApiError, json, request } from '@/shared/api'

import { visitPath } from '../visit/api'
import type { Visit } from '../visit/visit-slice'
import { labels_fromDomain_store, rating_fromSchema_store } from '../visit/visit-slice'
import { finding } from './finding'

const document_fromSchema_api = z.record(z.string(), z.unknown())
const decision_fromSchema_api = z.object({
  itemId: z.number(),
  label: z.enum(labels_fromDomain_store),
  rating: rating_fromSchema_store,
  original: z.number(),
  confirmed: z.boolean(),
})
type Document = z.infer<typeof document_fromSchema_api>
export function closeoutPath(visit_fromRecord_api: Visit) {
  return visitPath(visit_fromRecord_api).replace(/\/move-out$/, '/closeout')
}
export async function readDocument(path_fromInput_api: string) {
  try {
    return document_fromSchema_api.parse(await (await request(path_fromInput_api)).json())
  } catch (error_fromServer_api) {
    if (error_fromServer_api instanceof ApiError && error_fromServer_api.status === 404)
      return null
    throw error_fromServer_api
  }
}
export async function saveDocument(
  path_fromInput_api: string,
  document_fromVisit_api: Document,
) {
  await request(path_fromInput_api, json('PUT', document_fromVisit_api))
}
export function comparisonDocuments(visit_fromRecord_api: Visit) {
  const items_fromVisit_api = visit_fromRecord_api.items.map((item_fromVisit_api) => {
    const {
      previous: previous_fromFinding_api,
      current: current_fromFinding_api,
      change: change_fromFinding_api,
    } = finding(visit_fromRecord_api, item_fromVisit_api.id)
    return {
      itemId: item_fromVisit_api.id,
      previous: previous_fromFinding_api,
      current: current_fromFinding_api,
      change: change_fromFinding_api,
    }
  })
  const decisions_fromVisit_api = items_fromVisit_api.flatMap((item_fromList_api) => {
    const decision_fromAnswer_api =
      visit_fromRecord_api.answers[item_fromList_api.itemId]?.decision
    return decision_fromAnswer_api &&
      finding(visit_fromRecord_api, item_fromList_api.itemId).approved
      ? [{ itemId: item_fromList_api.itemId, ...decision_fromAnswer_api }]
      : []
  })
  return {
    comparison: { items: items_fromVisit_api },
    review: { decisions: decisions_fromVisit_api },
  }
}
export function applyReview(
  visit_fromRecord_api: Visit,
  review_fromServer_api: Document,
) {
  const decisions_fromReview_api = z
    .array(
      z.union([
        decision_fromSchema_api,
        z.object({ itemId: z.number(), decision: z.string() }),
      ]),
    )
    .safeParse(review_fromServer_api.decisions)
  if (!decisions_fromReview_api.success) return false
  for (const entry_fromList_api of decisions_fromReview_api.data) {
    const answer_fromVisit_api = visit_fromRecord_api.answers[entry_fromList_api.itemId]
    if (!answer_fromVisit_api) continue
    if ('decision' in entry_fromList_api)
      answer_fromVisit_api.recordedDecision = entry_fromList_api.decision
    else answer_fromVisit_api.decision = entry_fromList_api
  }
  return true
}
