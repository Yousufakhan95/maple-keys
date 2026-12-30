import { originalItem } from '../visit/records'
import type { Visit } from '../visit/visit-slice'
import { suggestDecline } from './local-classifier'

export function finding(visit_fromInput_store: Visit, id_fromInput_store: number) {
  const answer_fromVisit_store = visit_fromInput_store.answers[id_fromInput_store]
  const current_fromAnswer_store = answer_fromVisit_store?.condition.rating
  const previous_fromRecord_store =
    visit_fromInput_store.type === 'Move-out' && visit_fromInput_store.baseline
      ? originalItem(visit_fromInput_store, id_fromInput_store).rating
      : null
  const change_calculateRating_store =
    previous_fromRecord_store === null || current_fromAnswer_store == null
      ? 'Cannot compare'
      : current_fromAnswer_store < previous_fromRecord_store
        ? 'Worse'
        : current_fromAnswer_store > previous_fromRecord_store
          ? 'Improved'
          : 'Unchanged'
  const decision_fromAnswer_store = answer_fromVisit_store?.decision
  const approved_calculateLabel_store =
    change_calculateRating_store === 'Worse' &&
    decision_fromAnswer_store?.confirmed &&
    decision_fromAnswer_store.original === previous_fromRecord_store &&
    decision_fromAnswer_store.rating === current_fromAnswer_store
      ? decision_fromAnswer_store.label
      : null
  return {
    current: current_fromAnswer_store,
    previous: previous_fromRecord_store,
    change: change_calculateRating_store,
    approved: approved_calculateLabel_store,
    needsDecision:
      change_calculateRating_store === 'Worse' && !approved_calculateLabel_store,
  } as const
}
export function unresolved(visit_fromInput_store: Visit) {
  return visit_fromInput_store.items.filter(
    (item_fromList_store) =>
      finding(visit_fromInput_store, item_fromList_store.id).needsDecision,
  )
}

export function classificationSuggestion(
  visit_fromInput_store: Visit,
  id_fromInput_store: number,
) {
  const result_fromVisit_store = finding(visit_fromInput_store, id_fromInput_store)
  if (
    result_fromVisit_store.change !== 'Worse' ||
    !result_fromVisit_store.previous ||
    !result_fromVisit_store.current
  )
    return
  const observation_fromVisit_store = visit_fromInput_store.agentOutput.findLast(
    (entry_fromList_store) =>
      entry_fromList_store.kind === 'observation' &&
      entry_fromList_store.itemId === id_fromInput_store &&
      entry_fromList_store.suggestion?.rating === result_fromVisit_store.current,
  )
  if (
    observation_fromVisit_store?.kind === 'observation' &&
    observation_fromVisit_store.suggestion
  )
    return observation_fromVisit_store.decision === 'dismissed'
      ? undefined
      : { ...observation_fromVisit_store.suggestion, source: 'Recording' }
  const notes_fromVisit_store = visit_fromInput_store.notes
    .filter((note_fromList_store) => note_fromList_store.target === id_fromInput_store)
    .map((note_fromList_store) => note_fromList_store.text)
  return suggestDecline(
    notes_fromVisit_store,
    result_fromVisit_store.previous,
    result_fromVisit_store.current,
  )
}
