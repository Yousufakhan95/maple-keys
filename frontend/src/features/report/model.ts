import { apiUrl } from '@/shared/api'
import { dateLabel } from '@/shared/ui'

import { finding } from '../comparison/finding'
import { conditionText } from '../rating/condition'
import { visitPath } from '../visit/api'
import { originalItem } from '../visit/records'
import type { Photo, Visit } from '../visit/visit-slice'

function photoLinks(
  photos_fromVisit_store: Photo[],
  inspection_fromVisit_store: string,
  item_fromVisit_store: number,
  path_fromVisit_store: string,
) {
  return photos_fromVisit_store.flatMap((photo_fromList_store) =>
    photo_fromList_store.inspectionId === inspection_fromVisit_store &&
    photo_fromList_store.itemId === item_fromVisit_store &&
    photo_fromList_store.serverId
      ? [
          apiUrl(
            path_fromVisit_store +
              '/items/' +
              String(item_fromVisit_store) +
              '/photos/' +
              encodeURIComponent(photo_fromList_store.serverId),
          ),
        ]
      : [],
  )
}

export function reportModel(
  visit_fromRecord_store: Visit,
  originals_fromRecord_store: Photo[],
  property_fromRecord_store: string,
) {
  const baseline_fromVisit_store =
    visit_fromRecord_store.type === 'Move-out' &&
    visit_fromRecord_store.baseline?.tenancyId === visit_fromRecord_store.tenancyId
      ? visit_fromRecord_store.baseline
      : null
  const path_fromVisit_store = visitPath(visit_fromRecord_store)
  const counts_fromFindings_store = {
    Worse: 0,
    Improved: 0,
    Unchanged: 0,
    'Cannot compare': 0,
  }
  function notesFor(target_fromItem_store: number | 'Report') {
    return visit_fromRecord_store.notes
      .filter(
        (note_fromVisit_store) => note_fromVisit_store.target === target_fromItem_store,
      )
      .map((note_fromVisit_store) => note_fromVisit_store.text)
  }
  const items_fromVisit_store = visit_fromRecord_store.items.map(
    (item_fromList_store) => {
      const id_fromItem_store = item_fromList_store.id
      const original_fromVisit_store = baseline_fromVisit_store
        ? originalItem(visit_fromRecord_store, id_fromItem_store)
        : null
      const result_fromVisit_store = finding(visit_fromRecord_store, id_fromItem_store)
      if (baseline_fromVisit_store)
        counts_fromFindings_store[result_fromVisit_store.change]++
      return {
        id: id_fromItem_store,
        room: item_fromList_store.room,
        name: item_fromList_store.name,
        age:
          original_fromVisit_store?.ageAtMoveIn ?? item_fromList_store.ageAtMoveIn ?? '',
        previous:
          original_fromVisit_store && baseline_fromVisit_store
            ? {
                condition: conditionText({
                  condition:
                    original_fromVisit_store.rating === null
                      ? {
                          status: 'unchecked',
                          rating: null,
                          reason: original_fromVisit_store.uncheckedReason ?? '',
                        }
                      : { status: 'rated', rating: original_fromVisit_store.rating },
                }),
                notes: original_fromVisit_store.notes.map(
                  (note_fromItem_store) => note_fromItem_store.content,
                ),
                photos: photoLinks(
                  originals_fromRecord_store,
                  baseline_fromVisit_store.id,
                  id_fromItem_store,
                  path_fromVisit_store.replace(/\/move-out$/, '/move-in'),
                ),
              }
            : null,
        current: {
          condition: conditionText(visit_fromRecord_store.answers[id_fromItem_store]),
          notes: notesFor(id_fromItem_store),
          photos: photoLinks(
            visit_fromRecord_store.photos,
            visit_fromRecord_store.id,
            id_fromItem_store,
            path_fromVisit_store,
          ),
        },
        change: result_fromVisit_store.change,
        approved: result_fromVisit_store.approved,
        ratingChange:
          result_fromVisit_store.previous && result_fromVisit_store.current
            ? String(result_fromVisit_store.previous) +
              ' to ' +
              String(result_fromVisit_store.current)
            : 'Cannot compare',
      }
    },
  )
  return {
    property: property_fromRecord_store,
    unit: visit_fromRecord_store.unit,
    tenancy: visit_fromRecord_store.tenancyId,
    type: visit_fromRecord_store.type,
    date: dateLabel(visit_fromRecord_store.date),
    baselineDate: baseline_fromVisit_store
      ? dateLabel(baseline_fromVisit_store.date)
      : null,
    items: items_fromVisit_store,
    counts: counts_fromFindings_store,
    notes: notesFor('Report'),
  }
}
export type ReportModel = ReturnType<typeof reportModel>
export type ReportItem = ReportModel['items'][number]
export type ReportSide = ReportItem['current']

export function reportFingerprint(
  visit_fromRecord_store: Visit,
  originals_fromRecord_store: Photo[],
  property_fromRecord_store: string,
) {
  return JSON.stringify([
    visit_fromRecord_store.propertyId,
    visit_fromRecord_store.id,
    visit_fromRecord_store.baseline?.id,
    reportModel(
      visit_fromRecord_store,
      originals_fromRecord_store,
      property_fromRecord_store,
    ),
  ])
}
