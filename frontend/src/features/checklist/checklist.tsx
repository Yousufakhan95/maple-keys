import { useState } from 'react'
import { View } from 'react-native'

import { Decision, finding } from '@/features/comparison'
import { NoteList } from '@/features/notes'
import { Photos } from '@/features/photos'
import { conditionText, RatingControl, RatingValue } from '@/features/rating'
import { ItemPlayback } from '@/features/recording/playback'
import type { Item, Moment, Visit } from '@/features/visit'
import { originalItem, rooms, SaveStatus, useBook, useRecord } from '@/features/visit'
import { Button, Copy, dateLabel, Sheet, Tap, ui } from '@/shared/ui'

export function Original({
  itemId: id_fromProps_component,
  attach: attach_fromProps_component = false,
}: {
  itemId: number
  attach?: boolean
}) {
  const { book: book_fromHook_component } = useBook()
  const visit_fromBook_component =
    book_fromHook_component.draft?.baseline ?? book_fromHook_component.baseline
  if (!visit_fromBook_component) return null
  const item_fromRecord_component = originalItem(
    visit_fromBook_component,
    id_fromProps_component,
  )
  return (
    <View style={ui.stack}>
      <Copy kind="label">Move-in · {dateLabel(visit_fromBook_component.date)}</Copy>
      <RatingValue rating={item_fromRecord_component.rating} />
      {item_fromRecord_component.ageAtMoveIn && (
        <Copy>Age at move-in · {item_fromRecord_component.ageAtMoveIn}</Copy>
      )}
      <NoteList target={id_fromProps_component} historical />
      <Photos
        itemId={id_fromProps_component}
        photos={book_fromHook_component.originals}
        historical
        attach={attach_fromProps_component}
      />
    </View>
  )
}
function itemDetail(
  visit_fromInput_component: Visit | null,
  record_fromInput_component: Pick<Visit, 'items'> | null,
  id_fromInput_component: number,
) {
  if (!visit_fromInput_component) {
    if (!record_fromInput_component) return 'No inspection record'
    const item_fromRecord_component = originalItem(
      record_fromInput_component,
      id_fromInput_component,
    )
    return (
      (item_fromRecord_component.rating === null
        ? 'Unrated'
        : String(item_fromRecord_component.rating) + ' / 5') +
      (item_fromRecord_component.notes.length ? ' · Original note' : '')
    )
  }
  const result_fromVisit_component = finding(
    visit_fromInput_component,
    id_fromInput_component,
  )
  const answer_fromVisit_component =
    visit_fromInput_component.answers[id_fromInput_component]
  return (
    conditionText(answer_fromVisit_component) +
    (visit_fromInput_component.type === 'Move-out' &&
    answer_fromVisit_component?.condition.status === 'rated'
      ? ' · ' + result_fromVisit_component.change
      : '') +
    (result_fromVisit_component.needsDecision ? ' · Decision needed' : '')
  )
}
export function RoomList({
  onCurrentRoomLayout: currentRoomLayout_fromProps_component,
  onSelect: select_fromProps_component,
  historical: historical_fromProps_component = false,
}: {
  onCurrentRoomLayout?: (offset_fromRoom_component: number) => void
  onSelect: (item_fromInput_component: Item) => void
  historical?: boolean
}) {
  const { book: book_fromHook_component } = useBook()
  const visit_fromBook_component = historical_fromProps_component
    ? null
    : book_fromHook_component.draft
  const record_fromBook_component = historical_fromProps_component
    ? (book_fromHook_component.draft?.baseline ?? book_fromHook_component.baseline)
    : null
  const items_fromBook_component = visit_fromBook_component
    ? visit_fromBook_component.items
    : (record_fromBook_component?.items ?? [])
  const currentRoom_fromVisit_component = items_fromBook_component.find(
    (item_fromList_component) =>
      item_fromList_component.id === visit_fromBook_component?.selected,
  )?.room
  const [room_fromState_component, setRoom_fromState_component] = useState(
    currentRoom_fromVisit_component,
  )
  return (
    <View>
      {rooms(items_fromBook_component).map(
        (room_fromList_component, index_fromList_component) => {
          const expanded_calculateRoom_component =
            room_fromState_component === room_fromList_component.name
          const count_calculateRoom_component = room_fromList_component.items.filter(
            (item_fromList_component) =>
              visit_fromBook_component
                ? visit_fromBook_component.answers[item_fromList_component.id]?.condition
                    .status !== 'pending'
                : (record_fromBook_component?.items.find(
                    (item_fromRecord_component) =>
                      item_fromRecord_component.id === item_fromList_component.id,
                  )?.notes.length ?? 0),
          ).length
          return (
            <View
              style={ui.rule}
              key={room_fromList_component.name}
              onLayout={
                currentRoomLayout_fromProps_component &&
                expanded_calculateRoom_component &&
                room_fromList_component.name === currentRoom_fromVisit_component
                  ? (event_fromLayout_component) => {
                      currentRoomLayout_fromProps_component(
                        event_fromLayout_component.nativeEvent.layout.y,
                      )
                    }
                  : undefined
              }
            >
              <Tap
                selected={expanded_calculateRoom_component}
                onPress={() => {
                  setRoom_fromState_component(
                    expanded_calculateRoom_component
                      ? undefined
                      : room_fromList_component.name,
                  )
                }}
              >
                <View style={ui.row}>
                  <Copy kind="caption">
                    {String(index_fromList_component + 1).padStart(2, '0')}
                  </Copy>
                  <View style={ui.fill}>
                    <Copy kind="room">{room_fromList_component.name}</Copy>
                    {!visit_fromBook_component && (
                      <Copy kind="caption">
                        {String(count_calculateRoom_component) +
                          ' original ' +
                          (count_calculateRoom_component === 1 ? 'note' : 'notes')}
                      </Copy>
                    )}
                  </View>
                  {visit_fromBook_component && (
                    <Copy kind="caption">
                      {count_calculateRoom_component}/
                      {room_fromList_component.items.length}
                    </Copy>
                  )}
                  {!visit_fromBook_component && (
                    <Copy kind="caption">
                      {room_fromList_component.items.length}{' '}
                      {room_fromList_component.items.length === 1 ? 'item' : 'items'}
                    </Copy>
                  )}
                  <Copy kind="room">{expanded_calculateRoom_component ? '−' : '+'}</Copy>
                </View>
              </Tap>
              {expanded_calculateRoom_component &&
                room_fromList_component.items.map((item_fromList_component) => {
                  const current_calculateItem_component =
                    visit_fromBook_component?.selected === item_fromList_component.id
                  return (
                    <Tap
                      key={item_fromList_component.id}
                      selected={current_calculateItem_component}
                      onPress={() => {
                        select_fromProps_component(item_fromList_component)
                      }}
                    >
                      <View
                        style={[
                          ui.row,
                          {
                            minHeight: 52,
                            borderRadius: 10,
                            paddingLeft: 24,
                            paddingRight: 8,
                            paddingVertical: 6,
                          },
                          current_calculateItem_component && ui.current,
                        ]}
                      >
                        <View style={ui.fill}>
                          <Copy kind="strong">{item_fromList_component.name}</Copy>
                          <Copy kind="caption">
                            {itemDetail(
                              visit_fromBook_component,
                              record_fromBook_component,
                              item_fromList_component.id,
                            )}
                          </Copy>
                        </View>
                        {current_calculateItem_component && (
                          <Copy kind="status">Current</Copy>
                        )}
                        <Copy kind="room">›</Copy>
                      </View>
                    </Tap>
                  )
                })}
            </View>
          )
        },
      )}
    </View>
  )
}
export function OriginalChecklist() {
  const { book: book_fromHook_component } = useBook()
  const visit_fromBook_component =
    book_fromHook_component.draft?.baseline ?? book_fromHook_component.baseline
  const [selected_fromState_component, setSelected_fromState_component] = useState<Item>()
  const closed_calculateVisit_component = book_fromHook_component.history.some(
    (entry_fromList_component) =>
      entry_fromList_component.visit.type === 'Move-out' &&
      entry_fromList_component.visit.tenancyId === visit_fromBook_component?.tenancyId,
  )
  const [open_fromState_component, setOpen_fromState_component] = useState(false)
  return (
    <View style={ui.stack}>
      <Copy kind="heading">Original inspection</Copy>
      {visit_fromBook_component && (
        <Copy kind="caption">
          Move-in · {dateLabel(visit_fromBook_component.date)} ·{' '}
          {visit_fromBook_component.tenancyId}
        </Copy>
      )}
      {closed_calculateVisit_component && !open_fromState_component ? (
        <Button
          title="View original record"
          onPress={() => {
            setOpen_fromState_component(true)
          }}
        />
      ) : (
        visit_fromBook_component && (
          <RoomList historical onSelect={setSelected_fromState_component} />
        )
      )}
      {selected_fromState_component && (
        <Sheet
          title={selected_fromState_component.name}
          close={() => {
            setSelected_fromState_component(undefined)
          }}
        >
          <Copy>{selected_fromState_component.room}</Copy>
          <Original
            itemId={selected_fromState_component.id}
            attach={!closed_calculateVisit_component}
          />
          <SaveStatus />
        </Sheet>
      )}
    </View>
  )
}
export function ItemEditor({
  close: close_fromProps_component,
  review: review_fromProps_component = false,
  moment: moment_fromProps_component = null,
}: {
  close: () => void
  review?: boolean
  moment?: Moment | null
}) {
  const { visit: visit_fromHook_component, compare: compare_fromHook_component } =
    useRecord()
  const [play_fromState_component, setPlay_fromState_component] = useState<Moment>()
  const id_fromVisit_component = visit_fromHook_component.selected
  const item_fromVisit_component = visit_fromHook_component.items.find(
    (item_fromList_component) => item_fromList_component.id === id_fromVisit_component,
  )
  if (!item_fromVisit_component) return null
  return (
    <Sheet title={item_fromVisit_component.name} close={close_fromProps_component}>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Copy kind="strong">{item_fromVisit_component.room}</Copy>
        <SaveStatus />
      </View>
      {compare_fromHook_component && (
        <View
          style={[
            ui.row,
            {
              justifyContent: 'space-between',
              backgroundColor: '#F4F4F4',
              padding: 12,
              borderRadius: 10,
            },
          ]}
        >
          <Copy kind="caption">Move-in</Copy>
          <RatingValue
            rating={originalItem(visit_fromHook_component, id_fromVisit_component).rating}
          />
        </View>
      )}
      <RatingControl />
      {review_fromProps_component && (
        <Decision itemId={id_fromVisit_component} editable />
      )}
      <NoteList
        target={id_fromVisit_component}
        editable
        moment={moment_fromProps_component}
        play={review_fromProps_component ? setPlay_fromState_component : undefined}
      />
      {review_fromProps_component && (
        <ItemPlayback
          itemId={id_fromVisit_component}
          point={play_fromState_component}
          close={() => {
            setPlay_fromState_component(undefined)
          }}
        />
      )}
      <Photos
        itemId={id_fromVisit_component}
        photos={visit_fromHook_component.photos}
        attach={review_fromProps_component}
      />
      {compare_fromHook_component && <Original itemId={id_fromVisit_component} />}
      <Button primary title="Done" onPress={close_fromProps_component} />
    </Sheet>
  )
}
