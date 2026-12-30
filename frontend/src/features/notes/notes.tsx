import { useState } from 'react'
import { View } from 'react-native'

import { playable } from '@/features/recording/playback'
import type { Moment, Note } from '@/features/visit'
import { originalItem, SaveStatus, uid, useBook, useRecord } from '@/features/visit'
import { Button, clock, Copy, Field, Sheet, ui } from '@/shared/ui'
export function useNotes() {
  const { book: book_fromHook_component, edit: edit_fromHook_component } = useBook()
  const [open_fromState_component, setOpen_fromState_component] = useState(false)
  function openNote(
    target_fromInput_component: Note['target'],
    moment_fromInput_component: Moment | null = null,
    note_fromInput_component?: Note,
  ) {
    const time_fromClock_component = new Date().toISOString()
    void edit_fromHook_component((visit_fromDraft_component) => {
      visit_fromDraft_component.composer ??= {
        ...(note_fromInput_component ?? {
          id: uid(),
          target: target_fromInput_component,
          text: '',
          source: 'manager',
          created: time_fromClock_component,
          edited: time_fromClock_component,
          moment: moment_fromInput_component,
        }),
        status: 'draft',
      }
    })
    setOpen_fromState_component(true)
  }
  return {
    open: openNote,
    visible: open_fromState_component,
    close: () => {
      setOpen_fromState_component(false)
    },
    draft: book_fromHook_component.draft?.composer,
  }
}
export function Composer({ close: close_fromProps_component }: { close: () => void }) {
  const { book: book_fromHook_component, edit: edit_fromHook_component } = useBook()
  const { visit: visit_fromHook_component } = useRecord()
  const note_fromBook_component = book_fromHook_component.draft?.composer
  if (!note_fromBook_component) return null
  const item_fromList_component = visit_fromHook_component.items.find(
    (entry_fromList_component) =>
      entry_fromList_component.id === note_fromBook_component.target,
  )
  function finishNote(save_fromInput_component: boolean) {
    void edit_fromHook_component((visit_fromDraft_component) => {
      const draft_fromVisit_component = visit_fromDraft_component.composer
      if (!draft_fromVisit_component) return
      if (save_fromInput_component) {
        const index_calculateNote_component = visit_fromDraft_component.notes.findIndex(
          (entry_fromList_component) =>
            entry_fromList_component.id === draft_fromVisit_component.id,
        )
        visit_fromDraft_component.notes.splice(
          index_calculateNote_component < 0
            ? visit_fromDraft_component.notes.length
            : index_calculateNote_component,
          1,
          {
            ...draft_fromVisit_component,
            status: 'confirmed',
            text: draft_fromVisit_component.text.trim(),
            edited: new Date().toISOString(),
          },
        )
      }
      visit_fromDraft_component.composer = null
    })
    close_fromProps_component()
  }
  return (
    <Sheet title="Manager note" close={close_fromProps_component}>
      <Copy kind="strong">
        {item_fromList_component
          ? item_fromList_component.room + ' · ' + item_fromList_component.name
          : 'Report'}
      </Copy>
      {note_fromBook_component.moment && (
        <Copy kind="caption">
          Recording · {clock(note_fromBook_component.moment.offset)}
        </Copy>
      )}
      <Copy kind="label">Note</Copy>
      <Field
        autoFocus
        accessibilityLabel="Note"
        multiline
        value={note_fromBook_component.text}
        onChangeText={(text_fromInput_component) =>
          void edit_fromHook_component((visit_fromDraft_component) => {
            if (visit_fromDraft_component.composer) {
              visit_fromDraft_component.composer.text = text_fromInput_component
              visit_fromDraft_component.composer.edited = new Date().toISOString()
            }
          })
        }
      />
      <SaveStatus draft />
      <Button
        primary
        title="Save note"
        disabled={!note_fromBook_component.text.trim()}
        onPress={() => {
          finishNote(true)
        }}
      />
      <Button
        title="Cancel"
        link
        onPress={() => {
          finishNote(false)
        }}
      />
    </Sheet>
  )
}
export function NoteList({
  target: target_fromProps_component,
  historical: historical_fromProps_component = false,
  editable: editable_fromProps_component = false,
  moment: moment_fromProps_component = null,
  play: play_fromProps_component,
}: {
  target: Note['target']
  historical?: boolean
  editable?: boolean
  moment?: Moment | null
  play?: ((moment_fromInput_component: Moment) => void) | undefined
}) {
  if (historical_fromProps_component && typeof target_fromProps_component === 'number') {
    return <OriginalNotes target={target_fromProps_component} />
  }
  return (
    <ManagerNotes
      target={target_fromProps_component}
      editable={editable_fromProps_component}
      moment={moment_fromProps_component}
      play={play_fromProps_component}
    />
  )
}
function OriginalNotes({ target: target_fromProps_component }: { target: number }) {
  const { visit: visit_fromHook_component } = useRecord()
  const notes_fromRecord_component = originalItem(
    visit_fromHook_component,
    target_fromProps_component,
  ).notes
  return (
    <View style={ui.stack}>
      <Copy kind="label">Original notes</Copy>
      {notes_fromRecord_component.length ? (
        notes_fromRecord_component.map((entry_fromList_component) => (
          <Copy key={entry_fromList_component.id}>
            {entry_fromList_component.content}
          </Copy>
        ))
      ) : (
        <Copy kind="caption">No original notes</Copy>
      )}
    </View>
  )
}
function ManagerNotes({
  target: target_fromProps_component,
  editable: editable_fromProps_component,
  moment: moment_fromProps_component,
  play: play_fromProps_component,
}: {
  target: Note['target']
  editable: boolean
  moment: Moment | null
  play: ((moment_fromInput_component: Moment) => void) | undefined
}) {
  const { visit: visit_fromHook_component } = useRecord()
  const { edit: edit_fromHook_component } = useBook()
  const notes_fromHook_component = useNotes()
  const list_calculateNotes_component = visit_fromHook_component.notes.filter(
    (note_fromList_component) =>
      note_fromList_component.target === target_fromProps_component,
  )
  return (
    <View style={ui.stack}>
      <Copy kind="label">
        {target_fromProps_component === 'Report' ? 'Closing note' : 'Manager notes'}
      </Copy>
      {!editable_fromProps_component && list_calculateNotes_component.length === 0 && (
        <Copy kind="caption">No notes</Copy>
      )}
      {list_calculateNotes_component.map((note_fromList_component) => {
        const point_fromNote_component = note_fromList_component.moment
        const clip_fromNote_component = visit_fromHook_component.clips.find(
          (clip_fromList_component) =>
            clip_fromList_component.id === point_fromNote_component?.clipId,
        )
        return (
          <View key={note_fromList_component.id}>
            <Copy>{note_fromList_component.text}</Copy>
            {point_fromNote_component &&
              play_fromProps_component &&
              (clip_fromNote_component && playable(clip_fromNote_component) ? (
                <Button
                  link
                  title={'Play at ' + clock(point_fromNote_component.offset)}
                  onPress={() => {
                    play_fromProps_component(point_fromNote_component)
                  }}
                />
              ) : (
                <Copy kind="caption">
                  Recording {clip_fromNote_component?.state ?? 'unavailable'}
                </Copy>
              ))}
            {editable_fromProps_component && !notes_fromHook_component.draft && (
              <View style={ui.row}>
                <Button
                  link
                  title="Edit note"
                  onPress={() => {
                    notes_fromHook_component.open(
                      target_fromProps_component,
                      null,
                      note_fromList_component,
                    )
                  }}
                />
                <Button
                  link
                  title="Delete note"
                  onPress={() => {
                    void edit_fromHook_component((visit_fromDraft_component) => {
                      const index_calculateNote_component =
                        visit_fromDraft_component.notes.findIndex(
                          (entry_fromList_component) =>
                            entry_fromList_component.id === note_fromList_component.id,
                        )
                      if (index_calculateNote_component >= 0)
                        visit_fromDraft_component.notes.splice(
                          index_calculateNote_component,
                          1,
                        )
                    })
                  }}
                />
              </View>
            )}
          </View>
        )
      })}
      {editable_fromProps_component &&
        (notes_fromHook_component.draft ||
          target_fromProps_component !== 'Report' ||
          !list_calculateNotes_component.length) && (
          <Button
            title={
              notes_fromHook_component.draft
                ? 'Resume draft note'
                : target_fromProps_component === 'Report'
                  ? 'Add closing note'
                  : 'Add note'
            }
            onPress={() => {
              notes_fromHook_component.open(
                target_fromProps_component,
                moment_fromProps_component,
              )
            }}
          />
        )}
      {notes_fromHook_component.visible && (
        <Composer close={notes_fromHook_component.close} />
      )}
    </View>
  )
}
