import type { Item, Ledger, Visit } from './visit-slice'
export type { Item } from './visit-slice'
export function rooms(items_fromVisit_store: Item[]) {
  return Array.from(
    new Set(items_fromVisit_store.map((item_fromList_store) => item_fromList_store.room)),
    (room_fromList_store) => ({
      name: room_fromList_store,
      items: items_fromVisit_store.filter(
        (item_fromList_store) => item_fromList_store.room === room_fromList_store,
      ),
    }),
  )
}
export function originalItem(
  visit_fromInput_store: Pick<Visit, 'items'> & { baseline?: Visit['baseline'] },
  id_fromInput_store: number,
) {
  const item_fromRecord_store = (
    visit_fromInput_store.baseline ?? visit_fromInput_store
  ).items.find((item_fromList_store) => item_fromList_store.id === id_fromInput_store)
  if (!item_fromRecord_store) throw Error('Unknown checklist item')
  return item_fromRecord_store
}
export function nextVisit(book_fromInput_store: Ledger): Visit['type'] | null {
  if (book_fromInput_store.closing) return null
  switch (book_fromInput_store.unit?.inspectionStatus) {
    case 'move_out_pending':
    case 'move_in_final':
    case 'move_out_draft':
      return 'Move-out'
    case 'move_in_draft':
    case 'move_out_final':
      return 'Move-in'
    default:
      return null
  }
}
