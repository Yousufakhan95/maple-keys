import { finding } from '@/features/comparison/finding'
import type { Photo, Visit } from '@/features/visit'

export function outstanding(
  visit_fromInput_store: Visit,
  originals_fromInput_store: Photo[],
) {
  const evidence_fromVisit_store = [
    ...originals_fromInput_store,
    ...visit_fromInput_store.photos,
    ...visit_fromInput_store.clips,
  ].filter((file_fromVisit_store) => !file_fromVisit_store.serverId)
  const unsaved_fromEvidence_store = new Set<number>()
  let clips_fromEvidence_store = 0
  for (const file_fromList_store of evidence_fromVisit_store) {
    if ('itemId' in file_fromList_store)
      unsaved_fromEvidence_store.add(file_fromList_store.itemId)
    else {
      clips_fromEvidence_store++
      for (const bookmark_fromClip_store of file_fromList_store.bookmarks)
        unsaved_fromEvidence_store.add(bookmark_fromClip_store.itemId)
    }
  }

  const affected_fromVisit_store = new Map<number, string[]>()
  let pending_fromVisit_store = 0
  let decisions_fromVisit_store = 0
  let worse_fromVisit_store = 0
  for (const { id: id_fromItem_store } of visit_fromInput_store.items) {
    const reasons_fromItem_store: string[] = []
    const result_fromItem_store = finding(visit_fromInput_store, id_fromItem_store)
    if (result_fromItem_store.change === 'Worse') worse_fromVisit_store++
    if (
      (visit_fromInput_store.answers[id_fromItem_store]?.condition.status ??
        'pending') === 'pending'
    ) {
      pending_fromVisit_store++
      reasons_fromItem_store.push('Pending')
    }
    if (result_fromItem_store.needsDecision) {
      decisions_fromVisit_store++
      reasons_fromItem_store.push('Decision needed')
    }
    if (unsaved_fromEvidence_store.has(id_fromItem_store))
      reasons_fromItem_store.push('Unsaved evidence')
    if (visit_fromInput_store.composer?.target === id_fromItem_store)
      reasons_fromItem_store.push('Draft note')
    if (reasons_fromItem_store.length)
      affected_fromVisit_store.set(id_fromItem_store, reasons_fromItem_store)
  }
  return {
    affected: affected_fromVisit_store,
    pending: pending_fromVisit_store,
    decisions: decisions_fromVisit_store,
    worse: worse_fromVisit_store,
    evidence: evidence_fromVisit_store.length,
    clips: clips_fromEvidence_store,
  }
}
